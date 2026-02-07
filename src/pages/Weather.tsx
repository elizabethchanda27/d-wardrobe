import { useState, useEffect, useCallback } from 'react'
import { getWeatherLocations, addWeatherLocation, removeWeatherLocation } from '../storage'
import type { SavedWeatherLocation } from '../types'

interface Forecast {
  temp: number
  code: number
  humidity: number
  high?: number
  low?: number
}

const WEATHER_LABELS: Record<number, string> = {
  0: 'Clear',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Foggy',
  48: 'Foggy',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Rain',
  65: 'Heavy rain',
  71: 'Slight snow',
  73: 'Snow',
  75: 'Heavy snow',
  80: 'Slight showers',
  81: 'Showers',
  82: 'Heavy showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm + hail',
  99: 'Thunderstorm + hail',
}

function getDressTip(code: number, temp: number, low?: number): string {
  const cold = temp <= 10 || (low !== undefined && low <= 5)
  const hot = temp >= 28
  const rain = [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].some((c) => code === c)
  const snow = [71, 73, 75].some((c) => code === c)
  if (rain) return 'Waterproof layer and closed-toe shoes.'
  if (snow) return 'Warm coat, boots, and layers.'
  if (cold) return 'Layer up—coat or sweater recommended.'
  if (hot) return 'Light, breathable fabrics and sun protection.'
  if (temp >= 18 && temp <= 26) return 'Light layers—comfortable for the day.'
  return 'Check the temp and layer as needed.'
}

async function fetchWeather(lat: number, lon: number): Promise<Forecast | null> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=1`
  const res = await fetch(url)
  const data = await res.json()
  const cur = data.current
  const daily = data.daily
  return {
    temp: Math.round(cur.temperature_2m),
    code: cur.weather_code,
    humidity: cur.relative_humidity_2m ?? 0,
    high: daily?.temperature_2m_max?.[0] != null ? Math.round(daily.temperature_2m_max[0]) : undefined,
    low: daily?.temperature_2m_min?.[0] != null ? Math.round(daily.temperature_2m_min[0]) : undefined,
  }
}

async function reverseGeocode(lat: number, lon: number): Promise<string> {
  const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`
  const res = await fetch(url, { headers: { 'Accept-Language': 'en', 'User-Agent': 'D-Wardrobe/1.0' } })
  const data = await res.json()
  return data?.address?.city || data?.address?.town || data?.address?.village || data?.address?.county || data?.display_name || 'Current location'
}

interface GeoResult {
  name: string
  lat: number
  lon: number
  country?: string
  admin1?: string
}

async function searchLocation(query: string): Promise<GeoResult[]> {
  if (!query.trim()) return []
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=8&language=en&format=json`
  const res = await fetch(url)
  const data = await res.json()
  const results = data?.results ?? []
  return results.map((r: { name: string; latitude: number; longitude: number; country?: string; admin1?: string }) => ({
    name: r.name,
    lat: r.latitude,
    lon: r.longitude,
    country: r.country,
    admin1: r.admin1,
  }))
}

function WeatherCard({
  name,
  forecast,
  tip,
  onSave,
  onRemove,
  isCurrent,
  saveId,
}: {
  name: string
  forecast: Forecast
  tip: string
  onSave?: () => void
  onRemove?: () => void
  isCurrent?: boolean
  saveId?: string
}) {
  const label = WEATHER_LABELS[forecast.code] ?? 'Unknown'
  const isSaved = !!saveId
  return (
    <div className="weather-widget card">
      <div className="weather-location-name">
        {name}
        {isCurrent && <span className="weather-badge">Current</span>}
      </div>
      <div className="weather-main">
        <span className="weather-temp">{forecast.temp}°</span>
        <span className="weather-label">{label}</span>
      </div>
      {(forecast.high != null || forecast.low != null) && (
        <div className="weather-hl">
          {forecast.high != null && <span>High {forecast.high}°</span>}
          {forecast.low != null && <span>Low {forecast.low}°</span>}
        </div>
      )}
      {forecast.humidity > 0 && (
        <p className="weather-meta">Humidity {forecast.humidity}%</p>
      )}
      <div className="weather-tip">
        <strong>Dress accordingly</strong>
        <p>{tip}</p>
      </div>
      <div className="weather-card-actions">
        {isCurrent && !isSaved && onSave && (
          <button type="button" className="btn-primary" onClick={onSave}>
            Save this location
          </button>
        )}
        {onRemove && (
          <button type="button" className="btn-secondary" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>
    </div>
  )
}

export default function Weather() {
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lon: number } | null>(null)
  const [currentName, setCurrentName] = useState<string | null>(null)
  const [currentForecast, setCurrentForecast] = useState<Forecast | null>(null)
  const [currentLoading, setCurrentLoading] = useState(true)
  const [currentError, setCurrentError] = useState<string | null>(null)

  const [savedLocations, setSavedLocations] = useState<SavedWeatherLocation[]>(() => getWeatherLocations())
  const [savedForecasts, setSavedForecasts] = useState<Record<string, { forecast: Forecast; tip: string }>>({})
  const [savedLoading, setSavedLoading] = useState<Record<string, boolean>>({})

  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<GeoResult[]>([])
  const [searching, setSearching] = useState(false)
  const [showAdd, setShowAdd] = useState(false)

  const refreshSaved = useCallback(() => setSavedLocations(getWeatherLocations()), [])

  // Get current position and resolve name + weather
  useEffect(() => {
    if (!navigator.geolocation) {
      setCurrentError('Location not supported by your browser.')
      setCurrentLoading(false)
      return
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude
        const lon = pos.coords.longitude
        setCurrentLocation({ lat, lon })
        setCurrentLoading(true)
        setCurrentError(null)
        try {
          const [name, forecast] = await Promise.all([reverseGeocode(lat, lon), fetchWeather(lat, lon)])
          setCurrentName(name)
          setCurrentForecast(forecast)
        } catch {
          setCurrentError('Could not load weather.')
        } finally {
          setCurrentLoading(false)
        }
      },
      () => {
        setCurrentError('Allow location access to see your weather.')
        setCurrentLoading(false)
      }
    )
  }, [])

  // Fetch weather for each saved location
  useEffect(() => {
    savedLocations.forEach((loc) => {
      if (savedForecasts[loc.id]) return
      setSavedLoading((prev) => ({ ...prev, [loc.id]: true }))
      fetchWeather(loc.lat, loc.lon)
        .then((forecast) => {
          if (!forecast) return
          const tip = getDressTip(forecast.code, forecast.temp, forecast.low)
          setSavedForecasts((prev) => ({ ...prev, [loc.id]: { forecast, tip } }))
        })
        .finally(() => setSavedLoading((prev) => ({ ...prev, [loc.id]: false })))
    })
  }, [savedLocations])

  const handleSaveCurrent = () => {
    if (!currentLocation || !currentName) return
    addWeatherLocation({ name: currentName, lat: currentLocation.lat, lon: currentLocation.lon })
    refreshSaved()
  }

  const handleRemoveSaved = (id: string) => {
    removeWeatherLocation(id)
    refreshSaved()
    setSavedForecasts((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  const isCurrentSaved = currentLocation && savedLocations.some(
    (s) => Math.abs(s.lat - currentLocation.lat) < 0.01 && Math.abs(s.lon - currentLocation.lon) < 0.01
  )

  const doSearch = async () => {
    setSearching(true)
    try {
      const results = await searchLocation(searchQuery)
      setSearchResults(results)
    } finally {
      setSearching(false)
    }
  }

  const handleAddLocation = (r: GeoResult) => {
    addWeatherLocation({ name: r.name, lat: r.lat, lon: r.lon })
    refreshSaved()
    setSearchQuery('')
    setSearchResults([])
    setShowAdd(false)
  }

  return (
    <div className="page weather-page">
      <div className="page-header">
        <h2 className="page-title">Weather</h2>
        <p className="page-desc">See the forecast for your saved spots — plan what to wear before you step out!</p>
      </div>

      {currentLoading && <p className="weather-loading">Loading your location…</p>}
      {currentError && <p className="weather-error">{currentError}</p>}

      {!currentLoading && !currentError && currentForecast && currentName && (
        <WeatherCard
          name={currentName}
          forecast={currentForecast}
          tip={getDressTip(currentForecast.code, currentForecast.temp, currentForecast.low)}
          onSave={isCurrentSaved ? undefined : handleSaveCurrent}
          isCurrent
        />
      )}

      {savedLocations.length > 0 && (
        <div className="weather-saved-section">
          <h3 className="weather-section-title">Saved locations</h3>
          <div className="weather-cards">
            {savedLocations.map((loc) => {
              const data = savedForecasts[loc.id]
              const loading = savedLoading[loc.id]
              if (loading || !data) {
                return (
                  <div key={loc.id} className="weather-widget card weather-loading-card">
                    <div className="weather-location-name">{loc.name}</div>
                    <p className="weather-loading">Loading…</p>
                  </div>
                )
              }
              return (
                <WeatherCard
                  key={loc.id}
                  name={loc.name}
                  forecast={data.forecast}
                  tip={data.tip}
                  onRemove={() => handleRemoveSaved(loc.id)}
                  saveId={loc.id}
                />
              )
            })}
          </div>
        </div>
      )}

      <div className="weather-actions">
        <button type="button" className="btn-secondary" onClick={() => setShowAdd(!showAdd)}>
          {showAdd ? 'Cancel' : '+ Add location by name'}
        </button>
      </div>

      {showAdd && (
        <div className="weather-add-card card">
          <label className="weather-add-label">
            Search city or place
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && doSearch()}
              placeholder="e.g. London, Paris"
              className="weather-search-input"
            />
          </label>
          <button type="button" className="btn-primary" onClick={doSearch} disabled={searching || !searchQuery.trim()}>
            {searching ? 'Searching…' : 'Search'}
          </button>
          {searchResults.length > 0 && (
            <ul className="weather-search-results">
              {searchResults.map((r, i) => (
                <li key={`${r.lat}-${r.lon}-${i}`}>
                  <button type="button" className="weather-search-result-btn" onClick={() => handleAddLocation(r)}>
                    {r.name}
                    {r.admin1 && `, ${r.admin1}`}
                    {r.country && ` (${r.country})`}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <style>{`
        .weather-page .page-title { font-family: var(--font-display); font-weight: 600; margin: 0 0 0.25rem 0; }
        .weather-page .page-desc { color: var(--text-muted); font-size: 0.95rem; margin: 0 0 1.5rem 0; }
        .weather-loading, .weather-error { color: var(--text-muted); margin-bottom: 1rem; }
        .weather-error { color: #e08888; }
        .weather-saved-section { margin-top: 1.5rem; }
        .weather-section-title { font-size: 1.1rem; font-weight: 600; margin: 0 0 0.75rem 0; color: var(--text); }
        .weather-cards { display: flex; flex-wrap: wrap; gap: 1rem; }
        .weather-widget { max-width: 320px; padding: 1.25rem; }
        .weather-location-name { font-size: 1rem; font-weight: 600; color: var(--text); margin-bottom: 0.5rem; display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
        .weather-badge { font-size: 0.7rem; font-weight: 600; padding: 0.2rem 0.5rem; border-radius: 999px; background: var(--accent-soft); color: var(--accent); }
        .weather-main { display: flex; flex-direction: column; gap: 0.25rem; margin-bottom: 0.5rem; }
        .weather-temp { font-size: 2rem; font-weight: 600; color: var(--text); line-height: 1; }
        .weather-label { font-size: 0.95rem; color: var(--accent); font-weight: 500; }
        .weather-hl { display: flex; gap: 1rem; font-size: 0.85rem; color: var(--text-muted); margin-bottom: 0.35rem; }
        .weather-meta { font-size: 0.85rem; color: var(--text-muted); margin: 0 0 0.75rem 0; }
        .weather-tip { border-top: 1px solid var(--border); padding-top: 0.75rem; margin-bottom: 0.75rem; }
        .weather-tip strong { font-size: 0.85rem; display: block; margin-bottom: 0.25rem; }
        .weather-tip p { margin: 0; font-size: 0.9rem; color: var(--text); line-height: 1.4; }
        .weather-card-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .weather-card-actions .btn-primary, .weather-card-actions .btn-secondary { padding: 0.4rem 0.75rem; font-size: 0.9rem; border-radius: var(--radius-sm); }
        .weather-card-actions .btn-primary { background: var(--accent); color: var(--bg); border: none; }
        .weather-card-actions .btn-secondary { border: 1px solid var(--border); background: transparent; color: var(--text); }
        .weather-actions { margin-top: 1rem; }
        .weather-add-card { max-width: 400px; padding: 1rem; margin-top: 0.5rem; }
        .weather-add-label { display: block; margin-bottom: 0.75rem; font-size: 0.9rem; color: var(--text-muted); }
        .weather-search-input { width: 100%; padding: 0.5rem 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text); font-size: 1rem; margin-top: 0.35rem; }
        .weather-add-card .btn-primary { margin-bottom: 0.75rem; padding: 0.5rem 1rem; border-radius: var(--radius-sm); background: var(--accent); color: var(--bg); border: none; }
        .weather-search-results { list-style: none; margin: 0; padding: 0; }
        .weather-search-results li { margin: 0; }
        .weather-search-result-btn {
          display: block; width: 100%; padding: 0.5rem 0.75rem; text-align: left; border: none; border-radius: var(--radius-sm);
          background: transparent; color: var(--text); font-size: 0.95rem; cursor: pointer;
        }
        .weather-search-result-btn:hover { background: var(--accent-soft); color: var(--accent); }
        .weather-loading-card .weather-loading { margin: 0.5rem 0 0 0; }
      `}</style>
    </div>
  )
}
