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

function formatStateValue(raw) {
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    return raw;
  }
  return value.toFixed(1).replace(/\.0$/, "");
}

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
    this._resizeObserver = null;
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
    this._observeHeight();
    if (document.fonts?.load) {
      document.fonts
        .load('500 1em "Barlow Condensed"')
        .then(() => {
          if (this.isConnected) {
            this._fitName();
          }
        })
        .catch(() => {});
    }
  }

  disconnectedCallback() {
    this._resizeObserver?.disconnect();
    this._resizeObserver = null;
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return {
      columns: 12,
      min_columns: 2,
      rows: 2,
      min_rows: 1,
    };
  }

  _updateHeightMode(height) {
    if (!height || height <= 0) {
      return;
    }
    const mode = height <= 88 ? "short" : height < 168 ? "medium" : "tall";
    if (this.dataset.height !== mode) {
      this.dataset.height = mode;
    }
  }

  _observeHeight() {
    this._updateHeightMode(this.clientHeight);
    this._fitName();
    if (this._resizeObserver || typeof ResizeObserver === "undefined") {
      return;
    }
    this._resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      this._updateHeightMode(entry?.contentRect?.height ?? this.clientHeight);
      this._fitName();
    });
    this._resizeObserver.observe(this);
  }

  _fitName() {
    const nameEl = this.shadowRoot?.querySelector(".name");
    if (!nameEl) {
      return;
    }
    nameEl.style.removeProperty("--name-scale");
    if (this.dataset.height === "short") {
      return;
    }
    const maxWidth = parseFloat(getComputedStyle(nameEl).maxWidth);
    if (!Number.isFinite(maxWidth) || maxWidth <= 0) {
      return;
    }
    const words = [...nameEl.querySelectorAll(".word")];
    if (words.length === 0) {
      return;
    }
    let scale = 1;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const widestWord = Math.max(
        ...words.map((word) => word.getBoundingClientRect().width)
      );
      if (widestWord <= maxWidth + 0.01) {
        break;
      }
      scale *= (maxWidth / widestWord) * 0.995;
      nameEl.style.setProperty("--name-scale", String(scale));
    }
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
    return { label: formatStateValue(raw), unit, raw, stateObj };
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
    const nameWords = String(name).trim().split(/\s+/).filter(Boolean);
    const nameMarkup = nameWords.length
      ? nameWords.map((word) => `<span class="word">${escapeHtml(word)}</span>`).join(" ")
      : escapeHtml(name);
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
          --name-font: clamp(0.95rem, 9.5cqw, 3.15rem);
          --name-width-em: 3.8;
          display: -webkit-box;
          min-width: 0;
          max-width: calc(var(--name-font) * var(--name-width-em));
          overflow: hidden;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
          overflow-wrap: normal;
          font-family: ${FONT_STACK};
          font-size: calc(var(--name-font) * var(--name-scale, 1));
          font-weight: 500;
          line-height: 0.82;
          letter-spacing: 0.005em;
          text-transform: uppercase;
          text-wrap: balance;
        }
        .name .word {
          white-space: nowrap;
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
        .metric-primary { gap: clamp(4px, 1.6cqw, 10px); }
        .metric-secondary { gap: clamp(3px, 1.1cqw, 7px); }
        .metric-icon {
          width: 20px;
          height: 20px;
          flex: 0 0 auto;
          stroke-width: 1.6;
        }
        .metric-primary .metric-icon {
          width: clamp(13px, 5.3cqw, 33px);
          height: clamp(13px, 5.3cqw, 33px);
        }
        .metric-secondary .metric-icon {
          width: clamp(10px, 3.2cqw, 20px);
          height: clamp(10px, 3.2cqw, 20px);
        }
        .metric-value {
          font-family: ${FONT_STACK};
          font-variant-numeric: tabular-nums;
          line-height: 0.82;
          white-space: nowrap;
        }
        .metric-primary .metric-value {
          font-size: 5.2rem;
          font-weight: 200;
          letter-spacing: -0.015em;
        }
        .metric-secondary .metric-value {
          font-size: 3rem;
          font-weight: 300;
          letter-spacing: -0.01em;
          color: var(--primary-text-color, #212121);
        }
        .unit {
          margin-left: clamp(1px, 0.4cqw, 3px);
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
          font-size: clamp(0.8rem, 4.2cqw, 1.5rem);
          font-weight: 400;
          letter-spacing: 0.01em;
        }
        .metric-primary.unavailable .metric-value {
          font-size: clamp(0.95rem, 6.2cqw, 2.1rem);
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
            --name-width-em: 4;
          }
          .metrics {
            gap: 4px;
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
            --name-width-em: 4;
          }
          .unit {
            margin-left: 1px;
          }
        }
        :host([data-height="medium"]) .body {
          gap: 8px;
          min-height: 0;
          padding: 10px 16px;
        }
        :host([data-height="medium"]) .area-icon {
          left: -8px;
          width: 144px;
          height: 144px;
        }
        :host([data-height="medium"]) .icon {
          --mdc-icon-size: 144px;
        }
        :host([data-height="medium"]) .name {
          --name-font: clamp(1.05rem, 6.5cqw, 2.5rem);
          --name-width-em: 4;
        }
        :host([data-height="medium"]) .metrics {
          gap: 4px;
        }
        :host([data-height="medium"]) .metric-primary {
          gap: clamp(4px, 1.2cqw, 8px);
        }
        :host([data-height="medium"]) .metric-primary .metric-icon {
          width: clamp(12px, 3.2cqw, 24px);
          height: clamp(12px, 3.2cqw, 24px);
        }
        :host([data-height="medium"]) .metric-primary .metric-value {
          font-size: 3.5rem;
        }
        :host([data-height="medium"]) .metric-secondary {
          gap: clamp(3px, 0.9cqw, 6px);
        }
        :host([data-height="medium"]) .metric-secondary .metric-icon {
          width: clamp(10px, 2.4cqw, 16px);
          height: clamp(10px, 2.4cqw, 16px);
        }
        :host([data-height="medium"]) .metric-secondary .metric-value {
          font-size: 2rem;
        }
        :host([data-height="medium"]) .unavailable .metric-value {
          font-size: clamp(0.8rem, 4.2cqw, 1.4rem);
        }
        :host([data-height="medium"]) .metric-primary.unavailable .metric-value {
          font-size: clamp(0.95rem, 5.8cqw, 2rem);
        }
        :host([data-height="short"]) .body {
          align-items: center;
          gap: clamp(4px, 2cqw, 16px);
          min-height: 0;
          padding: 8px clamp(8px, 2.4cqw, 20px);
        }
        :host([data-height="short"]) .identity {
          justify-content: center;
        }
        :host([data-height="short"]) .area-icon {
          left: -10px;
          width: 150px;
          height: 150px;
        }
        :host([data-height="short"]) .icon {
          --mdc-icon-size: 150px;
        }
        :host([data-height="short"]) .name {
          display: block;
          max-width: 100%;
          overflow: hidden;
          -webkit-line-clamp: initial;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: clamp(0.95rem, 6cqw, 1.55rem);
          text-wrap: nowrap;
        }
        :host([data-height="short"]) .metrics {
          flex-direction: row;
          align-items: center;
          justify-content: flex-end;
          align-self: center;
          gap: clamp(6px, 1.6cqw, 14px);
        }
        :host([data-height="short"]) .metric:only-child {
          margin-top: 0;
          margin-left: auto;
        }
        :host([data-height="short"]) .metric-primary {
          gap: clamp(4px, 1.1cqw, 8px);
        }
        :host([data-height="short"]) .metric-primary .metric-icon {
          width: clamp(12px, 3.2cqw, 22px);
          height: clamp(12px, 3.2cqw, 22px);
        }
        :host([data-height="short"]) .metric-primary .metric-value {
          font-size: 2.25rem;
        }
        :host([data-height="short"]) .metric-secondary {
          gap: clamp(3px, 0.8cqw, 6px);
        }
        :host([data-height="short"]) .metric-secondary .metric-icon {
          width: clamp(9px, 2.1cqw, 14px);
          height: clamp(9px, 2.1cqw, 14px);
        }
        :host([data-height="short"]) .metric-secondary .metric-value {
          font-size: 1.4rem;
        }
        :host([data-height="short"]) .metric-divider {
          flex: 0 0 auto;
          width: 1px;
          height: clamp(16px, 4.8cqw, 24px);
          background: linear-gradient(
            180deg,
            transparent,
            color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent),
            transparent
          );
        }
        :host([data-height="short"]) .unavailable .metric-value {
          font-size: clamp(0.75rem, 3.4cqw, 1.1rem);
        }
        :host([data-height="short"]) .metric-primary.unavailable .metric-value {
          font-size: clamp(0.85rem, 4.2cqw, 1.35rem);
        }
        @container (max-width: 230px) {
          .metric-primary .metric-value {
            font-size: 2.35rem;
          }
          .metric-secondary .metric-value {
            font-size: 1.3rem;
          }
          :host([data-height="medium"]) .metric-primary .metric-value {
            font-size: 1.65rem;
          }
          :host([data-height="medium"]) .metric-secondary .metric-value {
            font-size: 1rem;
          }
          :host([data-height="short"]) .metric-primary .metric-value {
            font-size: 1.4rem;
          }
          :host([data-height="short"]) .metric-secondary .metric-value {
            font-size: 0.9rem;
          }
        }
      </style>
      <ha-card>
        <div class="area-icon" aria-hidden="true">
          ${areaIconMarkup}
        </div>
        <div class="body">
          <div class="identity">
            <span class="name">${nameMarkup}</span>
          </div>
          ${ordered.length
            ? `<div class="metrics${ordered.length === 1 ? " single" : ""}">${metrics}</div>`
            : `<div class="empty">No area temperature or humidity sensor set</div>`}
        </div>
      </ha-card>
    `;
    this._fitName();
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
