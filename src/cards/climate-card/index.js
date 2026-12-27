// Area Climate card: shows an area's temperature and humidity using the sensors
// configured in Home Assistant Area settings.
// Barlow Condensed fonts (SIL OFL 1.1) live in ./fonts.

import barlowCondensed200 from "./fonts/barlow-condensed-200.woff2";
import barlowCondensed300 from "./fonts/barlow-condensed-300.woff2";
import barlowCondensed400 from "./fonts/barlow-condensed-400.woff2";
import barlowCondensed500 from "./fonts/barlow-condensed-500.woff2";

const FONT_STACK = '"Barlow Condensed", var(--ha-font-family-body, Roboto, sans-serif)';
const FONT_STYLE_ID = "figment-climate-card-fonts";
const FONT_FACES = [
  [200, barlowCondensed200],
  [300, barlowCondensed300],
  [400, barlowCondensed400],
  [500, barlowCondensed500],
];

function ensureFontFaces() {
  if (typeof document === "undefined" || !document.head || document.getElementById(FONT_STYLE_ID)) {
    return;
  }
  const style = document.createElement("style");
  style.id = FONT_STYLE_ID;
  style.textContent = FONT_FACES.map(
    ([weight, src]) =>
      `@font-face { font-family: "Barlow Condensed"; font-style: normal; font-weight: ${weight}; font-display: swap; src: url("${src}") format("woff2"); }`
  ).join("\n");
  document.head.appendChild(style);
}

ensureFontFaces();

const DEFAULT_PRIMARY = "temperature";
const PRIMARY_OPTIONS = new Set(["temperature", "humidity"]);

const METRICS = {
  temperature: {
    key: "temperature",
    label: "Temperature",
  },
  humidity: {
    key: "humidity",
    label: "Humidity",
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
      area: "",
      name: "",
      primary: DEFAULT_PRIMARY,
    };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "area", label: "Area", required: true, selector: { area: {} } },
        { name: "name", label: "Name (optional)", selector: { text: {} } },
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
    this.shadowRoot.addEventListener("click", (event) => {
      const metric = event.target?.closest?.(".metric");
      if (metric) {
        this._openMoreInfo(metric.dataset.metric);
      }
    });
    this._render();
  }

  setConfig(config) {
    if (!config || typeof config !== "object") {
      throw new Error("Invalid configuration");
    }
    if (typeof config.area !== "string" || !config.area.trim()) {
      throw new Error("area is required");
    }
    const primary = config.primary == null || config.primary === "" ? DEFAULT_PRIMARY : String(config.primary);
    if (!PRIMARY_OPTIONS.has(primary)) {
      throw new Error("primary must be temperature or humidity");
    }

    this._config = {
      area: config.area.trim(),
      name: config.name == null ? "" : String(config.name),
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
      min_columns: 2,
      rows: "auto",
    };
  }

  _area() {
    const areaId = this._config?.area;
    if (!areaId) {
      return null;
    }
    return this._hass?.areas?.[areaId] || null;
  }

  _metricEntityId(kind) {
    const area = this._area();
    if (!area) {
      return null;
    }
    const entityId = kind === "humidity" ? area.humidity_entity_id : area.temperature_entity_id;
    return typeof entityId === "string" && entityId ? entityId : null;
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
    const area = this._area();
    const areaName = area?.name;
    if (typeof areaName === "string" && areaName.trim()) {
      return areaName.trim();
    }
    return this._config?.area || "Area Climate";
  }

  _openMoreInfo(kind) {
    const entityId = this._metricEntityId(kind);
    if (!entityId) {
      return;
    }
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      bubbles: true,
      composed: true,
      detail: { entityId },
    }));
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
      <button type="button" class="metric metric-${escapeHtml(role)}${unavailable}" data-metric="${escapeHtml(kind)}" aria-label="${escapeHtml(metric.label)} ${escapeHtml(info.label)}${info.unit ? ` ${escapeHtml(info.unit)}` : ""}">
        ${metricIcon(kind)}
        <div class="metric-value">${this._formatValue(info)}</div>
      </button>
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

    const available = ["temperature", "humidity"].filter((kind) => this._metricEntityId(kind));
    const primary = available.includes(this._config.primary)
      ? this._config.primary
      : (available[0] || this._config.primary);
    const ordered = available.length > 0
      ? [primary, ...available.filter((kind) => kind !== primary)]
      : [];

    const name = this._displayName();
    const areaIcon = this._area()?.icon;
    const areaIconMarkup =
      typeof areaIcon === "string" && areaIcon.trim()
        ? `<ha-icon class="icon" icon="${escapeHtml(areaIcon.trim())}" aria-hidden="true"></ha-icon>`
        : roomIcon();
    const metrics = ordered
      .map((kind, index) => this._metricRow(kind, this._stateInfo(this._metricEntityId(kind)), index === 0))
      .join(`<div class="metric-divider" aria-hidden="true"></div>`);

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          height: 100%;
        }
        ha-card {
          position: relative;
          display: flex;
          flex-direction: column;
          height: 100%;
          box-sizing: border-box;
          border-radius: var(--ha-card-border-radius, 16px);
          background: var(--ha-card-background, var(--card-background-color, #fff));
          background: linear-gradient(
            135deg,
            color-mix(in srgb, #ff8a4c 10%, var(--ha-card-background, var(--card-background-color, #fff))),
            var(--ha-card-background, var(--card-background-color, #fff)) 48%,
            color-mix(in srgb, #4fc3f7 10%, var(--ha-card-background, var(--card-background-color, #fff)))
          );
          color: var(--primary-text-color, #212121);
          overflow: hidden;
          container-type: inline-size;
        }
        .area-icon {
          position: absolute;
          left: -2px;
          top: 50%;
          z-index: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 196px;
          height: 196px;
          transform: translateY(-50%);
          color: var(--primary-color, #03a9f4);
          opacity: 0.13;
          pointer-events: none;
        }
        .icon {
          width: 100%;
          height: 100%;
          --mdc-icon-size: 196px;
          color: inherit;
          stroke-width: 1.15;
        }
        .body {
          position: relative;
          z-index: 1;
          flex: 1;
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          align-items: stretch;
          gap: 18px;
          min-height: 168px;
          padding: 14px 20px;
          box-sizing: border-box;
        }
        .identity {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          justify-content: flex-end;
          min-width: 0;
        }
        .name {
          display: -webkit-box;
          min-width: 0;
          max-width: 3.8em;
          overflow: hidden;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
          overflow-wrap: anywhere;
          font-family: ${FONT_STACK};
          font-size: clamp(1.8rem, 8.5cqw, 3.15rem);
          font-weight: 500;
          line-height: 0.82;
          letter-spacing: 0.005em;
          text-transform: uppercase;
          text-wrap: balance;
        }
        .metrics {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          justify-content: space-between;
          align-self: stretch;
          gap: 7px;
          min-width: 0;
          text-align: right;
        }
        .metric:only-child {
          margin-top: auto;
        }
        .metric {
          display: flex;
          flex-direction: row;
          align-items: center;
          justify-content: flex-end;
          min-width: 0;
          max-width: 100%;
          appearance: none;
          -webkit-appearance: none;
          margin: 0;
          padding: 0;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: inherit;
          font: inherit;
          text-align: inherit;
          cursor: pointer;
          touch-action: manipulation;
        }
        .metric:focus-visible {
          outline: 2px solid var(--primary-color, #03a9f4);
          outline-offset: 4px;
        }
        .metric-primary { gap: 10px; }
        .metric-secondary { gap: 7px; }
        .metric-icon {
          width: 20px;
          height: 20px;
          flex: 0 0 auto;
          stroke-width: 1.6;
        }
        .metric-primary .metric-icon {
          width: 33px;
          height: 33px;
        }
        .metric-value {
          font-family: ${FONT_STACK};
          font-variant-numeric: tabular-nums;
          line-height: 0.82;
          white-space: nowrap;
        }
        .metric-primary .metric-value {
          font-size: clamp(2.4rem, 13.2cqw, 5.2rem);
          font-weight: 200;
          letter-spacing: -0.015em;
        }
        .metric-secondary .metric-value {
          font-size: clamp(1.45rem, 7.4cqw, 3rem);
          font-weight: 300;
          letter-spacing: -0.01em;
          color: var(--primary-text-color, #212121);
        }
        .unit {
          margin-left: 3px;
          font-size: 0.42em;
          font-weight: 400;
          letter-spacing: 0.01em;
          color: var(--secondary-text-color, #727272);
        }
        .metric-secondary .unit {
          font-size: 0.58em;
        }
        .metric-primary[data-metric="temperature"] .metric-icon,
        .metric-secondary[data-metric="temperature"] .metric-icon {
          color: #ff8a4c;
        }
        .metric-primary[data-metric="humidity"] .metric-icon,
        .metric-secondary[data-metric="humidity"] .metric-icon {
          color: #4fc3f7;
        }
        .metric-divider {
          width: 100%;
          height: 1px;
          background: linear-gradient(
            90deg,
            transparent,
            color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent)
          );
        }
        .unavailable .metric-value {
          color: var(--secondary-text-color, #727272);
          font-size: 1.5rem;
          font-weight: 400;
          letter-spacing: 0.01em;
        }
        .metric-primary.unavailable .metric-value {
          font-size: 2.1rem;
        }
        .empty {
          align-self: center;
          max-width: 180px;
          color: var(--secondary-text-color, #727272);
          font-size: 0.95rem;
          line-height: 1.3;
          text-align: right;
        }
        @container (max-width: 420px) {
          .body {
            gap: 10px;
            min-height: 136px;
            padding: 12px 14px;
          }
          .area-icon {
            left: -18px;
            width: 152px;
            height: 152px;
          }
          .icon {
            --mdc-icon-size: 152px;
          }
          .name {
            max-width: 4em;
            font-size: 1.65rem;
          }
          .metrics {
            gap: 4px;
          }
          .metric-primary {
            gap: 7px;
          }
          .metric-primary .metric-icon {
            width: 24px;
            height: 24px;
          }
          .metric-primary .metric-value {
            font-size: 2.1rem;
          }
          .metric-secondary {
            gap: 5px;
          }
          .metric-secondary .metric-icon {
            width: 16px;
            height: 16px;
          }
          .metric-secondary .metric-value {
            font-size: 1.25rem;
          }
        }
        @container (max-width: 230px) {
          .body {
            gap: 6px;
            min-height: 116px;
            padding: 10px;
          }
          .area-icon {
            left: -26px;
            width: 120px;
            height: 120px;
          }
          .icon {
            --mdc-icon-size: 120px;
          }
          .name {
            max-width: 4em;
            font-size: 1.2rem;
          }
          .metric-primary {
            gap: 4px;
          }
          .metric-primary .metric-icon {
            width: 17px;
            height: 17px;
          }
          .metric-primary .metric-value {
            font-size: 1.55rem;
          }
          .metric-secondary {
            gap: 3px;
          }
          .metric-secondary .metric-icon {
            width: 12px;
            height: 12px;
          }
          .metric-secondary .metric-value {
            font-size: 1rem;
          }
          .unit {
            margin-left: 1px;
          }
        }
      </style>
      <ha-card>
        <div class="area-icon" aria-hidden="true">
          ${areaIconMarkup}
        </div>
        <div class="body">
          <div class="identity">
            <span class="name">${escapeHtml(name)}</span>
          </div>
          ${ordered.length
            ? `<div class="metrics${ordered.length === 1 ? " single" : ""}">${metrics}</div>`
            : `<div class="empty">No area temperature or humidity sensor set</div>`}
        </div>
      </ha-card>
    `;
  }
}

customElements.define("climate-card", ClimateCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "climate-card",
  name: "Area Climate Card",
  description: "Show an area's temperature and humidity from Area settings.",
  preview: true,
});
