// Weather card: shows current conditions, a temperature graph, and a daily forecast.

const WEATHER_DEFAULT_HOURS = 24;
const WEATHER_MAX_HOURS = 72;
const WEATHER_MIN_HOURS = 6;
const WEATHER_DEFAULT_FORECAST_DAYS = 3;
const WEATHER_MAX_FORECAST_DAYS = 14;
const WEATHER_MIN_FORECAST_DAYS = 1;

const WEATHER_ICON_PATHS = {
  "clear-night": {
    inner: '<path d="M14.5 3.5a7 7 0 1 0 6 10.2 6 6 0 0 1-6-10.2Z" fill="currentColor"/>',
  },
  cloudy: {
    inner: '<path d="M7.2 18.2h9.6a3.3 3.3 0 0 0 0-6.6h-.5A4.9 4.9 0 0 0 7 12.9a2.9 2.9 0 0 0 .2 5.8Z" fill="currentColor"/>',
  },
  fog: {
    inner: '<path d="M6 7.5h10.5a2.5 2.5 0 0 0 0-5h-.4A4 4 0 0 0 8.5 4 2.7 2.7 0 0 0 6 7.5Z" fill="currentColor" opacity=".85"/><path d="M4 12h16M4 16h16M4 20h10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  },
  hail: {
    inner: '<path d="M7.2 14.8h8.8a2.9 2.9 0 0 0 0-5.8h-.4a4.4 4.4 0 0 0-8.4 1.2 2.7 2.7 0 0 0 0 5.2Z" fill="currentColor" opacity=".9"/><g fill="currentColor"><circle cx="9" cy="18" r="1"/><circle cx="13" cy="20" r="1"/><circle cx="16.5" cy="18" r="1"/></g>',
  },
  lightning: {
    inner: '<path d="M7.2 14.5h8.8a2.9 2.9 0 0 0 0-5.8h-.4a4.4 4.4 0 0 0-8.4 1.2 2.7 2.7 0 0 0 0 5.2Z" fill="currentColor" opacity=".9"/><path d="M12.5 14.5 10 19h2.2l-.8 3.2 4-5h-2.4l1.2-2.7Z" fill="currentColor"/>',
  },
  "lightning-rainy": {
    inner: '<path d="M7.2 14.2h8.8a2.9 2.9 0 0 0 0-5.8h-.4a4.4 4.4 0 0 0-8.4 1.2 2.7 2.7 0 0 0 0 5.2Z" fill="currentColor" opacity=".9"/><path d="M8.6 17.2 7.6 19.4M16 17.2 15 19.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M12.3 15.5 10.2 19h1.8l-.6 2.8 3.3-4.2h-2l1-2.1Z" fill="currentColor"/>',
  },
  partlycloudy: {
    inner: '<circle cx="9" cy="8.2" r="2.3" fill="currentColor"/><g stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><line x1="9" y1="2.8" x2="9" y2="4.1"/><line x1="3.8" y1="8.2" x2="5.1" y2="8.2"/><line x1="5.2" y1="4.4" x2="6.1" y2="5.3"/><line x1="12.8" y1="4.4" x2="11.9" y2="5.3"/><line x1="12.8" y1="8.2" x2="14.1" y2="8.2"/></g><path d="M7.5 18.5h8.2a2.8 2.8 0 0 0 0-5.6h-.4a4.2 4.2 0 0 0-8.1 1.2 2.6 2.6 0 0 0 .3 5.2Z" fill="currentColor" opacity=".85"/>',
  },
  pouring: {
    inner: '<path d="M7.2 14.8h8.8a2.9 2.9 0 0 0 0-5.8h-.4a4.4 4.4 0 0 0-8.4 1.2 2.7 2.7 0 0 0 0 5.2Z" fill="currentColor" opacity=".9"/><g stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><line x1="8.5" y1="17.2" x2="7.2" y2="20.8"/><line x1="12" y1="17.2" x2="10.7" y2="20.8"/><line x1="15.5" y1="17.2" x2="14.2" y2="20.8"/></g>',
  },
  rainy: {
    inner: '<path d="M7.2 14.8h8.8a2.9 2.9 0 0 0 0-5.8h-.4a4.4 4.4 0 0 0-8.4 1.2 2.7 2.7 0 0 0 0 5.2Z" fill="currentColor" opacity=".9"/><g stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><line x1="9.2" y1="17.5" x2="8.2" y2="20.2"/><line x1="12.8" y1="17.5" x2="11.8" y2="20.2"/><line x1="16.2" y1="17.5" x2="15.2" y2="20.2"/></g>',
  },
  snowy: {
    inner: '<path d="M7.2 14.5h8.8a2.9 2.9 0 0 0 0-5.8h-.4a4.4 4.4 0 0 0-8.4 1.2 2.7 2.7 0 0 0 0 5.2Z" fill="currentColor" opacity=".9"/><g stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><line x1="9" y1="17.2" x2="9" y2="20.2"/><line x1="7.5" y1="18.7" x2="10.5" y2="18.7"/><line x1="15" y1="17.2" x2="15" y2="20.2"/><line x1="13.5" y1="18.7" x2="16.5" y2="18.7"/></g>',
  },
  "snowy-rainy": {
    inner: '<path d="M7.2 14.2h8.8a2.9 2.9 0 0 0 0-5.8h-.4a4.4 4.4 0 0 0-8.4 1.2 2.7 2.7 0 0 0 0 5.2Z" fill="currentColor" opacity=".9"/><g stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><line x1="8.8" y1="17" x2="7.8" y2="19.6"/><line x1="15.5" y1="17" x2="15.5" y2="20"/><line x1="14.2" y1="18.5" x2="16.8" y2="18.5"/></g>',
  },
  sunny: {
    inner: '<circle cx="12" cy="12" r="3.5" fill="currentColor"/><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="12" y1="2.8" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="21.2"/><line x1="4.8" y1="4.8" x2="6.4" y2="6.4"/><line x1="17.6" y1="17.6" x2="19.2" y2="19.2"/><line x1="2.8" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="21.2" y2="12"/><line x1="4.8" y1="19.2" x2="6.4" y2="17.6"/><line x1="17.6" y1="6.4" x2="19.2" y2="4.8"/></g>',
  },
  windy: {
    inner: '<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 9h10a2 2 0 1 0-2-2"/><path d="M4 13h13a2 2 0 1 1-2 2"/><path d="M4 17h7a1.8 1.8 0 1 1-1.8 1.8"/></g>',
  },
  "windy-variant": {
    inner: '<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 8h10a2 2 0 1 0-2-2"/><path d="M4 12h14a2 2 0 1 1-2 2"/><path d="M4 16h8"/></g>',
  },
  exceptional: {
    inner: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  },
};

const WEATHER_CONDITION_LABELS = {
  "clear-night": "Clear night",
  cloudy: "Cloudy",
  exceptional: "Exceptional",
  fog: "Fog",
  hail: "Hail",
  lightning: "Lightning",
  "lightning-rainy": "Lightning & rain",
  partlycloudy: "Partly cloudy",
  pouring: "Pouring",
  rainy: "Rainy",
  snowy: "Snowy",
  "snowy-rainy": "Snowy & rainy",
  sunny: "Sunny",
  windy: "Windy",
  "windy-variant": "Windy",
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      default: return "&#39;";
    }
  });
}

function readNumber(value, fallback, name) {
  if (value === undefined || value === null || value === "") return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`${name} must be a number`);
  return number;
}

function toCelsius(value, unit) {
  if (!Number.isFinite(value)) return null;
  const u = String(unit || "").toLowerCase();
  if (u.includes("f")) return (value - 32) * 5 / 9;
  return value;
}

function tempColor(tempC) {
  // -20C white -> +40C red
  const t = Math.max(0, Math.min(1, (tempC - (-20)) / 60));
  const r = Math.round(245 + (235 - 245) * t);
  const g = Math.round(247 + (59 - 247) * t);
  const b = Math.round(250 + (59 - 250) * t);
  return `rgb(${r},${g},${b})`;
}

function formatTemp(value) {
  if (!Number.isFinite(value)) return "—";
  return `${Math.round(value)}°`;
}

function formatDay(dateStr, locale) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale || undefined, { weekday: "short" }).format(date);
}

class WeatherCard extends HTMLElement {
  static getStubConfig() {
    return { entity: "", name: "", hours: WEATHER_DEFAULT_HOURS, forecast_days: WEATHER_DEFAULT_FORECAST_DAYS };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: "entity",
          label: "Weather entity",
          required: true,
          selector: { entity: { domain: "weather" } },
        },
        { name: "name", label: "Name (optional)", selector: { text: {} } },
        {
          name: "hours",
          label: "Graph hours",
          selector: { number: { min: WEATHER_MIN_HOURS, max: WEATHER_MAX_HOURS, step: 1, mode: "box" } },
        },
        {
          name: "forecast_days",
          label: "Forecast days",
          selector: { number: { min: WEATHER_MIN_FORECAST_DAYS, max: WEATHER_MAX_FORECAST_DAYS, step: 1, mode: "box" } },
        },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._hourly = null;
    this._daily = null;
    this._dailyStatus = "idle"; // idle | loading | ready
    this._unsubHourly = null;
    this._unsubDaily = null;
    this._subEntity = null;
    this._render();
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    const entity = typeof config.entity === "string" ? config.entity.trim() : "";
    if (config.entity !== undefined && config.entity !== null && config.entity !== "" && !entity) {
      throw new Error("entity must be a weather entity ID");
    }
    const hours = Math.round(readNumber(config.hours, WEATHER_DEFAULT_HOURS, "hours"));
    if (hours < WEATHER_MIN_HOURS || hours > WEATHER_MAX_HOURS) {
      throw new Error(`hours must be between ${WEATHER_MIN_HOURS} and ${WEATHER_MAX_HOURS}`);
    }
    const forecastDays = Math.round(readNumber(config.forecast_days, WEATHER_DEFAULT_FORECAST_DAYS, "forecast_days"));
    if (forecastDays < WEATHER_MIN_FORECAST_DAYS || forecastDays > WEATHER_MAX_FORECAST_DAYS) {
      throw new Error(`forecast_days must be between ${WEATHER_MIN_FORECAST_DAYS} and ${WEATHER_MAX_FORECAST_DAYS}`);
    }
    const nextEntity = entity;
    const entityChanged = this._config?.entity !== nextEntity;
    this._config = {
      entity: nextEntity,
      name: config.name == null ? "" : String(config.name),
      hours,
      forecast_days: forecastDays,
    };
    if (entityChanged) {
      this._resetForecasts();
    }
    this._render();
    this._ensureSubscriptions();
  }

  set hass(hass) {
    const oldHass = this._hass;
    this._hass = hass;
    this._render();
    if (!oldHass || oldHass.connection !== hass?.connection) {
      this._ensureSubscriptions();
    }
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    this._render();
    this._ensureSubscriptions();
  }

  disconnectedCallback() {
    this._unsubscribe();
  }

  getCardSize() {
    return 4;
  }

  getGridOptions() {
    return { columns: 12, rows: 5, min_rows: 4 };
  }

  _expectsDaily() {
    const entity = this._config?.entity;
    if (!entity) return false;
    const stateObj = this._stateObj();
    if (!stateObj) return true;
    const supported = Number(stateObj?.attributes?.supported_features || 0);
    if (supported === 0) return true;
    return (supported & 1) === 1;
  }

  _resetForecasts() {
    this._hourly = null;
    this._daily = null;
    this._dailyStatus = this._expectsDaily() ? "loading" : "idle";
    this._unsubscribe();
  }

  _unsubscribe() {
    if (typeof this._unsubHourly === "function") this._unsubHourly();
    if (typeof this._unsubDaily === "function") this._unsubDaily();
    this._unsubHourly = null;
    this._unsubDaily = null;
    this._subEntity = null;
  }

  async _ensureSubscriptions() {
    const entity = this._config?.entity;
    const conn = this._hass?.connection;
    if (!entity || !conn) return;
    if (this._subEntity === entity && (this._unsubHourly || this._unsubDaily)) return;

    this._unsubscribe();
    this._subEntity = entity;

    const stateObj = this._hass?.states?.[entity];
    const supported = Number(stateObj?.attributes?.supported_features || 0);
    const supportsDaily = (supported & 1) === 1;
    const supportsHourly = (supported & 2) === 2;

    // If features are unknown (0) or not reported, try both; failures are ignored.
    const wantDaily = supportsDaily || supported === 0;
    const wantHourly = supportsHourly || supported === 0;

    if (!wantDaily && this._dailyStatus === "loading") {
      this._dailyStatus = "idle";
      this._render();
    }

    if (wantHourly) {
      try {
        const unsub = await conn.subscribeMessage(
          (event) => {
            if (this._subEntity !== entity) return;
            this._hourly = Array.isArray(event?.forecast) ? event.forecast : null;
            this._render();
          },
          { type: "weather/subscribe_forecast", forecast_type: "hourly", entity_id: entity }
        );
        if (this._subEntity !== entity) {
          unsub();
        } else {
          this._unsubHourly = unsub;
        }
      } catch (_err) {
        // Hourly forecast may not be supported; ignore.
      }
    }

    if (wantDaily) {
      if (this._dailyStatus !== "ready") this._dailyStatus = "loading";
      try {
        const unsub = await conn.subscribeMessage(
          (event) => {
            if (this._subEntity !== entity) return;
            this._daily = Array.isArray(event?.forecast) ? event.forecast : null;
            this._dailyStatus = "ready";
            this._render();
          },
          { type: "weather/subscribe_forecast", forecast_type: "daily", entity_id: entity }
        );
        if (this._subEntity !== entity) {
          unsub();
        } else {
          this._unsubDaily = unsub;
        }
      } catch (_err) {
        // Daily forecast may not be supported; ignore.
        if (this._subEntity === entity && !Array.isArray(this._daily)) {
          this._dailyStatus = "idle";
          this._render();
        }
      }
    }
  }

  _stateObj() {
    const entity = this._config?.entity;
    if (!entity || !this._hass?.states) return null;
    return this._hass.states[entity] || null;
  }

  _displayName() {
    if (this._config?.name) return this._config.name;
    const s = this._stateObj();
    return s?.attributes?.friendly_name || this._config?.entity || "Weather";
  }

  _condition() {
    const s = this._stateObj();
    return s?.state || "";
  }

  _conditionLabel(condition) {
    if (!condition) return "Unknown";
    return WEATHER_CONDITION_LABELS[condition] || condition.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
  }

  _icon(condition) {
    const paths = WEATHER_ICON_PATHS[condition] || WEATHER_ICON_PATHS.exceptional;
    return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths.inner}</svg>`;
  }

  _tempUnit() {
    const s = this._stateObj();
    return s?.attributes?.temperature_unit || "°C";
  }

  _graphPoints() {
    const hourly = Array.isArray(this._hourly) ? this._hourly : [];
    if (!hourly.length) return [];
    const hours = this._config?.hours ?? WEATHER_DEFAULT_HOURS;
    const now = Date.now();
    const end = now + hours * 60 * 60 * 1000;
    const points = [];
    for (const item of hourly) {
      const t = Date.parse(item?.datetime);
      const temp = Number(item?.temperature);
      if (!Number.isFinite(t) || !Number.isFinite(temp)) continue;
      if (t < now - 60 * 60 * 1000 || t > end) continue;
      points.push({ t, temp });
    }
    // Ensure we have at least 2 points
    if (points.length < 2) return [];
    points.sort((a, b) => a.t - b.t);
    return points;
  }

  _buildGraphSvg(points, unit) {
    if (!points.length) {
      return `<div class="graph-empty"></div>`;
    }
    const w = 420;
    const h = 160;
    const padX = 0;
    const top = 18;
    const bottom = 18;
    const temps = points.map((p) => p.temp);
    let min = Math.min(...temps);
    let max = Math.max(...temps);
    if (max - min < 1) { max += 1; min -= 1; }
    const range = max - min || 1;
    const tMin = points[0].t;
    const tMax = points[points.length - 1].t || (tMin + 1);
    const tRange = (tMax - tMin) || 1;
    const xFor = (t) => padX + ((t - tMin) / tRange) * (w - padX * 2);
    const yFor = (temp) => h - bottom - ((temp - min) / range) * (h - top - bottom);

    const coords = points.map((p) => ({ x: xFor(p.t), y: yFor(p.temp), temp: p.temp, tempC: toCelsius(p.temp, unit) }));
    let d = `M${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)} `;
    for (let i = 1; i < coords.length; i++) {
      const p0 = coords[i - 1];
      const p1 = coords[i];
      const cx = (p0.x + p1.x) / 2;
      d += `C${cx.toFixed(1)},${p0.y.toFixed(1)} ${cx.toFixed(1)},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)} `;
    }
    d = d.trim();
    const area = `${d} L${coords[coords.length - 1].x.toFixed(1)},${(h - 4).toFixed(1)} L${coords[0].x.toFixed(1)},${(h - 4).toFixed(1)} Z`;

    const stops = coords.map((c, i) => {
      const offset = (i / (coords.length - 1)) * 100;
      const color = tempColor(c.tempC ?? 0);
      return { offset, color };
    });
    const strokeStops = stops.map((s) => `<stop offset="${s.offset.toFixed(1)}%" stop-color="${s.color}" stop-opacity="0.55"/>`).join("");
    const fillStops = stops.map((s) => `<stop offset="${s.offset.toFixed(1)}%" stop-color="${s.color}" stop-opacity="0.20"/>`).join("");

    return `
      <svg class="graph-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="tempStroke" x1="0%" y1="0%" x2="100%" y2="0%">${strokeStops}</linearGradient>
          <linearGradient id="tempFill" x1="0%" y1="0%" x2="100%" y2="0%">${fillStops}</linearGradient>
          <linearGradient id="fadeDown" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="white" stop-opacity="1"/>
            <stop offset="100%" stop-color="white" stop-opacity="0"/>
          </linearGradient>
          <mask id="areaMask"><path d="${area}" fill="url(#fadeDown)"/></mask>
        </defs>
        <path d="${area}" fill="url(#tempFill)" mask="url(#areaMask)"></path>
        <path d="${d}" fill="none" stroke="url(#tempStroke)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></path>
      </svg>`;
  }

  _renderDailyPlaceholders(count) {
    return Array.from({ length: count }, () => `
        <div class="day day-placeholder" aria-hidden="true">
          <div class="day-name"><span class="ph ph-text"></span></div>
          <div class="day-icon"><span class="ph ph-icon"></span></div>
          <div class="day-lo"><span class="ph ph-temp"></span></div>
          <div class="bar"><div class="bar-fill bar-fill-placeholder"></div></div>
          <div class="day-hi"><span class="ph ph-temp"></span></div>
        </div>`).join("");
  }

  _renderDaily(locale) {
    const daily = Array.isArray(this._daily) ? this._daily : [];
    const count = this._config?.forecast_days ?? WEATHER_DEFAULT_FORECAST_DAYS;
    if (!daily.length) {
      if (this._dailyStatus === "loading") {
        return this._renderDailyPlaceholders(count);
      }
      return `<div class="forecast-empty">No daily forecast available</div>`;
    }
    const days = daily.slice(0, count);
    const lows = days.map((d) => Number(d.templow)).filter(Number.isFinite);
    const highs = days.map((d) => Number(d.temperature)).filter(Number.isFinite);
    const gmin = (lows.length ? Math.min(...lows) : 0) - 2;
    const gmax = (highs.length ? Math.max(...highs) : 100) + 2;
    const span = gmax - gmin || 1;
    const today = new Date().toDateString();

    return days.map((d, i) => {
      const date = new Date(d.datetime);
      const isToday = !Number.isNaN(date.getTime()) && date.toDateString() === today;
      const label = isToday ? "Today" : formatDay(d.datetime, locale);
      const cond = d.condition || "";
      const lo = Number(d.templow);
      const hi = Number(d.temperature);
      const loLabel = formatTemp(lo);
      const hiLabel = formatTemp(hi);
      const loPct = Number.isFinite(lo) ? ((lo - gmin) / span) * 100 : 0;
      const hiPct = Number.isFinite(hi) ? ((hi - gmin) / span) * 100 : 100;
      const left = Math.min(loPct, hiPct);
      const width = Math.max(6, Math.abs(hiPct - loPct));
      const barColor = Number.isFinite(hi) ? tempColor(toCelsius(hi, this._tempUnit()) ?? 0) : "var(--secondary-text-color)";
      const icon = this._icon(cond);
      return `
        <div class="day">
          <div class="day-name ${isToday ? "today" : ""}">${escapeHtml(label)}</div>
          <div class="day-icon" title="${escapeHtml(this._conditionLabel(cond))}">${icon}</div>
          <div class="day-lo">${loLabel}</div>
          <div class="bar"><div class="bar-fill" style="left:${left.toFixed(1)}%;width:${width.toFixed(1)}%;background:${barColor};"></div></div>
          <div class="day-hi">${hiLabel}</div>
        </div>`;
    }).join("");
  }

  _render() {
    if (!this.shadowRoot) return;

    const entity = this._config?.entity || "";
    const stateObj = this._stateObj();
    const condition = this._condition();
    const name = this._displayName();
    const temp = Number(stateObj?.attributes?.temperature);
    const humidity = Number(stateObj?.attributes?.humidity);
    const feelsLike = Number(stateObj?.attributes?.apparent_temperature);
    const unit = this._tempUnit();
    const locale = this._hass?.locale?.language || undefined;

    const hasTemp = Number.isFinite(temp);
    const tempDisplay = hasTemp ? `${Math.round(temp)}<span class="unit">${escapeHtml(unit.replace("°", ""))}°</span>` : `<span class="temp-empty">—</span>`;
    // Better: show 72°F style
    const tempMain = hasTemp ? `${Math.round(temp)}` : "—";
    const tempUnit = hasTemp ? `°${escapeHtml(unit.replace("°", ""))}` : "";

    const conditionLabel = this._conditionLabel(condition);
    const conditionIcon = this._icon(condition || "exceptional");

    const humidityLabel = Number.isFinite(humidity) ? `${Math.round(humidity)}%` : "—";
    const feelsLabel = Number.isFinite(feelsLike) ? `${Math.round(feelsLike)}°` : "—";
    const showFeels = Number.isFinite(feelsLike);

    const graphPoints = this._graphPoints();
    const graphSvg = this._buildGraphSvg(graphPoints, unit);
    const dailyHtml = this._renderDaily(locale);

    const missing = !entity;
    const unavailable = entity && !stateObj;

    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; height: 100%; }
        ha-card {
          height: 100%;
          overflow: hidden;
          border-radius: var(--ha-card-border-radius, 16px);
          background: var(--ha-card-background, var(--card-background-color, #1c1c1c));
          color: var(--primary-text-color, #e1e1e1);
          box-sizing: border-box;
        }
        .card {
          position: relative;
          display: flex;
          flex-direction: column;
          height: 100%;
          min-height: 100%;
        }
        .top {
          position: relative;
          padding: 18px 20px 0;
          min-height: 170px;
          overflow: hidden;
        }
        .graph {
          position: absolute;
          left: 0;
          right: 0;
          top: 0;
          bottom: 34px;
          z-index: 0;
          pointer-events: none;
        }
        .graph-svg {
          width: 100%;
          height: 100%;
          display: block;
        }
        .graph-empty { width: 100%; height: 100%; }
        .header {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
        }
        .left { min-width: 0; }
        .condition {
          display: flex;
          align-items: center;
          gap: 8px;
          color: var(--secondary-text-color, #9b9b9b);
          font-size: 14px;
          font-weight: 500;
          line-height: 1.2;
        }
        .condition .icon {
          width: 22px;
          height: 22px;
          flex: 0 0 auto;
          color: var(--secondary-text-color, #c8ced6);
        }
        .temp {
          margin-top: 10px;
          font-size: 64px;
          font-weight: 300;
          line-height: 0.95;
          letter-spacing: -2px;
          color: var(--primary-text-color, #f2f2f2);
        }
        .temp .unit {
          font-size: 28px;
          font-weight: 400;
          letter-spacing: 0;
          color: var(--secondary-text-color, #9b9b9b);
          margin-left: 2px;
          vertical-align: top;
          position: relative;
          top: 10px;
        }
        .temp-empty { color: var(--secondary-text-color, #9b9b9b); }
        .name {
          font-size: 15px;
          font-weight: 600;
          color: var(--primary-text-color, #e2e2e2);
          text-align: right;
          padding-top: 4px;
          word-break: break-word;
        }
        .meta {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-top: 28px;
          padding: 0 2px 10px;
          font-size: 13px;
          color: var(--secondary-text-color, #cfcfcf);
        }
        .meta-item {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
        }
        .meta-item .icon {
          width: 16px;
          height: 16px;
          flex: 0 0 auto;
          color: var(--secondary-text-color, #9ab7cf);
        }
        .meta strong {
          color: var(--primary-text-color, #f0f0f0);
          font-weight: 500;
        }
        .divider {
          height: 1px;
          background: var(--divider-color, rgba(255,255,255,0.08));
          margin: 0;
        }
        .forecast {
          padding: 10px 20px 14px;
        }
        .forecast-title {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.06em;
          color: var(--secondary-text-color, #7f7f7f);
          margin-bottom: 6px;
          text-transform: uppercase;
        }
        .day {
          display: grid;
          grid-template-columns: 64px 30px 36px 1fr 36px;
          align-items: center;
          gap: 8px;
          padding: 4px 0;
          font-size: 13px;
        }
        .day + .day {
          border-top: 1px solid var(--divider-color, rgba(255,255,255,0.05));
        }
        .day-name {
          color: var(--secondary-text-color, #d6d6d6);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .day-name.today {
          color: var(--primary-text-color, #f0f0f0);
          font-weight: 500;
        }
        .day-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--secondary-text-color, #c8ced6);
        }
        .day-icon .icon {
          width: 22px;
          height: 22px;
        }
        .day-lo {
          color: var(--secondary-text-color, #8ea8c2);
          text-align: right;
          font-variant-numeric: tabular-nums;
        }
        .day-hi {
          color: var(--primary-text-color, #ececec);
          text-align: right;
          font-weight: 500;
          font-variant-numeric: tabular-nums;
        }
        .bar {
          height: 4px;
          background: color-mix(in srgb, var(--primary-text-color, #fff) 10%, transparent);
          border-radius: 999px;
          position: relative;
          overflow: hidden;
        }
        .bar-fill {
          position: absolute;
          top: 0;
          bottom: 0;
          min-width: 4px;
          border-radius: 999px;
          opacity: 0.8;
        }
        .day-placeholder .day-name,
        .day-placeholder .day-icon,
        .day-placeholder .day-lo,
        .day-placeholder .day-hi {
          display: flex;
          align-items: center;
        }
        .day-placeholder .day-lo,
        .day-placeholder .day-hi { justify-content: flex-end; }
        .day-placeholder .day-icon { justify-content: center; }
        .ph {
          display: inline-block;
          border-radius: 999px;
          background: color-mix(in srgb, var(--primary-text-color, #fff) 10%, transparent);
        }
        .ph-text { width: 42px; height: 10px; }
        .ph-icon { width: 18px; height: 18px; border-radius: 6px; }
        .ph-temp { width: 24px; height: 10px; }
        .bar-fill-placeholder {
          left: 15%;
          width: 45%;
          background: color-mix(in srgb, var(--primary-text-color, #fff) 12%, transparent);
          opacity: 0.5;
        }
        .forecast-empty, .empty {
          color: var(--secondary-text-color, #9b9b9b);
          font-size: 13px;
          padding: 10px 0 2px;
        }
        .empty {
          padding: 18px 20px;
        }
      </style>
      <ha-card>
        ${missing ? `
          <div class="empty">Select a weather entity.</div>
        ` : `
        <div class="card">
          <div class="top">
            <div class="graph">${graphSvg}</div>
            <div class="header">
              <div class="left">
                <div class="condition">
                  ${conditionIcon}
                  <span>${escapeHtml(unavailable ? "Unavailable" : conditionLabel)}</span>
                </div>
                <div class="temp">${tempMain}<span class="unit">${tempUnit}</span></div>
              </div>
              <div class="name">${escapeHtml(name)}</div>
            </div>
            <div class="meta">
              <div class="meta-item" title="Humidity">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M12 3.5c-2.8 3.2-5.5 6.7-5.5 9.8a5.5 5.5 0 1 0 11 0c0-3.1-2.7-6.6-5.5-9.8Z" fill="none" stroke="currentColor" stroke-width="1.6"/>
                  <path d="M9.2 14.2c.2 1.4 1.3 2.5 2.8 2.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
                </svg>
                <span>Humidity <strong>${escapeHtml(humidityLabel)}</strong></span>
              </div>
              ${showFeels ? `<div class="meta-item">Feels like <strong>${escapeHtml(feelsLabel)}</strong></div>` : `<div></div>`}
            </div>
          </div>
          <div class="divider"></div>
          <div class="forecast">
            <div class="forecast-title">${escapeHtml(String(this._config?.forecast_days ?? WEATHER_DEFAULT_FORECAST_DAYS))}-Day Forecast</div>
            ${dailyHtml}
          </div>
        </div>
        `}
      </ha-card>
    `;
  }
}

customElements.define("weather-card", WeatherCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "weather-card",
  name: "Weather",
  description: "Current weather with a temperature graph and 7-day forecast.",
  preview: true,
});
