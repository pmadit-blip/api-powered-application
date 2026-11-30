# 🌤️ Weather Dashboard

A real-time weather dashboard powered by the [OpenWeatherMap API](https://openweathermap.org/api). This app helps people plan their day, travel, or outdoor activities by showing current conditions and a 5-day forecast for any city worldwide.

**Live Demo:** http://pmadit.tech (also accessible at http://35.177.104.53)
**YouTube Link:** https://youtu.be/IhKdDLvtG6s
**GitHub:** https://github.com/pmadit-blip/api-powered-application
**No login required** — the app is fully public. API key is provided in the submission comment.

---

## Features 

- Current weather: temperature, feels like, humidity, wind, visibility, pressure, sunrise/sunset, high/low (next 24h)
- 5-day / 40-point forecast 
- Filter forecast by day, sort by temperature (low→high or high→low)
- Toggle between °C and °F
- Timezone-aware forecast times (shows city's local time, not your local time)
- Server-side API proxy — API key never exposed to the browser
- 10-minute response caching to reduce API calls
- Rate limiting and input sanitization
- Graceful error handling for invalid cities, network failures, and API errors
- X-Served-By header on every response for load balancer verification

---

## APIs Used

| API | Purpose | Docs |
|-----|---------|------|
| [OpenWeatherMap Current Weather](https://openweathermap.org/current) | Current conditions | [Docs](https://openweathermap.org/current) |
| [OpenWeatherMap 5-Day Forecast](https://openweathermap.org/forecast5) | 5-day / 3-hour forecast | [Docs](https://openweathermap.org/forecast5) |

---

## Running Locally

### Prerequisites
- Node.js v18+ ([download](https://nodejs.org))
- A free OpenWeatherMap API key ([get one here](https://home.openweathermap.org/users/sign_up))

### Steps

```bash
# 1. Clone the repository
git clone https://github.com/pmadit-blip/api-powered-application.git
cd api-powered-application

# 2. Install dependencies
npm install

# 3. Create your .env file
cp .env.example .env
# Open .env and replace your_api_key_here with your actual OpenWeatherMap API key

# 4. Start the server start 
npm start

# 5. Open your browser
# Visit http://localhost:3000
```

---

## Deployment to Web Servers

### Prerequisites on each server (Web01 & Web02)
SSH into each server and run the following — **Ubuntu terminal**:

```bash
# Install Node.js 
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 (process manager)
sudo npm install -g pm2
# Install git
sudo apt-get install -y git

# Clone the repo
git clone https://github.com/pmadit-blip/api-powered-application.git
cd api-powered-application

# Install dependencies 
npm install --production

# Create .env with your API key
echo "OPENWEATHER_API_KEY=your_api_key_here" > .env
echo "PORT=3000" >> .env

# Start with PM2
pm2 start server.js --name weather-dashboard
pm2 save
pm2 startup
``` 

Repeat the exact same steps on both **Web01 (18.130.76.56)** and **Web02 (18.133.238.148)**.

--- 

## Load Balancer Configuration (Lb01)

SSH into **Lb01 (35.177.104.53)** — **Ubuntu terminal**:

```bash
# Install Nginx
sudo apt-get update
sudo apt-get install -y nginx

# Create load balancer config
sudo nano /etc/nginx/sites-available/weather-lb
```

Paste the following:

```nginx
upstream weather_backend {
    server 18.130.76.56:3000;
    server 18.133.238.148:3000;
}

server {
    listen 80;

    location / {
        proxy_pass http://weather_backend; 
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

```bash
# Enable the config
sudo ln -s /etc/nginx/sites-available/weather-lb /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl restart nginx
```

---

## Testing Load Balancing

Run this command multiple times to confirm traffic alternates between both servers:

```bash
for i in {1..6}; do curl -sI http://35.177.104.53 | grep -i x-served-by; done
```

Actual output (confirmed alternating between both servers):
```
X-Served-By: 7335-web-02 
X-Served-By: 7335-web-01 
X-Served-By: 7335-web-02
X-Served-By: 7335-web-01
X-Served-By: 7335-web-02
X-Served-By: 7335-web-01
```

You can also check PM2 logs on each server:
```bash
pm2 logs weather-dashboard
```

---

## Docker (Optional)

```bash
# Build image
docker build -t weather-dashboard .

# Run container
docker run -d -p 3000:3000 --env-file .env weather-dashboard
```

---

## Security Measures 

- API key stored in `.env`, excluded from git via `.gitignore` and `.dockerignore` (file exists in repo root)
- Backend proxy pattern — key never sent to the browser 
- Unicode-aware input sanitization for city names (supports São Paulo, etc.)
- `helmet` sets secure HTTP headers 
- Rate limiting: 100 requests per 15 minutes per IP
- 10-minute cache reduces exposure to API abuse

---

## Challenges & Solutions 

| Challenge | Solution |
|-----------|----------|
| Exposing API key in frontend JS | Moved all API calls to an Express backend proxy |
| API rate limits during development | Implemented 10-minute in-memory caching with `node-cache` |
| Forecast data returning 40 entries | Added date filter and sort controls for usability |
| Ensuring both servers stay running | Used PM2 with `pm2 startup` for auto-restart on reboot |
| Forecast times showing local time instead of city time | Used city's UTC timezone offset from API response |
| Verifying load balancer traffic distribution | Added `X-Served-By` hostname header to every response |

---

## Credits & Libraries

- [OpenWeatherMap API](https://openweathermap.org) — weather data
- [Express.js](https://expressjs.com) — web server framework
- [node-fetch](https://github.com/node-fetch/node-fetch) — HTTP requests
- [node-cache](https://github.com/node-cache/node-cache) — in-memory caching
- [dotenv](https://github.com/motdotla/dotenv) — loads environment variables from .env
- [helmet](https://helmetjs.github.io) — HTTP security headers
- [express-rate-limit](https://github.com/express-rate-limit/express-rate-limit) — rate limiting
- [Font Awesome](https://fontawesome.com) — icons
- [PM2](https://pm2.keymetrics.io) — Node.js process manager
- [Nginx](https://nginx.org) — load balancer
