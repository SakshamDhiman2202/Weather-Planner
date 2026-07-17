# Weather & Packing Planner

A vanilla JavaScript weather dashboard with dynamic theme, forecast cards, packing recommendations, and local search history.

## Features
- Search for a city and display current weather
- 3-day forecast cards
- Dynamic theming via CSS custom properties
- Packing suggestions based on temperature, humidity, rain, and snow
- Unit toggle between °C and °F without extra API calls
- Geolocation search and recent city history saved to `localStorage`

## Setup
1. Add your OpenWeatherMap API key to `script.js`:

```js
const API_KEY = '<YOUR_OPENWEATHERMAP_API_KEY>';
```

2. Open `index.html` in your browser.

## Notes
- The app uses OpenWeatherMap's current weather and 5-day forecast API.
- Invalid city names or network failures show inline error messages.
- The UI remains responsive on mobile and desktop.
