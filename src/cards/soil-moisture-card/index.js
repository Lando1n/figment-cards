// Soil Moisture card: shows a sensor reading as a tinted tile whose background
// colour follows the configured moisture thresholds.

const SOIL_DEFAULT_MIN = 30;
const SOIL_DEFAULT_MAX = 60;
const SOIL_DEFAULT_BUFFER = 5;
const SOIL_DEFAULT_ICON = "mdi:watering-can";
const SOIL_NEUTRAL_BACKGROUND = "hsla(0, 0%, 50%, 0.2)";

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const roundHue = (hue) => Math.round(clamp(hue, 0, 120) * 10) / 10;

function readNumber(value, fallback, name) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new Error(`${name} must be a number`);
  }
  return number;
}

class SoilMoistureCard extends HTMLElement {
  static getStubConfig() {
    return {
      entity: "sensor.soil_moisture",
      name: "Garden soil",
      icon: SOIL_DEFAULT_ICON,
      min: SOIL_DEFAULT_MIN,
      max: SOIL_DEFAULT_MAX,
      buffer: SOIL_DEFAULT_BUFFER,
    };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: "entity",
          label: "Soil moisture sensor",
          required: true,
          selector: { entity: { domain: "sensor" } },
        },
        { name: "name", label: "Name (optional)", selector: { text: {} } },
        { name: "icon", label: "Icon (optional)", selector: { icon: {} } },
        {
          name: "min",
          label: "Minimum safe moisture (%)",
          selector: { number: { min: 0, max: 100, step: 1, mode: "box" } },
        },
        {
          name: "max",
          label: "Maximum safe moisture (%)",
          selector: { number: { min: 0, max: 100, step: 1, mode: "box" } },
        },
        {
          name: "buffer",
          label: "Warning buffer (%)",
          selector: { number: { min: 0, max: 100, step: 1, mode: "box" } },
        },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._preview = false;
    this._render();
  }

  set preview(value) {
    this._preview = !!value;
    this._render();
  }

  get preview() {
    return this._preview;
  }

  setConfig(config) {
    if (!config || typeof config !== "object") {
      throw new Error("Invalid configuration");
    }
    const entity = typeof config.entity === "string" ? config.entity.trim() : "";

    const min = readNumber(config.min, SOIL_DEFAULT_MIN, "min");
    const max = readNumber(config.max, SOIL_DEFAULT_MAX, "max");
    const buffer = readNumber(config.buffer, SOIL_DEFAULT_BUFFER, "buffer");

    if (min < 0 || max > 100 || min >= max) {
      throw new Error("min and max must satisfy 0 <= min < max <= 100");
    }
    if (buffer < 0) {
      throw new Error("buffer must be 0 or greater");
    }
    if (buffer * 2 > max - min) {
      throw new Error("buffer must be at most half the range between min and max");
    }

    this._config = {
      entity,
      name: config.name == null ? "" : String(config.name),
      icon:
        typeof config.icon === "string" && config.icon.trim()
          ? config.icon.trim()
          : SOIL_DEFAULT_ICON,
      min,
      max,
      buffer,
    };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    this._render();
  }

  getCardSize() {
    return 1;
  }

  getGridOptions() {
    return {
      columns: 12,
      rows: 1,
      min_rows: 1,
    };
  }

  _isPreview() {
    return !!this._preview;
  }

  _stateInfo() {
    const entityId = this._config?.entity || "";
    const stateObj = this._hass?.states?.[entityId];
    if (stateObj) {
      const raw = String(stateObj.state ?? "").trim();
      const value = raw === "" ? NaN : Number(raw);
      if (!Number.isFinite(value)) {
        return { value: null, label: raw || "unknown" };
      }
      return { value, label: `${raw}%` };
    }
    if (this._isPreview() || !this._hass || !entityId) {
      return { value: 42, label: "42%", demo: true };
    }
    return { value: null, label: "unavailable" };
  }

  _zone(value) {
    if (value === null) {
      return "unavailable";
    }
    if (value < this._config.min) {
      return "low";
    }
    if (value > this._config.max) {
      return "high";
    }
    return "safe";
  }

  _background(value) {
    if (value === null) {
      return SOIL_NEUTRAL_BACKGROUND;
    }

    const { min, max, buffer } = this._config;

    if (value < min) {
      const hue = min > 0 ? (value / min) * 35 : 0;
      return `hsla(${roundHue(hue)}, 100%, 50%, 0.2)`;
    }

    if (value > max) {
      const hue = max < 100 ? 35 - ((value - max) / (100 - max)) * 35 : 0;
      return `hsla(${roundHue(hue)}, 100%, 50%, 0.2)`;
    }

    let hue;
    if (buffer > 0 && value <= min + buffer) {
      hue = 35 + ((value - min) / buffer) * 85;
    } else if (buffer > 0 && value >= max - buffer) {
      hue = 120 - ((value - (max - buffer)) / buffer) * 85;
    } else {
      hue = 120;
    }
    return `hsla(${roundHue(hue)}, 100%, 40%, 0.2)`;
  }

  _name(stateObj) {
    if (this._config?.name?.trim()) {
      return this._config.name.trim();
    }
    const friendly = stateObj?.attributes?.friendly_name;
    if (typeof friendly === "string" && friendly.trim()) {
      return friendly.trim();
    }
    return this._config?.entity || "Soil Moisture";
  }

  _render() {
    if (!this.shadowRoot) {
      return;
    }
    if (!this._config) {
      this.shadowRoot.innerHTML = "";
      return;
    }

    const stateObj = this._hass?.states?.[this._config.entity];
    const info = this._stateInfo();
    const zone = this._zone(info.value);
    const background = this._background(info.value);
    const name = this._name(stateObj);
    const icon = this._config.icon;

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          height: 100%;
        }
        ha-card {
          position: relative;
          display: flex;
          align-items: center;
          height: 100%;
          box-sizing: border-box;
          overflow: hidden;
          border-radius: 16px;
          border: 1px solid rgba(0, 0, 0, 0.1);
          transition: background-color 1s ease;
          color: var(--primary-text-color, #212121);
        }
        .content {
          position: relative;
          display: flex;
          align-items: center;
          gap: 14px;
          width: 100%;
          min-width: 0;
          padding: 12px 16px;
          box-sizing: border-box;
        }
        .icon {
          position: relative;
          z-index: 1;
          flex: 0 0 auto;
          color: inherit;
          --mdc-icon-size: 30px;
        }
        .name {
          position: relative;
          z-index: 1;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: 1.05rem;
          font-weight: 500;
          line-height: 1.2;
        }
        .value {
          position: absolute;
          right: 12px;
          top: 50%;
          transform: translateY(-50%);
          z-index: 0;
          font-size: 3.5rem;
          font-weight: 900;
          line-height: 1;
          letter-spacing: -2px;
          white-space: nowrap;
          opacity: 0.15;
          pointer-events: none;
        }
      </style>
      <ha-card data-zone="${escapeHtml(zone)}" style="background-color: ${escapeHtml(background)}">
        <div class="content">
          <ha-icon class="icon" icon="${escapeHtml(icon)}" aria-hidden="true"></ha-icon>
          <span class="name">${escapeHtml(name)}</span>
          <span class="value">${escapeHtml(info.label)}</span>
        </div>
      </ha-card>
    `;
  }
}

customElements.define("soil-moisture-card", SoilMoistureCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "soil-moisture-card",
  name: "Soil Moisture",
  description: "Show a soil moisture reading with threshold colour bands.",
  preview: true,
});
