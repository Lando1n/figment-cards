// Air Purifier card: climate-style tile with air quality as the primary metric,
// filter life as a secondary metric, and a fan power slider popup.
// Barlow Condensed fonts (SIL OFL 1.1) live in ./fonts.

import barlowCondensed200 from "./fonts/barlow-condensed-200.woff2";
import barlowCondensed300 from "./fonts/barlow-condensed-300.woff2";
import barlowCondensed400 from "./fonts/barlow-condensed-400.woff2";
import barlowCondensed500 from "./fonts/barlow-condensed-500.woff2";

const FONT_STACK = '"Barlow Condensed", var(--ha-font-family-body, Roboto, sans-serif)';
const FONT_STYLE_ID = "figment-air-purifier-card-fonts";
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

const AIR_GOOD_MAX = 35;
const AIR_MODERATE_MAX = 75;
const FILTER_LOW_MAX = 20;
const FAN_PERCENTAGES = [0, 25, 50, 75, 100];
const SLIDER_PENDING_TIMEOUT = 3000;
const DEFAULT_ACCENT = { a: "#03a9f4", b: "#4fc3f7" };
const QUALITY_ACCENTS = {
  good: { a: "#4fc3f7", b: "#34d399" },
  moderate: { a: "#ff9800", b: "#ffb300" },
  poor: { a: "#f44336", b: "#ff8a4c" },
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

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function snapFanPercentage(raw) {
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    return 0;
  }
  const clamped = clamp(value, 0, 100);
  let closest = FAN_PERCENTAGES[0];
  for (const option of FAN_PERCENTAGES) {
    if (Math.abs(option - clamped) < Math.abs(closest - clamped)) {
      closest = option;
    }
  }
  return closest;
}

function formatStateValue(raw) {
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    return String(raw);
  }
  return value.toFixed(1).replace(/\.0$/, "");
}

function joinValue(label, unit) {
  if (!unit) {
    return label;
  }
  return unit === "%" ? `${label}%` : `${label} ${unit}`;
}

const PURIFIER_ICON = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <rect x="5" y="2.5" width="14" height="19" rx="3" />
    <circle cx="12" cy="9.5" r="3" />
    <path d="M12 8v3M10.5 9.5h3" />
    <path d="M8.5 16h7M8.5 18.5h4" />
  </svg>
`;

const AIR_ICON = `
  <svg class="metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="M3 8h11a3 3 0 1 0-3-3" />
    <path d="M3 12h16a3 3 0 1 1-3 3" />
    <path d="M3 16h9a2.5 2.5 0 1 1-2.5 2.5" />
  </svg>
`;

const FILTER_ICON = `
  <svg class="filter-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="M4 5h16l-6 8v5l-4 2v-7L4 5Z" />
  </svg>
`;

const SLIDERS_ICON = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false">
    <line x1="4" y1="7" x2="20" y2="7" /><line x1="4" y1="17" x2="20" y2="17" /><circle cx="9" cy="7" r="2" /><circle cx="15" cy="17" r="2" />
  </svg>
`;

const CARD_STYLES = `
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
    color: var(--primary-text-color, #212121);
    overflow: hidden;
    container-type: inline-size;
  }
  ha-card.on {
    background: linear-gradient(
      135deg,
      color-mix(in srgb, var(--accent-a) 10%, var(--ha-card-background, var(--card-background-color, #fff))),
      var(--ha-card-background, var(--card-background-color, #fff)) 48%,
      color-mix(in srgb, var(--accent-b) 10%, var(--ha-card-background, var(--card-background-color, #fff)))
    );
  }
  .watermark {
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
    color: var(--accent-a, var(--disabled-text-color, #9e9e9e));
    opacity: 0.13;
    pointer-events: none;
  }
  ha-card.off .watermark {
    color: var(--disabled-text-color, #9e9e9e);
    opacity: 0.1;
  }
  .watermark svg {
    width: 100%;
    height: 100%;
    stroke-width: 1.15;
  }
  .main {
    all: unset;
    box-sizing: border-box;
    position: relative;
    z-index: 1;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    width: 100%;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    border-radius: inherit;
    touch-action: manipulation;
  }
  .main:focus-visible {
    outline: 2px solid var(--primary-color, #03a9f4);
    outline-offset: -2px;
  }
  .body {
    position: relative;
    z-index: 1;
    flex: 1 1 auto;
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
    font-size: clamp(0.95rem, 9.5cqw, 3.15rem);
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
  .metrics.single {
    justify-content: flex-end;
  }
  .metric-primary {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: flex-end;
    gap: clamp(4px, 1.6cqw, 10px);
    min-width: 0;
    max-width: 100%;
  }
  .metric-icon {
    width: clamp(13px, 5.3cqw, 33px);
    height: clamp(13px, 5.3cqw, 33px);
    flex: 0 0 auto;
    color: var(--accent-a, var(--primary-color, #03a9f4));
    stroke-width: 1.6;
  }
  ha-card.off .metric-icon {
    color: var(--secondary-text-color, #727272);
  }
  .primary-value {
    font-family: ${FONT_STACK};
    font-variant-numeric: tabular-nums;
    font-size: clamp(1.05rem, 16.5cqw, 5.2rem);
    font-weight: 200;
    line-height: 0.82;
    letter-spacing: -0.015em;
    white-space: nowrap;
  }
  .unit {
    margin-left: clamp(1px, 0.4cqw, 3px);
    font-size: 0.42em;
    font-weight: 400;
    letter-spacing: 0.01em;
    color: var(--secondary-text-color, #727272);
  }
  .metric-primary.unavailable .primary-value {
    font-size: clamp(0.95rem, 6.2cqw, 2.1rem);
    font-weight: 400;
    letter-spacing: 0.01em;
    color: var(--secondary-text-color, #727272);
  }
  .divider {
    width: 100%;
    height: 1px;
    background: linear-gradient(
      90deg,
      transparent,
      color-mix(in srgb, var(--primary-text-color) 18%, transparent)
    );
  }
  .metric-secondary {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: flex-end;
    gap: 5px;
    min-width: 0;
    max-width: 100%;
    white-space: nowrap;
  }
  .filter-icon {
    width: clamp(10px, 3.2cqw, 18px);
    height: clamp(10px, 3.2cqw, 18px);
    flex: 0 0 auto;
    color: var(--secondary-text-color, #727272);
    stroke-width: 1.6;
  }
  .filter-label {
    font-family: ${FONT_STACK};
    font-size: clamp(0.72rem, 2.9cqw, 0.95rem);
    font-weight: 500;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--secondary-text-color, #727272);
  }
  .filter-value {
    font-family: ${FONT_STACK};
    font-variant-numeric: tabular-nums;
    font-size: clamp(1rem, 5.4cqw, 1.65rem);
    font-weight: 300;
    line-height: 0.85;
    color: var(--primary-text-color, #212121);
  }
  .metric-secondary[data-tone="warning"] .filter-icon,
  .metric-secondary[data-tone="warning"] .filter-label,
  .metric-secondary[data-tone="warning"] .filter-value {
    color: var(--warning-color, #ff9800);
  }
  .settings {
    position: absolute;
    top: 12px;
    left: 12px;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    padding: 0;
    box-sizing: border-box;
    border-radius: 9px;
    border: 1px solid color-mix(in srgb, var(--secondary-text-color) 22%, transparent);
    background: color-mix(in srgb, var(--secondary-text-color) 10%, transparent);
    color: var(--secondary-text-color, #727272);
    cursor: pointer;
    touch-action: manipulation;
  }
  ha-card.on .settings {
    border-color: color-mix(in srgb, var(--accent-a) 28%, transparent);
    background: color-mix(in srgb, var(--accent-a) 12%, transparent);
    color: var(--accent-a);
  }
  .settings:focus-visible {
    outline: 2px solid var(--primary-color, #03a9f4);
    outline-offset: 2px;
  }
  .settings svg {
    width: 17px;
    height: 17px;
    display: block;
  }
  @container (max-width: 420px) {
    .body {
      gap: 10px;
      min-height: 136px;
      padding: 12px 14px;
    }
    .watermark {
      left: -18px;
      width: 152px;
      height: 152px;
    }
    .name {
      max-width: 4em;
    }
    .metrics {
      gap: 4px;
    }
  }
  @container (max-width: 230px) {
    .body {
      gap: 6px;
      min-height: 116px;
      padding: 10px 9px;
    }
    .watermark {
      left: -26px;
      width: 120px;
      height: 120px;
    }
    .name {
      max-width: 3.4em;
      font-size: clamp(0.95rem, 8.6cqw, 3.15rem);
    }
    .primary-value {
      font-size: clamp(1.05rem, 13cqw, 5.2rem);
    }
    .metric-primary {
      gap: 3px;
    }
    .metric-icon {
      width: clamp(12px, 5cqw, 33px);
      height: clamp(12px, 5cqw, 33px);
    }
    .metric-secondary {
      gap: 3px;
    }
    .filter-label {
      font-size: 0.72rem;
      letter-spacing: 0.04em;
    }
    .filter-value {
      font-size: 0.95rem;
    }
    .filter-icon {
      width: 9px;
      height: 9px;
    }
    .unit {
      margin-left: 1px;
    }
    .settings {
      top: 9px;
      left: 9px;
      width: 28px;
      height: 28px;
    }
    .settings svg {
      width: 16px;
      height: 16px;
    }
  }
  :host([data-height="medium"]) .body {
    gap: 8px;
    min-height: 0;
    padding: 10px 16px;
  }
  :host([data-height="medium"]) .watermark {
    left: -8px;
    width: 144px;
    height: 144px;
  }
  :host([data-height="medium"]) .name {
    max-width: 4em;
    font-size: clamp(1.05rem, 6.5cqw, 2.5rem);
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
  :host([data-height="medium"]) .primary-value {
    font-size: clamp(1.65rem, 10.2cqw, 3.5rem);
  }
  :host([data-height="medium"]) .metric-primary.unavailable .primary-value {
    font-size: clamp(0.95rem, 5.8cqw, 2rem);
  }
  :host([data-height="medium"]) .metric-secondary {
    gap: clamp(3px, 0.9cqw, 6px);
  }
  :host([data-height="medium"]) .metric-secondary .filter-icon {
    width: clamp(10px, 2.4cqw, 16px);
    height: clamp(10px, 2.4cqw, 16px);
  }
  :host([data-height="medium"]) .filter-value {
    font-size: clamp(1rem, 6cqw, 2rem);
  }
  :host([data-height="short"]) .body {
    display: flex;
    align-items: center;
    gap: clamp(4px, 2cqw, 14px);
    min-height: 0;
    padding: 8px 46px 8px 12px;
  }
  :host([data-height="short"]) .identity {
    flex: 1;
    justify-content: center;
  }
  :host([data-height="short"]) .watermark {
    left: -10px;
    width: 150px;
    height: 150px;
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
    flex: 0 0 auto;
    align-items: center;
    justify-content: flex-end;
    align-self: center;
    gap: clamp(4px, 1.4cqw, 10px);
  }
  :host([data-height="short"]) .metrics.single {
    justify-content: flex-end;
  }
  :host([data-height="short"]) .metric-primary {
    gap: clamp(3px, 1cqw, 6px);
  }
  :host([data-height="short"]) .metric-primary .metric-icon {
    width: clamp(12px, 3.2cqw, 22px);
    height: clamp(12px, 3.2cqw, 22px);
  }
  :host([data-height="short"]) .primary-value {
    font-size: clamp(1.4rem, 6cqw, 2.25rem);
  }
  :host([data-height="short"]) .metric-primary.unavailable .primary-value {
    font-size: clamp(0.85rem, 4.2cqw, 1.35rem);
  }
  :host([data-height="short"]) .metric-secondary {
    gap: clamp(3px, 0.8cqw, 5px);
  }
  :host([data-height="short"]) .metric-secondary .filter-icon {
    width: clamp(9px, 2.1cqw, 14px);
    height: clamp(9px, 2.1cqw, 14px);
  }
  :host([data-height="short"]) .filter-label {
    display: none;
  }
  :host([data-height="short"]) .filter-value {
    font-size: clamp(0.9rem, 4.2cqw, 1.4rem);
  }
  :host([data-height="short"]) .divider {
    flex: 0 0 auto;
    width: 1px;
    height: clamp(16px, 4.8cqw, 24px);
    background: linear-gradient(
      180deg,
      transparent,
      color-mix(in srgb, var(--primary-text-color) 18%, transparent),
      transparent
    );
  }
  :host([data-height="short"]) .settings {
    top: 50%;
    left: auto;
    right: 10px;
    transform: translateY(-50%);
  }
  @container (max-width: 230px) {
    :host([data-height="short"]) .body {
      gap: 4px;
      padding: 6px 38px 6px 8px;
    }
    :host([data-height="short"]) .metric-secondary,
    :host([data-height="short"]) .divider {
      display: none;
    }
    :host([data-height="short"]) .name {
      font-size: clamp(0.82rem, 5.4cqw, 1.2rem);
    }
    :host([data-height="short"]) .primary-value {
      font-size: clamp(1.1rem, 5.6cqw, 1.5rem);
    }
    :host([data-height="short"]) .settings {
      right: 6px;
      top: 50%;
      left: auto;
      width: 26px;
      height: 26px;
    }
  }
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 999;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    box-sizing: border-box;
    background: rgba(0, 0, 0, 0.45);
  }
  .modal {
    width: min(320px, 100%);
    box-sizing: border-box;
    padding: 18px 20px 10px;
    border-radius: 20px;
    border: 1px solid color-mix(in srgb, var(--primary-color, #03a9f4) 20%, var(--divider-color, rgba(127, 127, 127, 0.24)));
    background: var(--ha-card-background, var(--card-background-color, #fff));
    color: var(--primary-text-color, #212121);
    box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45);
  }
  .slider-box {
    position: relative;
    height: 72px;
    margin-top: 2px;
  }
  .slider-rail {
    position: absolute;
    top: 0;
    left: 15px;
    right: 15px;
    height: 100%;
    pointer-events: none;
  }
  .slider-track {
    position: absolute;
    top: 18px;
    left: 0;
    right: 0;
    height: 12px;
    overflow: hidden;
    border-radius: 999px;
    background: color-mix(in srgb, var(--primary-text-color) 14%, transparent);
  }
  .slider-fill {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--primary-color, #03a9f4);
  }
  .slider-thumb {
    position: absolute;
    top: 24px;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 3px solid var(--primary-color, #03a9f4);
    background: #f4f9ff;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);
    transform: translate(-50%, -50%);
  }
  .fan-slider {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 1;
    width: 100%;
    height: 48px;
    margin: 0;
    padding: 0;
    -webkit-appearance: none;
    appearance: none;
    background: transparent;
    cursor: pointer;
    touch-action: manipulation;
  }
  .fan-slider::-webkit-slider-runnable-track {
    height: 12px;
    background: transparent;
  }
  .fan-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: transparent;
    border: 0;
  }
  .fan-slider::-moz-range-track {
    height: 12px;
    background: transparent;
  }
  .fan-slider::-moz-range-thumb {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: transparent;
    border: 0;
  }
  .fan-slider:focus-visible {
    outline: 2px solid var(--primary-color, #03a9f4);
    outline-offset: 2px;
    border-radius: 12px;
  }
  .marks {
    position: absolute;
    top: 42px;
    left: 0;
    right: 0;
    height: 28px;
    pointer-events: none;
  }
  .mark {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    transform: translateX(-50%);
    color: color-mix(in srgb, var(--primary-text-color) 78%, transparent);
    font-size: 0.86rem;
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  .mark::before {
    content: "";
    width: 2px;
    height: 7px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--primary-text-color) 34%, transparent);
  }
  .mark.active {
    color: var(--primary-color, #03a9f4);
  }
  .mark.active::before {
    width: 3px;
    background: var(--primary-color, #03a9f4);
  }
  .modal-footer {
    display: flex;
    justify-content: flex-end;
    margin-top: 2px;
  }
  .done {
    padding: 10px 6px;
    border: 0;
    background: transparent;
    color: var(--primary-color, #03a9f4);
    font-family: inherit;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    touch-action: manipulation;
  }
  .done:focus-visible {
    outline: 2px solid var(--primary-color, #03a9f4);
    outline-offset: 2px;
  }
`;

class AirPurifierCard extends HTMLElement {
  static getStubConfig() {
    return {
      entity: "",
      name: "",
      air_quality_entity: "",
      filter_entity: "",
    };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: "entity",
          label: "Fan entity",
          required: true,
          selector: { entity: { domain: "fan" } },
        },
        { name: "name", label: "Name (optional)", selector: { text: {} } },
        {
          name: "air_quality_entity",
          label: "Air quality sensor (optional)",
          selector: { entity: { domain: "sensor" } },
        },
        {
          name: "filter_entity",
          label: "Filter life sensor (optional)",
          selector: { entity: { domain: "sensor" } },
        },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._modalOpen = false;
    this._resizeObserver = null;
    this._dragging = false;
    this._pendingPct = null;
    this._pendingTimer = null;
    this._requestSeq = 0;
    this._onMainClick = this._onMainClick.bind(this);
    this._onSettingsClick = this._onSettingsClick.bind(this);
    this._onOverlayClick = this._onOverlayClick.bind(this);
    this._onSliderInput = this._onSliderInput.bind(this);
    this._onSliderChange = this._onSliderChange.bind(this);
    this._onSliderBlur = this._onSliderBlur.bind(this);
    this._render();
  }

  setConfig(config) {
    if (!config || typeof config !== "object") {
      throw new Error("Invalid configuration");
    }
    const entity = typeof config.entity === "string" ? config.entity.trim() : "";
    if (!entity) {
      throw new Error("entity is required");
    }
    const optionalEntity = (value, name) => {
      if (value === undefined || value === null || value === "") {
        return "";
      }
      if (typeof value !== "string") {
        throw new Error(`${name} must be an entity ID`);
      }
      return value.trim();
    };
    this._config = {
      entity,
      name: config.name == null ? "" : String(config.name),
      air_quality_entity: optionalEntity(config.air_quality_entity, "air_quality_entity"),
      filter_entity: optionalEntity(config.filter_entity, "filter_entity"),
    };
    this._modalOpen = false;
    this._resetSliderState();
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._sync();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    this._render();
    this._observeHeight();
  }

  disconnectedCallback() {
    this._resizeObserver?.disconnect();
    this._resizeObserver = null;
    this._resetSliderState();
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
    if (this._resizeObserver || typeof ResizeObserver === "undefined") {
      return;
    }
    this._resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      this._updateHeightMode(entry?.contentRect?.height ?? this.clientHeight);
    });
    this._resizeObserver.observe(this);
  }

  _stateObj(entityId) {
    if (!entityId) {
      return null;
    }
    return this._hass?.states?.[entityId] || null;
  }

  _name() {
    if (this._config?.name?.trim()) {
      return this._config.name.trim();
    }
    const stateObj = this._stateObj(this._config?.entity);
    const friendly = stateObj?.attributes?.friendly_name;
    if (typeof friendly === "string" && friendly.trim()) {
      return friendly.trim();
    }
    return this._config?.entity || "Air Purifier";
  }

  _fanOn() {
    const stateObj = this._stateObj(this._config?.entity);
    return !!stateObj && String(stateObj.state ?? "").toLowerCase() === "on";
  }

  _fanPct() {
    const stateObj = this._stateObj(this._config?.entity);
    const percentage = Number(stateObj?.attributes?.percentage);
    if (Number.isFinite(percentage)) {
      return snapFanPercentage(percentage);
    }
    return this._fanOn() ? 100 : 0;
  }

  _sensorInfo(entityId) {
    if (!entityId) {
      return null;
    }
    const stateObj = this._stateObj(entityId);
    if (!stateObj) {
      return { label: "unavailable", unit: "", raw: null, numeric: false };
    }
    const rawText = String(stateObj.state ?? "").trim();
    if (!rawText || rawText === "unknown" || rawText === "unavailable") {
      return { label: rawText || "unknown", unit: "", raw: null, numeric: false };
    }
    const unit = String(stateObj.attributes?.unit_of_measurement ?? "").trim();
    const value = Number(rawText);
    if (!Number.isFinite(value)) {
      return { label: rawText, unit, raw: null, numeric: false };
    }
    return { label: formatStateValue(value), unit, raw: value, numeric: true };
  }

  _airTone(info) {
    if (!info || !info.numeric) {
      return "default";
    }
    if (info.raw <= AIR_GOOD_MAX) {
      return "good";
    }
    if (info.raw <= AIR_MODERATE_MAX) {
      return "moderate";
    }
    return "poor";
  }

  _filterTone(info) {
    return info && info.numeric && info.raw <= FILTER_LOW_MAX ? "warning" : "normal";
  }

  _view() {
    const config = this._config || {};
    const name = config.entity ? this._name() : "";
    const on = this._fanOn();
    const pct = this._fanPct();
    const air = config.air_quality_entity ? this._sensorInfo(config.air_quality_entity) : null;
    const filter = config.filter_entity ? this._sensorInfo(config.filter_entity) : null;
    const airTone = this._airTone(air);
    const filterTone = this._filterTone(filter);
    const accent = on ? QUALITY_ACCENTS[airTone] || DEFAULT_ACCENT : DEFAULT_ACCENT;
    const airText = air ? joinValue(air.label, air.unit) : "";
    const filterText = filter ? joinValue(filter.label, filter.unit) : "";
    const ariaParts = [`Toggle ${name}`];
    if (air) {
      ariaParts.push(`Air quality ${airText}`);
    }
    if (filter) {
      ariaParts.push(`Filter ${filterText}`);
    }
    return {
      name,
      on,
      pct,
      air,
      filter,
      airTone,
      filterTone,
      accentA: accent.a,
      accentB: accent.b,
      filterText,
      ariaLabel: ariaParts.join(", "),
    };
  }

  _valueMarkup(info) {
    const label = escapeHtml(info.label);
    const unit = info.unit ? `<span class="unit">${escapeHtml(info.unit)}</span>` : "";
    return `${label}${unit}`;
  }

  _cardMarkup(view) {
    const metricCount = (view.air ? 1 : 0) + (view.filter ? 1 : 0);
    const metrics = [];
    if (view.air) {
      metrics.push(`
        <div class="metric-primary${view.air.numeric ? "" : " unavailable"}">
          ${AIR_ICON}
          <span class="primary-value">${this._valueMarkup(view.air)}</span>
        </div>
      `);
    }
    if (view.air && view.filter) {
      metrics.push(`<div class="divider" aria-hidden="true"></div>`);
    }
    if (view.filter) {
      metrics.push(`
        <div class="metric-secondary" data-tone="${escapeHtml(view.filterTone)}">
          ${FILTER_ICON}
          <span class="filter-label">Filter</span>
          <span class="filter-value">${escapeHtml(view.filterText)}</span>
        </div>
      `);
    }
    const metricsMarkup = metrics.length
      ? `<div class="metrics${metricCount === 1 ? " single" : ""}">${metrics.join("")}</div>`
      : "";
    return `
      <ha-card class="${view.on ? "on" : "off"}">
        <div class="watermark" aria-hidden="true">${PURIFIER_ICON}</div>
        <button class="main" type="button" aria-label="${escapeHtml(view.ariaLabel)}">
          <div class="body">
            <div class="identity"><span class="name">${escapeHtml(view.name)}</span></div>
            ${metricsMarkup}
          </div>
        </button>
        <button class="settings" type="button" aria-label="Open fan controls" title="Fan power">
          ${SLIDERS_ICON}
        </button>
      </ha-card>
    `;
  }

  _modalMarkup(view) {
    if (!this._modalOpen) {
      return "";
    }
    const pct = view.pct;
    const marks = FAN_PERCENTAGES.map((value) => {
      const label = value === 100 ? "100%" : String(value);
      const active = value === pct ? " active" : "";
      return `<span class="mark${active}" data-value="${value}" style="left: ${value}%">${label}</span>`;
    }).join("");
    return `
      <div class="overlay" data-overlay="true">
        <div class="modal" role="dialog" aria-modal="true" aria-label="Fan power">
          <div class="slider-box">
            <div class="slider-rail" aria-hidden="true">
              <div class="slider-track"><span class="slider-fill" style="width: ${pct}%"></span></div>
              <div class="slider-thumb" style="left: ${pct}%"></div>
              <div class="marks">${marks}</div>
            </div>
            <input class="fan-slider" type="range" min="0" max="100" step="25" value="${pct}" aria-label="Fan power" aria-valuetext="${pct}%" />
          </div>
          <div class="modal-footer">
            <button class="done" type="button" data-close="true">Done</button>
          </div>
        </div>
      </div>
    `;
  }

  _sync() {
    const root = this.shadowRoot;
    if (!root || !this._config) {
      return;
    }
    const card = root.querySelector("ha-card");
    if (!card) {
      this._render();
      return;
    }
    const view = this._view();
    card.classList.toggle("on", view.on);
    card.classList.toggle("off", !view.on);
    card.style.setProperty("--accent-a", view.accentA);
    card.style.setProperty("--accent-b", view.accentB);
    const nameEl = root.querySelector(".name");
    if (nameEl) {
      nameEl.textContent = view.name;
    }
    const main = root.querySelector(".main");
    if (main) {
      main.setAttribute("aria-label", view.ariaLabel);
    }
    const primary = root.querySelector(".metric-primary");
    if (primary && view.air) {
      primary.classList.toggle("unavailable", !view.air.numeric);
      const valueEl = primary.querySelector(".primary-value");
      if (valueEl) {
        valueEl.innerHTML = this._valueMarkup(view.air);
      }
    }
    const secondary = root.querySelector(".metric-secondary");
    if (secondary && view.filter) {
      secondary.dataset.tone = view.filterTone;
      const valueEl = secondary.querySelector(".filter-value");
      if (valueEl) {
        valueEl.textContent = view.filterText;
      }
    }
    const slider = root.querySelector(".fan-slider");
    if (slider && !this._dragging) {
      if (this._pendingPct !== null) {
        if (view.pct === this._pendingPct) {
          this._clearPending();
          this._applySliderValue(slider, view.pct);
        }
      } else {
        this._applySliderValue(slider, view.pct);
      }
    }
  }

  _resetSliderState() {
    this._dragging = false;
    this._clearPending();
  }

  _clearPending() {
    this._pendingPct = null;
    this._requestSeq += 1;
    if (this._pendingTimer !== null) {
      clearTimeout(this._pendingTimer);
      this._pendingTimer = null;
    }
  }

  _applySliderValue(slider, pct) {
    const value = snapFanPercentage(pct);
    if (slider.value !== String(value)) {
      slider.value = String(value);
    }
    slider.setAttribute("aria-valuetext", `${value}%`);
    this._updateSlider(value);
  }

  _syncSliderToCurrent() {
    const root = this.shadowRoot;
    const slider = root?.querySelector(".fan-slider");
    if (slider) {
      this._applySliderValue(slider, this._view().pct);
    }
  }

  _updateSlider(pct) {
    const root = this.shadowRoot;
    if (!root) {
      return;
    }
    const value = snapFanPercentage(pct);
    const fill = root.querySelector(".slider-fill");
    if (fill) {
      fill.style.width = `${value}%`;
    }
    const thumb = root.querySelector(".slider-thumb");
    if (thumb) {
      thumb.style.left = `${value}%`;
    }
    root.querySelectorAll(".mark").forEach((mark) => {
      mark.classList.toggle("active", Number(mark.dataset.value) === value);
    });
    const slider = root.querySelector(".fan-slider");
    if (slider) {
      slider.setAttribute("aria-valuetext", `${value}%`);
    }
  }

  _render() {
    if (!this.shadowRoot) {
      return;
    }
    if (!this._config) {
      this.shadowRoot.innerHTML = "";
      return;
    }
    const view = this._view();
    this.shadowRoot.innerHTML = `
      <style>${CARD_STYLES}</style>
      ${this._cardMarkup(view)}
      ${this._modalMarkup(view)}
    `;
    const main = this.shadowRoot.querySelector(".main");
    if (main) {
      main.addEventListener("click", this._onMainClick);
    }
    const settings = this.shadowRoot.querySelector(".settings");
    if (settings) {
      settings.addEventListener("click", this._onSettingsClick);
    }
    const overlay = this.shadowRoot.querySelector(".overlay");
    if (overlay) {
      overlay.addEventListener("click", this._onOverlayClick);
    }
    const slider = this.shadowRoot.querySelector(".fan-slider");
    if (slider) {
      slider.addEventListener("input", this._onSliderInput);
      slider.addEventListener("change", this._onSliderChange);
      slider.addEventListener("blur", this._onSliderBlur);
    }
    this._sync();
  }

  async _toggle() {
    const entity = this._config?.entity;
    if (!entity || !this._hass) {
      return;
    }
    await this._hass.callService("fan", "toggle", { entity_id: entity });
  }

  async _setPercentage(pct) {
    const entity = this._config?.entity;
    if (!entity || !this._hass) {
      return;
    }
    await this._hass.callService("fan", "set_percentage", {
      entity_id: entity,
      percentage: snapFanPercentage(pct),
    });
  }

  _onMainClick(event) {
    event.preventDefault();
    event.stopPropagation();
    this._toggle().catch((err) => console.error("Air purifier toggle failed", err));
  }

  _onSettingsClick(event) {
    event.preventDefault();
    event.stopPropagation();
    this._resetSliderState();
    this._modalOpen = true;
    this._render();
  }

  _onOverlayClick(event) {
    if (
      event.target?.dataset?.overlay === "true" ||
      event.target?.closest?.('[data-close="true"]')
    ) {
      this._modalOpen = false;
      this._resetSliderState();
      this._render();
    }
  }

  _onSliderInput(event) {
    const slider = event.currentTarget;
    this._clearPending();
    this._dragging = true;
    const value = snapFanPercentage(slider.value);
    if (slider.value !== String(value)) {
      slider.value = String(value);
    }
    this._updateSlider(value);
  }

  _onSliderChange(event) {
    const slider = event.currentTarget;
    const value = snapFanPercentage(slider.value);
    if (slider.value !== String(value)) {
      slider.value = String(value);
    }
    this._dragging = false;
    this._updateSlider(value);
    const viewPct = this._view().pct;
    this._clearPending();
    if (viewPct === value) {
      this._setPercentage(value).catch((err) =>
        console.error("Air purifier fan speed failed", err)
      );
      return;
    }
    this._pendingPct = value;
    const seq = ++this._requestSeq;
    this._pendingTimer = setTimeout(() => {
      if (this._requestSeq !== seq || this._pendingPct !== value) {
        return;
      }
      this._clearPending();
      this._syncSliderToCurrent();
    }, SLIDER_PENDING_TIMEOUT);
    this._setPercentage(value).catch((err) => {
      if (this._requestSeq === seq && this._pendingPct === value) {
        this._clearPending();
        this._syncSliderToCurrent();
      }
      console.error("Air purifier fan speed failed", err);
    });
  }

  _onSliderBlur() {
    if (!this._dragging) {
      return;
    }
    this._dragging = false;
    this._clearPending();
    this._syncSliderToCurrent();
  }
}

customElements.define("air-purifier-card", AirPurifierCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "air-purifier-card",
  name: "Air Purifier",
  description: "Control an air purifier fan and show air quality and filter life.",
  preview: true,
});
