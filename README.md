# 🌤️ Weather Dashboard

A real-time weather dashboard powered by the [OpenWeatherMap API](https://openweathermap.org/api). Search any city to get current conditions and a 5-day forecast with filtering and sorting.

**Live Demo:** http://35.177.104.53  
**Demo Video:** [Watch on YouTube](#)

---

## Features

- Current weather: temperature, feels like, humidity, wind, visibility, pressure
- 5-day / 40-point forecast
- Filter forecast by day, sort by temperature (low→high or high→low)
- Toggle between °C and °F
- Server-side API proxy — API key never exposed to the browser
- 10-minute response caching to reduce API calls
- Rate limiting and input sanitization (XSS protection)
- Graceful error handling for invalid cities, network failures, and API errors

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
git clone https://github.com/YOUR_USERNAME/api-powered-application.git
cd api-powered-application

# 2. Install dependencies
npm install

# 3. Create your .env file
cp .env.example .env
# Open .env and replace your_api_key_here with your actual OpenWeatherMap API key

# 4. Start the server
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

# Clone the repo
git clone https://github.com/YOUR_USERNAME/api-powered-application.git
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

Repeat the exact same steps on both **Web01** and **Web02**.

---

## Load Balancer Configuration (Lb01)

SSH into **Lb01** — **Ubuntu terminal**:

```bash
# Install Nginx
sudo apt-get update
sudo apt-get install -y nginx

# Create load balancer config
sudo nano /etc/nginx/sites-available/weather-lb
```

Paste the following (replace with your actual Web01 and Web02 IPs):

```nginx
upstream weather_backend {
    server WEB01_IP:3000;
    server WEB02_IP:3000;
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

### Verifying Load Balancing

```bash
# Run this multiple times — you should see alternating server responses
curl -I http://LB01_IP
```

You can also check PM2 logs on each server to confirm both are receiving traffic:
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

- API key stored in `.env`, excluded from git via `.gitignore`
- Backend proxy pattern — key never sent to the browser
- Input sanitization strips non-alphabetic characters from city names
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

---

## Credits & Libraries

- [OpenWeatherMap API](https://openweathermap.org) — weather data
- [Express.js](https://expressjs.com) — web server framework
- [node-fetch](https://github.com/node-fetch/node-fetch) — HTTP requests
- [node-cache](https://github.com/node-cache/node-cache) — in-memory caching
- [helmet](https://helmetjs.github.io) — HTTP security headers
- [express-rate-limit](https://github.com/express-rate-limit/express-rate-limit) — rate limiting
- [Font Awesome](https://fontawesome.com) — icons
- [PM2](https://pm2.keymetrics.io) — Node.js process manager
- [Nginx](https://nginx.org) — load balancer
