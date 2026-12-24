// Climate card: shows room temperature and humidity with a selectable primary metric.

const DEFAULT_PRIMARY = "temperature";
const PRIMARY_OPTIONS = new Set(["temperature", "humidity"]);

const METRICS = {
  temperature: {
    key: "temperature",
    label: "Temperature",
    icon: "temperature",
  },
  humidity: {
    key: "humidity",
    label: "Humidity",
    icon: "humidity",
  },
};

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

function metricIcon(kind) {
  if (kind === "humidity") {
    return `
      <svg class="metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
        <path d="M12 3.5C12 3.5 6.5 10 6.5 14.2a5.5 5.5 0 1 0 11 0C17.5 10 12 3.5 12 3.5Z"/>
        <path d="M9.2 14.6a2.9 2.9 0 0 0 2.8 2.4"/>
      </svg>
    `;
  }
  return `
    <svg class="metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a3.5 3.5 0 1 0 4 0Z"/>
      <path d="M10 8h-1.5"/>
      <path d="M10 11h-1.5"/>
      <path d="M12 17.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" fill="currentColor" stroke="none"/>
    </svg>
  `;
}

function roomIcon() {
  return `
    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path d="M3 10.5 12 3l9 7.5"/>
      <path d="M5.5 9.8V21h13V9.8"/>
      <path d="M10 21v-5a2 2 0 1 1 4 0v5"/>
    </svg>
  `;
}

class ClimateCard extends HTMLElement {
  static getStubConfig() {
    return {
      name: "",
      temperature_entity: "",
      humidity_entity: "",
      primary: DEFAULT_PRIMARY,
    };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "name", label: "Room name (optional)", selector: { text: {} } },
        {
          name: "temperature_entity",
          label: "Temperature entity",
          required: true,
          selector: { entity: { domain: "sensor" } },
        },
        {
          name: "humidity_entity",
          label: "Humidity entity",
          required: true,
          selector: { entity: { domain: "sensor" } },
        },
        {
          name: "primary",
          label: "Primary metric",
          required: true,
          selector: {
            select: {
              mode: "dropdown",
              options: [
                { value: "temperature", label: "Temperature" },
                { value: "humidity", label: "Humidity" },
              ],
            },
          },
        },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._render();
  }

  setConfig(config) {
    if (!config || typeof config !== "object") {
      throw new Error("Invalid configuration");
    }
    if (typeof config.temperature_entity !== "string" || !config.temperature_entity.trim()) {
      throw new Error("temperature_entity is required");
    }
    if (typeof config.humidity_entity !== "string" || !config.humidity_entity.trim()) {
      throw new Error("humidity_entity is required");
    }
    const primary = config.primary == null || config.primary === "" ? DEFAULT_PRIMARY : String(config.primary);
    if (!PRIMARY_OPTIONS.has(primary)) {
      throw new Error("primary must be temperature or humidity");
    }

    this._config = {
      name: config.name == null ? "" : String(config.name),
      temperature_entity: config.temperature_entity.trim(),
      humidity_entity: config.humidity_entity.trim(),
      primary,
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
    return 2;
  }

  getGridOptions() {
    return {
      columns: 12,
      rows: 2,
      min_rows: 2,
      min_columns: 2,
    };
  }

  _stateInfo(entityId) {
    const stateObj = this._hass?.states?.[entityId];
    if (!stateObj) {
      return { label: "unavailable", unit: "", raw: null, stateObj: null };
    }
    const raw = String(stateObj.state ?? "").trim();
    if (!raw || raw === "unknown" || raw === "unavailable") {
      return { label: raw || "unknown", unit: "", raw: null, stateObj };
    }
    const unit = String(stateObj.attributes?.unit_of_measurement ?? "").trim();
    return { label: raw, unit, raw, stateObj };
  }

  _displayName() {
    if (this._config?.name?.trim()) {
      return this._config.name.trim();
    }
    const primaryEntity = this._config?.primary === "humidity"
      ? this._config?.humidity_entity
      : this._config?.temperature_entity;
    const stateObj = this._hass?.states?.[primaryEntity];
    const friendly = stateObj?.attributes?.friendly_name;
    if (typeof friendly === "string" && friendly.trim()) {
      return friendly.trim();
    }
    return primaryEntity || "Climate";
  }

  _formatValue(info) {
    if (info.raw === null) {
      return escapeHtml(info.label);
    }
    const value = escapeHtml(info.label);
    const unit = info.unit ? `<span class="unit">${escapeHtml(info.unit)}</span>` : "";
    return `${value}${unit}`;
  }

  _metricRow(kind, info, isPrimary) {
    const metric = METRICS[kind];
    const unavailable = info.raw === null ? " unavailable" : "";
    const role = isPrimary ? "primary" : "secondary";
    return `
      <div class="metric metric-${escapeHtml(role)}${unavailable}" data-metric="${escapeHtml(kind)}" aria-label="${escapeHtml(metric.label)} ${escapeHtml(info.label)}${info.unit ? ` ${escapeHtml(info.unit)}` : ""}">
        <div class="metric-label">
          ${metricIcon(kind)}
          <span>${escapeHtml(metric.label)}</span>
        </div>
        <div class="metric-value">${this._formatValue(info)}</div>
      </div>
    `;
  }

  _render() {
    if (!this.shadowRoot) {
      return;
    }
    if (!this._config) {
      this.shadowRoot.innerHTML = "";
      return;
    }

    const tempInfo = this._stateInfo(this._config.temperature_entity);
    const humidityInfo = this._stateInfo(this._config.humidity_entity);
    const primary = this._config.primary;
    const secondary = primary === "temperature" ? "humidity" : "temperature";
    const infoByKind = { temperature: tempInfo, humidity: humidityInfo };
    const name = this._displayName();

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          height: 100%;
        }
        ha-card {
          display: flex;
          flex-direction: column;
          justify-content: center;
          height: 100%;
          box-sizing: border-box;
          padding: 14px 16px;
          border-radius: var(--ha-card-border-radius, 16px);
          background: var(--ha-card-background, var(--card-background-color, #fff));
          background: linear-gradient(
            135deg,
            color-mix(in srgb, #ff8a4c 10%, var(--ha-card-background, var(--card-background-color, #fff))),
            var(--ha-card-background, var(--card-background-color, #fff)) 45%,
            color-mix(in srgb, #4fc3f7 10%, var(--ha-card-background, var(--card-background-color, #fff)))
          );
          color: var(--primary-text-color, #212121);
          overflow: hidden;
          container-type: inline-size;
        }
        .header {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          margin-bottom: 12px;
        }
        .icon-badge {
          display: flex;
          flex: 0 0 auto;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          border-radius: 10px;
          background: color-mix(in srgb, var(--primary-color, #03a9f4) 14%, transparent);
          color: var(--primary-color, #03a9f4);
        }
        .icon {
          width: 20px;
          height: 20px;
        }
        .name {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: 1.05rem;
          font-weight: 600;
          line-height: 1.2;
          letter-spacing: -0.01em;
        }
        .metrics {
          display: grid;
          grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
          gap: 10px 14px;
          align-items: end;
        }
        .metric-value,
        .metric-label {
          min-width: 0;
          max-width: 100%;
        }
        .metric {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .metric-label {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
          color: var(--secondary-text-color, #727272);
          font-size: 0.8rem;
          font-weight: 600;
          letter-spacing: 0.02em;
          text-transform: uppercase;
        }
        .metric-label span {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .metric-icon {
          width: 16px;
          height: 16px;
          flex: 0 0 auto;
        }
        .metric-value {
          font-variant-numeric: tabular-nums;
          line-height: 1;
          white-space: nowrap;
        }
        .metric-primary .metric-value {
          font-size: clamp(1.5rem, 12cqw, 2.2rem);
          font-weight: 800;
          letter-spacing: -0.04em;
        }
        .metric-primary[data-metric="temperature"] .metric-icon,
        .metric-primary[data-metric="temperature"] {
          --metric-accent: #ff8a4c;
        }
        .metric-primary[data-metric="humidity"] .metric-icon,
        .metric-primary[data-metric="humidity"] {
          --metric-accent: #4fc3f7;
        }
        .metric-primary .metric-icon {
          color: var(--metric-accent, var(--primary-color, #03a9f4));
        }
        .metric-secondary {
          justify-self: end;
          align-items: flex-end;
        }
        .metric-secondary .metric-value {
          font-size: clamp(0.95rem, 8cqw, 1.25rem);
          font-weight: 700;
          letter-spacing: -0.02em;
          color: var(--primary-text-color, #212121);
        }
        .unit {
          margin-left: 2px;
          font-size: 0.55em;
          font-weight: 700;
          letter-spacing: normal;
          color: var(--secondary-text-color, #727272);
        }
        .metric-secondary .unit {
          font-size: 0.72em;
        }
        .unavailable .metric-value {
          color: var(--secondary-text-color, #727272);
          font-size: 1.1rem;
          font-weight: 600;
          letter-spacing: normal;
        }
        .metric-primary.unavailable .metric-value {
          font-size: 1.4rem;
        }
        @container (max-width: 220px) {
          ha-card {
            padding: 12px;
          }
          .header {
            margin-bottom: 10px;
            gap: 8px;
          }
          .icon-badge {
            width: 30px;
            height: 30px;
          }
          .name {
            font-size: 0.95rem;
          }
          .metrics {
            grid-template-columns: 1fr;
            gap: 8px;
            align-items: start;
          }
          .metric-secondary {
            justify-self: start;
            align-items: flex-start;
          }
        }
        @container (max-width: 150px) {
          ha-card {
            padding: 10px;
          }
          .metric-label span {
            display: none;
          }
          .metric-label {
            gap: 0;
          }
        }
      </style>
      <ha-card>
        <div class="header">
          <div class="icon-badge" aria-hidden="true">
            ${roomIcon()}
          </div>
          <span class="name">${escapeHtml(name)}</span>
        </div>
        <div class="metrics">
          ${this._metricRow(primary, infoByKind[primary], true)}
          ${this._metricRow(secondary, infoByKind[secondary], false)}
        </div>
      </ha-card>
    `;
  }
}

customElements.define("climate-card", ClimateCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "climate-card",
  name: "Climate",
  description: "Show room temperature and humidity with a selectable primary metric.",
  preview: true,
});
