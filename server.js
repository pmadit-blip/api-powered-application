// Weather Dashboard Server - Express backend proxy for OpenWeatherMap API
require('dotenv').config();
const express = require('express');
const fetch = require('node-fetch');
const NodeCache = require('node-cache');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const os = require('os');

const app = express();
const cache = new NodeCache({ stdTTL: 600 }); // 10-minute cache
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.OPENWEATHER_API_KEY;
const BASE_URL = 'https://api.openweathermap.org/data/2.5';

// Security middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.set('trust proxy', 1);

// Add X-Served-By header to verify load balancing
app.use((req, res, next) => {
  res.setHeader('X-Served-By', os.hostname());
  next();
});

app.use(express.static('public'));

// Rate limiting: 100 requests per 15 minutes per IP
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use('/api/', limiter);

function sanitizeCity(city) {
  return city.replace(/[^\p{L}\s,.''-]/gu, '').trim().slice(0, 100);
}

// Endpoint to identify which server handled the request
app.get('/api/server', (req, res) => res.json({ server: os.hostname() }));

app.get('/api/weather', async (req, res) => {
  const raw = req.query.city;
  if (!raw) return res.status(400).json({ error: 'City parameter is required' });

  const city = sanitizeCity(raw);
  if (!city) return res.status(400).json({ error: 'Invalid city name' });

  const units = req.query.units === 'imperial' ? 'imperial' : 'metric';
  const cacheKey = `weather_${city}_${units}`;
  const cached = cache.get(cacheKey);
  if (cached) return res.json({ ...cached, fromCache: true, server: os.hostname() });

  try {
    const [currentRes, forecastRes] = await Promise.all([
      fetch(`${BASE_URL}/weather?q=${encodeURIComponent(city)}&units=${units}&appid=${API_KEY}`),
      fetch(`${BASE_URL}/forecast?q=${encodeURIComponent(city)}&units=${units}&cnt=40&appid=${API_KEY}`)
    ]);

    if (currentRes.status === 404) return res.status(404).json({ error: 'City not found. Please check the spelling and try again.' });
    if (currentRes.status === 401) return res.status(500).json({ error: 'API authentication failed.' });
    if (currentRes.status === 429) return res.status(429).json({ error: 'Too many requests to the weather service. Please wait a minute.' });
    if (!currentRes.ok) return res.status(502).json({ error: 'Weather service unavailable. Please try again later.' });
    if (!forecastRes.ok) return res.status(502).json({ error: 'Forecast unavailable. Please try again later.' });

    const [current, forecast] = await Promise.all([currentRes.json(), forecastRes.json()]);
    const data = { current, forecast };
    cache.set(cacheKey, data);
    res.json({ ...data, server: os.hostname() });
  } catch (err) {
    res.status(503).json({ error: 'Unable to reach weather service. Check your connection.' });
  }
});

app.listen(PORT, () => console.log(`Weather Dashboard running on the http://localhost:${PORT}`));
