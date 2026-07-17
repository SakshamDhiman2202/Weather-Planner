const API_KEY = 'e134c3b7a9dc96b871e0b7db9affe44b'; // Replace with your OpenWeatherMap API key
const BASE_URL = 'https://api.openweathermap.org/data/2.5';

function ensureApiKey() {
  if (!API_KEY || API_KEY.includes('<YOUR_OPENWEATHERMAP_API_KEY>') || !API_KEY.trim()) {
    throw new Error('Please add a valid OpenWeatherMap API key to script.js before searching.');
  }
}

const state = {
  city: null,
  unit: 'metric',
  current: null,
  forecast: [],
  history: [],
};

const elements = {
  searchForm: document.getElementById('searchForm'),
  cityInput: document.getElementById('cityInput'),
  searchButton: document.getElementById('searchButton'),
  geoButton: document.getElementById('geoButton'),
  errorMessage: document.getElementById('errorMessage'),
  loadingIndicator: document.getElementById('loadingIndicator'),
  cityName: document.getElementById('cityName'),
  temperature: document.getElementById('temperature'),
  condition: document.getElementById('condition'),
  weatherIcon: document.getElementById('weatherIcon'),
  humidity: document.getElementById('humidity'),
  windSpeed: document.getElementById('windSpeed'),
  feelsLike: document.getElementById('feelsLike'),
  suggestionsList: document.getElementById('suggestionsList'),
  packingSummary: document.getElementById('packingSummary'),
  forecastCards: document.getElementById('forecastCards'),
  themeLabel: document.getElementById('themeLabel'),
  historyContainer: document.getElementById('historyContainer'),
  unitButtons: Array.from(document.querySelectorAll('[data-unit]')),
};

const packingRules = [
  {
    label: '☔ Pack an umbrella!',
    test: (weather) => /rain|drizzle|thunderstorm/i.test(weather.condition),
  },
  {
    label: '🥾 Waterproof boots',
    test: (weather) => /snow/i.test(weather.condition),
  },
  {
    label: '🧥 Heavy coat',
    test: (weather) => weather.tempCelsius < 10,
  },
  {
    label: '🧤 Gloves',
    test: (weather) => weather.tempCelsius < 5,
  },
  {
    label: '🩳 Light clothing',
    test: (weather) => weather.tempCelsius >= 30,
  },
  {
    label: '🧴 Sunscreen',
    test: (weather) => weather.tempCelsius >= 25,
  },
  {
    label: 'Breathable fabrics recommended',
    test: (weather) => weather.humidity > 70,
  },
];

const themeMap = [
  {
    name: 'Snow',
    match: (condition, temp) => /snow/i.test(condition),
    vars: {
      '--bg-gradient': 'linear-gradient(180deg, #eef6ff 0%, #dbe9ff 100%)',
      '--accent': '#5c9eff',
      '--surface': 'rgba(245, 252, 255, 0.92)',
      '--border': 'rgba(92, 158, 255, 0.18)',
    },
  },
  {
    name: 'Rain',
    match: (condition) => /rain|drizzle|thunderstorm/i.test(condition),
    vars: {
      '--bg-gradient': 'linear-gradient(180deg, #e3f3ff 0%, #cfe6ff 100%)',
      '--accent': '#4f83ff',
      '--surface': 'rgba(245, 250, 255, 0.92)',
      '--border': 'rgba(79, 131, 255, 0.18)',
    },
  },
  {
    name: 'ClearHot',
    match: (condition, temp) => /clear/i.test(condition) && temp >= 30,
    vars: {
      '--bg-gradient': 'linear-gradient(180deg, #fff5e6 0%, #ffd395 100%)',
      '--accent': '#ff9f42',
      '--surface': 'rgba(255, 250, 240, 0.94)',
      '--border': 'rgba(255, 159, 66, 0.18)',
    },
  },
  {
    name: 'Clear',
    match: (condition) => /clear/i.test(condition),
    vars: {
      '--bg-gradient': 'linear-gradient(180deg, #fff7e6 0%, #ffecc8 100%)',
      '--accent': '#f78f2e',
      '--surface': 'rgba(255, 250, 242, 0.94)',
      '--border': 'rgba(247, 143, 46, 0.18)',
    },
  },
  {
    name: 'Clouds',
    match: (condition) => /clouds/i.test(condition),
    vars: {
      '--bg-gradient': 'linear-gradient(180deg, #f4f4f8 0%, #d9dbe5 100%)',
      '--accent': '#7c8da3',
      '--surface': 'rgba(250, 250, 252, 0.92)',
      '--border': 'rgba(124, 141, 163, 0.14)',
    },
  },
];

function setTheme(condition, tempCelsius) {
  const root = document.documentElement;
  const theme = themeMap.find((item) => item.match(condition, tempCelsius)) || themeMap[themeMap.length - 1];
  Object.entries(theme.vars).forEach(([key, value]) => root.style.setProperty(key, value));
  elements.themeLabel.textContent = theme.name === 'ClearHot' ? 'Sunny & hot' : theme.name;
}

function getLastSearches() {
  const saved = localStorage.getItem('weatherPlannerHistory');
  return saved ? JSON.parse(saved) : [];
}

function saveHistory(city) {
  const normalized = city.trim();
  if (!normalized) return;
  const stored = getLastSearches();
  const updated = [normalized, ...stored.filter((item) => item.toLowerCase() !== normalized.toLowerCase())].slice(0, 5);
  localStorage.setItem('weatherPlannerHistory', JSON.stringify(updated));
  state.history = updated;
  renderHistory();
}

function renderHistory() {
  elements.historyContainer.innerHTML = '';
  if (!state.history.length) return;
  state.history.forEach((city) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'history-chip';
    chip.textContent = city;
    chip.addEventListener('click', () => {
      elements.cityInput.value = city;
      handleSearch();
    });
    elements.historyContainer.appendChild(chip);
  });
}

function displayError(message) {
  elements.errorMessage.textContent = message;
}

function setLoading(isLoading) {
  elements.loadingIndicator.classList.toggle('hidden', !isLoading);
  elements.searchButton.disabled = isLoading;
  elements.geoButton.disabled = isLoading;
}

function formatTemperature(value, unit) {
  const symbol = unit === 'metric' ? '°C' : '°F';
  return `${Math.round(value)}${symbol}`;
}

function convertTemperature(value, fromUnit, toUnit) {
  if (fromUnit === toUnit) return value;
  return fromUnit === 'metric' ? value * 1.8 + 32 : (value - 32) / 1.8;
}

function getDisplayWeather() {
  if (!state.current) return null;
  const currentWeather = state.current;
  const unit = state.unit;
  const temp = unit === 'metric' ? currentWeather.temp : convertTemperature(currentWeather.temp, 'metric', 'imperial');
  const feels = unit === 'metric' ? currentWeather.feels_like : convertTemperature(currentWeather.feels_like, 'metric', 'imperial');
  const wind = unit === 'metric' ? `${Math.round(currentWeather.wind_speed)} m/s` : `${Math.round(currentWeather.wind_speed * 2.237)} mph`;

  return {
    city: state.city,
    temp,
    feels,
    humidity: currentWeather.humidity,
    wind,
    condition: currentWeather.condition,
    icon: currentWeather.icon,
    tempCelsius: currentWeather.temp,
    humidityRaw: currentWeather.humidity,
  };
}

function getPackingSuggestions(weather) {
  return packingRules.filter((rule) => rule.test(weather)).map((rule) => rule.label);
}

function renderCurrentCard() {
  const weather = getDisplayWeather();
  if (!weather) {
    elements.cityName.textContent = 'Search a city to start';
    elements.temperature.textContent = '--';
    elements.condition.textContent = '--';
    elements.humidity.textContent = '--';
    elements.windSpeed.textContent = '--';
    elements.feelsLike.textContent = '--';
    elements.weatherIcon.classList.add('hidden');
    return;
  }

  elements.cityName.textContent = weather.city;
  elements.temperature.textContent = formatTemperature(weather.temp, state.unit);
  elements.condition.textContent = weather.condition;
  elements.humidity.textContent = `${weather.humidity}%`;
  elements.windSpeed.textContent = weather.wind;
  elements.feelsLike.textContent = formatTemperature(weather.feels, state.unit);
  elements.weatherIcon.src = `https://openweathermap.org/img/wn/${weather.icon}@2x.png`;
  elements.weatherIcon.alt = weather.condition;
  elements.weatherIcon.classList.remove('hidden');
  setTheme(weather.condition, weather.tempCelsius);
}

function renderPackingFactors() {
  const weather = getDisplayWeather();
  if (!weather) {
    elements.suggestionsList.innerHTML = '';
    elements.packingSummary.textContent = 'Ready when you are.';
    return;
  }
  const suggestions = getPackingSuggestions(weather);
  elements.suggestionsList.innerHTML = suggestions.length
    ? suggestions.map((suggestion) => `<li>${suggestion}</li>`).join('')
    : '<li>All good — dress comfortable and stay hydrated.</li>';
  elements.packingSummary.textContent = suggestions.length ? 'Based on current conditions.' : 'Light packing recommended.';
}

function renderAlerts() {
  const alertPanel = document.getElementById('alertPanel');
  const alertList = document.getElementById('alertList');
  if (!state.forecast.length) {
    alertPanel.classList.add('hidden');
    return;
  }

  const alerts = [];
  const upcoming = state.forecast.slice(0, 3);
  const rainDays = upcoming.filter((day) => /rain|drizzle|thunderstorm/i.test(day.condition));
  const snowDays = upcoming.filter((day) => /snow/i.test(day.condition));
  const hotDays = upcoming.filter((day) => day.maxTemp >= 30);

  if (rainDays.length) {
    alerts.push(`Next wet weather is expected on ${rainDays.map((day) => day.label).join(', ')}. Bring an umbrella and wear water-resistant layers.`);
  }
  if (snowDays.length) {
    alerts.push(`Snow could arrive on ${snowDays.map((day) => day.label).join(', ')}. Pack waterproof boots and warm gloves.`);
  }
  if (hotDays.length) {
    alerts.push(`Warm weather is coming on ${hotDays.map((day) => day.label).join(', ')}. Stay hydrated and use sunscreen.`);
  }

  if (!alerts.length) {
    alertPanel.classList.add('hidden');
    return;
  }

  alertList.innerHTML = alerts.map((message) => `<li>${message}</li>`).join('');
  alertPanel.classList.remove('hidden');
}

function renderForecast() {
  elements.forecastCards.innerHTML = '';
  if (!state.forecast.length) {
    elements.forecastCards.innerHTML = '<p class="inline-error">No forecast available yet.</p>';
    return;
  }

  state.forecast.forEach((day) => {
    const card = document.createElement('article');
    card.className = 'forecast-card';
    card.innerHTML = `
      <h3>${day.label}</h3>
      <img src="https://openweathermap.org/img/wn/${day.icon}@2x.png" alt="${day.condition}" width="72" height="72" />
      <p class="forecast-condition">${day.condition}</p>
      <p><strong>${formatTemperature(day.maxTemp, state.unit)}</strong> / ${formatTemperature(day.minTemp, state.unit)}</p>
    `;
    elements.forecastCards.appendChild(card);
  });
}

function normalizeForecastItems(rawList) {
  const timezoneOffset = rawList[0]?.dt_txt ? new Date(rawList[0].dt_txt).getTimezoneOffset() : 0;
  const entries = rawList.reduce((acc, item) => {
    const date = new Date(item.dt * 1000);
    const dayKey = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    if (!acc[dayKey]) acc[dayKey] = [];
    acc[dayKey].push(item);
    return acc;
  }, {});

  return Object.entries(entries)
    .slice(1, 4)
    .map(([label, items]) => {
      const temps = items.map((item) => item.main.temp);
      const conditions = items.map((item) => item.weather[0].main);
      const icons = items.map((item) => item.weather[0].icon);
      const modeCondition = conditions.sort((a, b) => conditions.filter((v) => v === b).length - conditions.filter((v) => v === a).length)[0];
      const modeIcon = icons[0];
      return {
        label,
        minTemp: Math.min(...temps),
        maxTemp: Math.max(...temps),
        condition: modeCondition,
        icon: modeIcon,
      };
    });
}

async function fetchWeatherForCity(city) {
  const encoded = encodeURIComponent(city);
  const currentUrl = `${BASE_URL}/weather?q=${encoded}&units=metric&appid=${API_KEY}`;
  const forecastUrl = `${BASE_URL}/forecast?q=${encoded}&units=metric&appid=${API_KEY}`;

  const [currentResponse, forecastResponse] = await Promise.all([
    fetch(currentUrl),
    fetch(forecastUrl),
  ]);

  if (!currentResponse.ok) {
    const data = await currentResponse.json();
    throw new Error(data.message || 'Unable to retrieve current weather');
  }

  if (!forecastResponse.ok) {
    const data = await forecastResponse.json();
    throw new Error(data.message || 'Unable to retrieve forecast');
  }

  const currentData = await currentResponse.json();
  const forecastData = await forecastResponse.json();

  return {
    current: {
      temp: currentData.main.temp,
      feels_like: currentData.main.feels_like,
      humidity: currentData.main.humidity,
      wind_speed: currentData.wind.speed,
      condition: currentData.weather[0].main,
      icon: currentData.weather[0].icon,
    },
    forecast: normalizeForecastItems(forecastData.list),
    city: `${currentData.name}, ${currentData.sys.country}`,
  };
}

async function fetchWeatherByCoordinates(lat, lon) {
  const currentUrl = `${BASE_URL}/weather?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`;
  const forecastUrl = `${BASE_URL}/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`;

  const [currentResponse, forecastResponse] = await Promise.all([
    fetch(currentUrl),
    fetch(forecastUrl),
  ]);

  if (!currentResponse.ok) {
    const data = await currentResponse.json();
    throw new Error(data.message || 'Unable to retrieve current weather');
  }

  if (!forecastResponse.ok) {
    const data = await forecastResponse.json();
    throw new Error(data.message || 'Unable to retrieve forecast');
  }

  const currentData = await currentResponse.json();
  const forecastData = await forecastResponse.json();

  return {
    current: {
      temp: currentData.main.temp,
      feels_like: currentData.main.feels_like,
      humidity: currentData.main.humidity,
      wind_speed: currentData.wind.speed,
      condition: currentData.weather[0].main,
      icon: currentData.weather[0].icon,
    },
    forecast: normalizeForecastItems(forecastData.list),
    city: `${currentData.name}, ${currentData.sys.country}`,
  };
}

async function handleSearch(event) {
  if (event?.preventDefault) event.preventDefault();
  const cityQuery = elements.cityInput.value.trim();
  if (!cityQuery) {
    displayError('Please type a city name before searching.');
    return;
  }
  displayError('');
  setLoading(true);

  try {
    ensureApiKey();
    const weatherData = await fetchWeatherForCity(cityQuery);
    state.city = weatherData.city;
    state.current = weatherData.current;
    state.forecast = weatherData.forecast;
    saveHistory(state.city);
    renderCurrentCard();
    renderPackingFactors();
    renderForecast();
    renderAlerts();
  } catch (error) {
    displayError(error.message || 'Unable to load weather.');
    state.current = null;
    state.forecast = [];
    renderCurrentCard();
    renderPackingFactors();
    renderForecast();
    renderAlerts();
  } finally {
    setLoading(false);
  }
}

async function handleGeolocation() {
  if (!navigator.geolocation) {
    displayError('Geolocation is not supported by your browser.');
    return;
  }
  displayError('');
  setLoading(true);

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      try {
        const { latitude, longitude } = position.coords;
        const weatherData = await fetchWeatherByCoordinates(latitude, longitude);
        state.city = weatherData.city;
        state.current = weatherData.current;
        state.forecast = weatherData.forecast;
        saveHistory(state.city);
        renderCurrentCard();
        renderPackingFactors();
        renderForecast();
        renderAlerts();
      } catch (error) {
        displayError(error.message || 'Unable to load weather.');
        state.current = null;
        state.forecast = [];
        renderCurrentCard();
        renderPackingFactors();
        renderForecast();
        renderAlerts();
      } finally {
        setLoading(false);
      }
    },
    (error) => {
      setLoading(false);
      displayError(error.message || 'Unable to get your location.');
    },
    { timeout: 10000 }
  );
}

function updateUnit(unit) {
  state.unit = unit;
  elements.unitButtons.forEach((button) => button.classList.toggle('active', button.dataset.unit === unit));
  renderCurrentCard();
  renderForecast();
}

function init() {
  state.history = getLastSearches();
  renderHistory();
  elements.searchForm.addEventListener('submit', handleSearch);
  elements.geoButton.addEventListener('click', handleGeolocation);
  elements.unitButtons.forEach((button) => {
    button.addEventListener('click', () => updateUnit(button.dataset.unit));
  });

  const mobilePreviewButton = document.getElementById('mobilePreviewButton');
  mobilePreviewButton.addEventListener('click', () => {
    document.body.classList.toggle('mobile-preview');
    mobilePreviewButton.textContent = document.body.classList.contains('mobile-preview') ? 'Exit mobile preview' : 'Mobile preview';
  });
}

init();
