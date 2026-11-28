const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const errorMsg = document.getElementById('error-msg');
const loading = document.getElementById('loading');
const weatherContainer = document.getElementById('weather-container');
const filterDate = document.getElementById('filterDate');
const sortTemp = document.getElementById('sortTemp');
const btnCelsius = document.getElementById('btnCelsius');
const btnFahrenheit = document.getElementById('btnFahrenheit');

let currentUnits = 'metric';
let allForecastItems = [];
let tzOffset = 0;

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.classList.remove('hidden');
  weatherContainer.classList.add('hidden');
  loading.classList.add('hidden');
}

function clearError() { errorMsg.classList.add('hidden'); }

function setLoading(state) {
  loading.classList.toggle('hidden', !state);
  if (state) { weatherContainer.classList.add('hidden'); clearError(); }
}

function formatDate(dt) {
  return new Date((dt + tzOffset) * 1000).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function formatTime(dt) {
  return new Date((dt + tzOffset) * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
}

function getDateLabel(dt) {
  return new Date((dt + tzOffset) * 1000).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function unitSymbol() { return currentUnits === 'metric' ? '°C' : '°F'; }
function windUnit() { return currentUnits === 'metric' ? 'm/s' : 'mph'; }

function renderCurrent(data, high, low) {
  document.getElementById('cityName').textContent = `${data.name}, ${data.sys.country}`;
  document.getElementById('currentDate').textContent = formatDate(data.dt);
  document.getElementById('weatherIcon').src = `https://openweathermap.org/img/wn/${data.weather[0].icon}@2x.png`;
  document.getElementById('description').textContent = data.weather[0].description;
  document.getElementById('currentTemp').textContent = `${Math.round(data.main.temp)}${unitSymbol()}`;
  document.getElementById('feelsLike').textContent = `${Math.round(data.main.feels_like)}${unitSymbol()}`;
  document.getElementById('humidity').textContent = data.main.humidity;
  document.getElementById('wind').textContent = `${data.wind.speed} ${windUnit()}`;
  document.getElementById('visibility').textContent = (data.visibility / 1000).toFixed(1);
  document.getElementById('pressure').textContent = data.main.pressure;
  document.getElementById('sunrise').textContent = formatTime(data.sys.sunrise);
  document.getElementById('sunset').textContent = formatTime(data.sys.sunset);
  document.getElementById('tempHigh').textContent = `${Math.round(high)}${unitSymbol()}`;
  document.getElementById('tempLow').textContent = `${Math.round(low)}${unitSymbol()}`;
}

function populateDateFilter(items) {
  const seen = new Set();
  filterDate.innerHTML = '<option value="all">All days</option>';
  items.forEach(item => {
    const label = getDateLabel(item.dt);
    if (!seen.has(label)) {
      seen.add(label);
      const opt = document.createElement('option');
      opt.value = label;
      opt.textContent = label;
      filterDate.appendChild(opt);
    }
  });
}

function renderForecast() {
  let items = [...allForecastItems];

  const selectedDate = filterDate.value;
  if (selectedDate !== 'all') {
    items = items.filter(i => getDateLabel(i.dt) === selectedDate);
  }

  const sort = sortTemp.value;
  if (sort === 'asc') items.sort((a, b) => a.main.temp - b.main.temp);
  if (sort === 'desc') items.sort((a, b) => b.main.temp - a.main.temp);

  const grid = document.getElementById('forecastCards');
  grid.innerHTML = items.length === 0
    ? '<p style="color:#aaa;grid-column:1/-1;text-align:center;">No forecast data for this filter.</p>'
    : items.map(item => `
      <div class="forecast-card">
        <div class="fc-date">${formatDate(item.dt)}</div>
        <div class="fc-time">${formatTime(item.dt)}</div>
        <img src="https://openweathermap.org/img/wn/${item.weather[0].icon}.png" alt="${item.weather[0].description}" />
        <div class="fc-temp">${Math.round(item.main.temp)}${unitSymbol()}</div>
        <div class="fc-desc">${item.weather[0].description}</div>
      </div>`).join('');
}

async function fetchWeather(city) {
  setLoading(true);
  try {
    const res = await fetch(`/api/weather?city=${encodeURIComponent(city)}&units=${currentUnits}`);
    const data = await res.json();
    if (!res.ok) { showError(data.error || 'Something went wrong.'); return; }

    tzOffset = data.current.timezone;
    const todayLabel = getDateLabel(data.current.dt);
    const todayItems = data.forecast.list.filter(i => getDateLabel(i.dt) === todayLabel);
    const high = todayItems.length ? Math.max(...todayItems.map(i => i.main.temp_max)) : data.current.main.temp_max;
    const low = todayItems.length ? Math.min(...todayItems.map(i => i.main.temp_min)) : data.current.main.temp_min;
    renderCurrent(data.current, high, low);
    if (data.server) {
      document.getElementById('server-info').textContent = `Served by: ${data.server}`;
    }
    allForecastItems = data.forecast.list;
    populateDateFilter(allForecastItems);
    filterDate.value = 'all';
    sortTemp.value = 'none';
    renderForecast();

    setLoading(false);
    weatherContainer.classList.remove('hidden');
  } catch {
    showError('Network error. Please check your connection and try again.');
  }
}

searchBtn.addEventListener('click', () => {
  const city = cityInput.value.trim();
  if (!city) { showError('Please enter a city name.'); return; }
  fetchWeather(city);
});

cityInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') searchBtn.click();
});

filterDate.addEventListener('change', renderForecast);
sortTemp.addEventListener('change', renderForecast);

btnCelsius.addEventListener('click', () => {
  if (currentUnits === 'metric') return;
  currentUnits = 'metric';
  btnCelsius.classList.add('active');
  btnFahrenheit.classList.remove('active');
  const city = document.getElementById('cityName').textContent.split(',')[0].trim();
  if (city) fetchWeather(city);
});

btnFahrenheit.addEventListener('click', () => {
  if (currentUnits === 'imperial') return;
  currentUnits = 'imperial';
  btnFahrenheit.classList.add('active');
  btnCelsius.classList.remove('active');
  const city = document.getElementById('cityName').textContent.split(',')[0].trim();
  if (city) fetchWeather(city);
});

// Load a default city on startup
fetchWeather('London');
