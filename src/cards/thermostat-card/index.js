// Thermostat card: controls a Home Assistant climate entity with a large
// current temperature, range track, mode buttons, optional fan control, and
// an optional auxiliary heat status pill.
// Barlow Condensed fonts (SIL OFL 1.1) live in ./fonts.

import barlowCondensed200 from "./fonts/barlow-condensed-200.woff2";
import barlowCondensed300 from "./fonts/barlow-condensed-300.woff2";
import barlowCondensed400 from "./fonts/barlow-condensed-400.woff2";
import barlowCondensed500 from "./fonts/barlow-condensed-500.woff2";

const FONT_STACK = '"Barlow Condensed", var(--ha-font-family-body, Roboto, sans-serif)';
const FONT_STYLE_ID = "figment-thermostat-card-fonts";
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

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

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

function formatNumber(raw) {
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    return "";
  }
  return value.toFixed(1).replace(/\.0$/, "");
}

function finiteNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function humanize(value) {
  return String(value ?? "")
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function temperatureUnit(attributes, hass) {
  const attrUnit = String(attributes?.temperature_unit ?? "").trim();
  if (attrUnit) {
    return attrUnit;
  }
  const configUnit = hass?.config?.unit_system?.temperature;
  if (typeof configUnit === "string" && configUnit.trim()) {
    return configUnit.trim();
  }
  return "°F";
}

function minMaxTemperatures(attributes, unit) {
  let min = finiteNumber(attributes?.min_temp);
  let max = finiteNumber(attributes?.max_temp);
  const celsius = unit.toUpperCase().includes("C");
  if (min === null) {
    min = celsius ? 7 : 45;
  }
  if (max === null) {
    max = celsius ? 35 : 95;
  }
  if (max <= min) {
    max = min + 1;
  }
  return { min, max };
}

function temperatureStep(attributes, unit) {
  const rawStep = finiteNumber(attributes?.target_temp_step);
  if (rawStep !== null && rawStep > 0) {
    return rawStep;
  }
  return unit.toUpperCase().includes("C") ? 0.5 : 1;
}

function snapToStep(value, step, min, max) {
  const bounded = clamp(value, min, max);
  const decimals = (String(step).split(".")[1] || "").length;
  const snapped = min + Math.round((bounded - min) / step) * step;
  const final = clamp(snapped, min, max);
  return Number(final.toFixed(Math.min(decimals + 2, 4)));
}

const ICONS = {
  thermostat: `
    <path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a3.5 3.5 0 1 0 4 0Z"/>
    <path d="M10 8H8.5M10 11H8.5"/>
    <circle cx="12" cy="16.5" r="1" fill="currentColor" stroke="none"/>
  `,
  flame: `
    <path d="M12 3.4c.6 2.5-.5 4.2-1.9 5.8-1.3 1.5-2.6 3-2.6 5.4a4.5 4.5 0 0 0 9 0c0-2.8-1.7-5-3.1-6.8-.6.8-1.2 1.4-1.9 1.8.6-1.8.7-3.9.5-6.2Z"/>
  `,
  snow: `
    <path d="M12 2.8v18.4M4.1 7.4l15.8 9.2M19.9 7.4 4.1 16.6"/>
    <path d="m9.9 4.8 2.1 1.9 2.1-1.9M9.9 19.2l2.1-1.9 2.1 1.9"/>
    <path d="m5.7 10.7.8-2.7-2.7-.8M18.3 13.3l-.8 2.7 2.7.8M18.3 10.7l-.8-2.7 2.7-.8M5.7 13.3l.8 2.7-2.7.8"/>
  `,
  cycle: `
    <path d="M20 11a8 8 0 0 0-14.3-4.6L4 8.2M4 4.5v3.7h3.7"/>
    <path d="M4 13a8 8 0 0 0 14.3 4.6L20 15.8M20 19.5v-3.7h-3.7"/>
  `,
  power: `
    <path d="M12 3v9"/>
    <path d="M7.2 6.6a7.5 7.5 0 1 0 9.6 0"/>
  `,
  fan: `
    <circle cx="12" cy="12" r="1.7"/>
    <path d="M12 10.3c0-2.7.7-4.8 2.3-4.8 1.4 0 2 1.4 1.2 2.8-.7 1.3-2 2.3-3.5 3M13.7 12c2.7 0 4.8.7 4.8 2.3 0 1.4-1.4 2-2.8 1.2-1.3-.7-2.3-2-3-3.5M12 13.7c0 2.7-.7 4.8-2.3 4.8-1.4 0-2-1.4-1.2-2.8.7-1.3 2-2.3 3.5-3M10.3 12c-2.7 0-4.8-.7-4.8-2.3 0-1.4 1.4-2 2.8-1.2 1.3.7 2.3 2 3 3.5"/>
  `,
  bolt: `
    <path d="M13 2.8 5.4 13h5.7L10.2 21.2 18.6 10h-6l.4-7.2Z"/>
  `,
  droplet: `
    <path d="M12 3.5C12 3.5 6.5 10 6.5 14.2a5.5 5.5 0 1 0 11 0C17.5 10 12 3.5 12 3.5Z"/>
    <path d="M9.2 14.6a2.9 2.9 0 0 0 2.8 2.4"/>
  `,
};

function icon(name, className = "icon") {
  const body = ICONS[name] || ICONS.thermostat;
  return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

const MODE_DEFS = {
  off: { label: "Off", icon: "power", css: "off", watermark: "power" },
  heat: { label: "Heat", icon: "flame", css: "heat", watermark: "flame" },
  cool: { label: "Cool", icon: "snow", css: "cool", watermark: "snow" },
  heat_cool: { label: "Heat/Cool", icon: "cycle", css: "heat-cool", watermark: "thermostat" },
  auto: { label: "Auto", icon: "cycle", css: "auto", watermark: "cycle" },
  dry: { label: "Dry", icon: "droplet", css: "dry", watermark: "droplet" },
  fan_only: { label: "Fan", icon: "fan", css: "fan-only", watermark: "fan" },
};
const MODE_ORDER = ["off", "heat", "cool", "heat_cool", "auto", "dry", "fan_only"];

function modeDefinition(mode) {
  return (
    MODE_DEFS[mode] || {
      label: humanize(mode),
      icon: "thermostat",
      css: "auto",
      watermark: "thermostat",
    }
  );
}

const HVAC_ACTIONS = {
  off: { label: "Off", tone: "off" },
  idle: { label: "Idle", tone: "idle" },
  heating: { label: "Heating", tone: "heating" },
  cooling: { label: "Cooling", tone: "cooling" },
  drying: { label: "Drying", tone: "cooling" },
  fan: { label: "Fan", tone: "idle" },
  preheating: { label: "Preheating", tone: "heating" },
  defrosting: { label: "Defrosting", tone: "cooling" },
};

const CARD_STYLES = `
  :host {
    display: block;
    height: 100%;
  }
  *, *::before, *::after {
    box-sizing: border-box;
  }
  ha-card {
    --warm: var(--figment-thermostat-warm-color, #ff8a4c);
    --cool: var(--figment-thermostat-cool-color, #4fc3f7);
    --aux: var(--warning-color, #ffb84d);
    --divider: var(--divider-color, rgba(127, 127, 127, 0.24));
    --accent: var(--warm);
    --status-color: var(--secondary-text-color, #727272);
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 12px 14px;
    border-radius: var(--ha-card-border-radius, 16px);
    background: var(--ha-card-background, var(--card-background-color, #fff));
    color: var(--primary-text-color, #212121);
    overflow: hidden;
    container-type: inline-size;
    font-family: var(--ha-font-family-body, Roboto, "Noto Sans", sans-serif);
  }
  ha-card[data-mode="heat-cool"] {
    --accent: var(--warm);
    background:
      radial-gradient(110% 100% at 0% 0%, color-mix(in srgb, var(--warm) 13%, transparent), transparent 62%),
      radial-gradient(100% 100% at 100% 100%, color-mix(in srgb, var(--cool) 11%, transparent), transparent 58%),
      linear-gradient(135deg, color-mix(in srgb, var(--warm) 9%, var(--ha-card-background, var(--card-background-color, #fff))), var(--ha-card-background, var(--card-background-color, #fff)) 55%, color-mix(in srgb, var(--cool) 9%, var(--ha-card-background, var(--card-background-color, #fff))));
  }
  ha-card[data-mode="heat"] {
    --accent: var(--warm);
    background:
      radial-gradient(110% 110% at 0% 0%, color-mix(in srgb, var(--warm) 12%, transparent), transparent 60%),
      linear-gradient(135deg, color-mix(in srgb, var(--warm) 8%, var(--ha-card-background, var(--card-background-color, #fff))), var(--ha-card-background, var(--card-background-color, #fff)) 58%);
  }
  ha-card[data-mode="cool"] {
    --accent: var(--cool);
    background:
      radial-gradient(110% 110% at 0% 0%, color-mix(in srgb, var(--cool) 12%, transparent), transparent 60%),
      linear-gradient(135deg, color-mix(in srgb, var(--cool) 8%, var(--ha-card-background, var(--card-background-color, #fff))), var(--ha-card-background, var(--card-background-color, #fff)) 58%);
  }
  ha-card[data-mode="off"] {
    --accent: var(--disabled-text-color, #9e9e9e);
    background: var(--ha-card-background, var(--card-background-color, #fff));
  }
  ha-card[data-mode="auto"] {
    --accent: var(--primary-color, #03a9f4);
  }
  ha-card[data-mode="dry"] {
    --accent: var(--cool);
  }
  ha-card[data-mode="fan-only"] {
    --accent: var(--secondary-text-color, #727272);
  }
  ha-card[data-status="heating"] {
    --status-color: var(--warm);
  }
  ha-card[data-status="cooling"] {
    --status-color: var(--cool);
  }
  ha-card[data-status="idle"] {
    --status-color: var(--secondary-text-color, #727272);
  }
  ha-card[data-status="off"] {
    --status-color: var(--disabled-text-color, #9e9e9e);
  }
  .watermark {
    position: absolute;
    left: -24px;
    top: 50%;
    z-index: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: clamp(176px, 26cqw, 224px);
    height: clamp(176px, 26cqw, 224px);
    transform: translateY(-50%);
    color: var(--accent);
    opacity: 0.075;
    pointer-events: none;
  }
  .watermark svg {
    width: 100%;
    height: 100%;
    stroke-width: 1.05;
  }
  .icon {
    display: block;
    width: 18px;
    height: 18px;
    flex: 0 0 auto;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .header {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 9px;
    height: 32px;
    flex: 0 0 auto;
    min-width: 0;
  }
  .badge {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    flex: 0 0 auto;
    border-radius: 10px;
    background: color-mix(in srgb, var(--accent) 16%, transparent);
    color: var(--accent);
  }
  .badge .icon {
    width: 19px;
    height: 19px;
  }
  .title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: ${FONT_STACK};
    font-size: clamp(1rem, 4.8cqw, 1.25rem);
    font-weight: 500;
    line-height: 1;
    letter-spacing: 0.035em;
    text-transform: uppercase;
  }
  .pills {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-left: auto;
    flex: 0 0 auto;
    min-width: 0;
  }
  .pill {
    --pill-color: var(--status-color);
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 8px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--pill-color) 14%, transparent);
    color: var(--pill-color);
    font-size: 0.72rem;
    font-weight: 700;
    line-height: 1;
    letter-spacing: 0.045em;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .pill.aux {
    --pill-color: var(--aux);
    padding-left: 6px;
    background: color-mix(in srgb, var(--aux) 17%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--aux) 20%, transparent);
  }
  .pill .dot {
    width: 7px;
    height: 7px;
    flex: 0 0 auto;
    border-radius: 50%;
    background: currentColor;
  }
  .pill .icon {
    width: 12px;
    height: 12px;
    stroke-width: 2;
  }
  .stage {
    position: relative;
    z-index: 1;
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: center;
    gap: 38px;
    min-height: 0;
    margin-top: 10px;
    padding: 0 2px;
    overflow: hidden;
  }
  ha-card[data-mode="off"] .stage {
    gap: 10px;
  }
  .hero {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0;
    flex: 0 0 auto;
    text-align: center;
  }
  .hero-temp {
    font-family: ${FONT_STACK};
    font-size: clamp(3rem, 18cqw, 4.75rem);
    font-weight: 200;
    line-height: 0.78;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .hero-temp .unit {
    margin-left: 4px;
    font-size: 0.36em;
    font-weight: 300;
    letter-spacing: 0.01em;
    color: var(--secondary-text-color, #727272);
  }
  .hero-temp.unavailable {
    font-size: clamp(1.5rem, 9cqw, 2.4rem);
    color: var(--secondary-text-color, #727272);
  }
  .range-wrap {
    position: relative;
    z-index: 1;
    flex: 0 0 auto;
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 0 clamp(12px, 2.4cqw, 24px);
  }
  .slider-track {
    position: relative;
    height: 8px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--primary-text-color, #212121) 11%, transparent);
  }
  .slider-band {
    position: absolute;
    top: 0;
    bottom: 0;
    border-radius: 999px;
    background: linear-gradient(
      90deg,
      color-mix(in srgb, var(--warm) 48%, transparent),
      color-mix(in srgb, var(--cool) 48%, transparent)
    );
  }
  .slider-handle {
    --target-color: var(--warm);
    position: absolute;
    top: 50%;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    background: var(--target-color);
    box-shadow:
      0 0 0 3px color-mix(in srgb, var(--target-color) 18%, transparent),
      0 1px 4px rgba(0, 0, 0, 0.4);
    cursor: grab;
    touch-action: none;
    user-select: none;
    z-index: 2;
  }
  .slider-handle.cool-target {
    --target-color: var(--cool);
  }
  .slider-handle:focus-visible {
    outline: 2px solid var(--primary-color, #03a9f4);
    outline-offset: 4px;
  }
  .slider-handle.dragging {
    cursor: grabbing;
  }
  .slider-handle.dragging,
  .slider-handle.adjusting {
    z-index: 3;
    box-shadow:
      0 0 0 4px color-mix(in srgb, var(--target-color) 22%, transparent),
      0 3px 9px rgba(0, 0, 0, 0.55);
  }
  .slider-handle::after {
    content: "";
    position: absolute;
    inset: 7px;
    border-radius: 50%;
    background: var(--ha-card-background, var(--card-background-color, #fff));
    opacity: 0.88;
  }
  .target-popup {
    --target-color: var(--warm);
    --popup-bg: color-mix(
      in srgb,
      var(--target-color) 22%,
      var(--ha-card-background, var(--card-background-color, #fff))
    );
    --popup-border: color-mix(in srgb, var(--target-color) 55%, transparent);
    position: absolute;
    z-index: 5;
    bottom: calc(100% + 14px);
    transform: translateX(-50%);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    padding: 3px 9px 2px;
    border-radius: 10px;
    border: 1px solid var(--popup-border);
    background: var(--popup-bg);
    color: var(--target-color);
    box-shadow:
      0 6px 16px rgba(0, 0, 0, 0.38),
      inset 0 1px 0 color-mix(in srgb, white 8%, transparent);
    font-family: ${FONT_STACK};
    line-height: 0.85;
    white-space: nowrap;
    pointer-events: none;
    opacity: 0;
    visibility: hidden;
  }
  .target-popup.cool-target {
    --target-color: var(--cool);
  }
  .target-popup.visible {
    opacity: 1;
    visibility: visible;
  }
  .target-popup .value {
    font-size: 1.6rem;
    font-weight: 400;
    letter-spacing: -0.01em;
    font-variant-numeric: tabular-nums;
  }
  .target-popup .unit {
    margin-left: 2px;
    font-size: 0.42em;
    font-weight: 400;
    letter-spacing: 0;
    color: var(--secondary-text-color, #727272);
  }
  .target-popup::after {
    content: "";
    position: absolute;
    left: 50%;
    bottom: -5px;
    width: 9px;
    height: 9px;
    transform: translateX(-50%) rotate(45deg);
    border-radius: 0 0 2px 0;
    background: var(--popup-bg);
    border-right: 1px solid var(--popup-border);
    border-bottom: 1px solid var(--popup-border);
  }
  .current-dot {
    position: absolute;
    top: 50%;
    width: 11px;
    height: 11px;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    background: var(--primary-text-color, #212121);
    box-shadow:
      0 0 0 4px var(--ha-card-background, var(--card-background-color, #fff)),
      0 0 0 6px color-mix(in srgb, var(--primary-text-color, #212121) 22%, transparent);
    z-index: 1;
  }
  .dot-stats {
    position: relative;
    height: clamp(26px, 4cqw, 32px);
    margin-top: 14px;
  }
  .dot-stat {
    --stat-color: var(--warm);
    position: absolute;
    top: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    transform: translateX(-50%);
    white-space: nowrap;
  }
  .dot-stat.cool-target {
    --stat-color: var(--cool);
  }
  .dot-stat.edge-low {
    transform: translateX(-14px);
  }
  .dot-stat.edge-high {
    transform: translateX(calc(-100% + 14px));
  }
  .dot-stat.popup-open {
    opacity: 0;
  }
  .stat-value {
    font-family: ${FONT_STACK};
    font-size: clamp(1.9rem, 4cqw, 2.2rem);
    font-weight: 300;
    line-height: 0.82;
    letter-spacing: -0.01em;
    font-variant-numeric: tabular-nums;
    color: var(--stat-color);
    white-space: nowrap;
  }
  .stat-value .unit {
    margin-left: 1px;
    font-size: 0.42em;
    font-weight: 400;
    color: var(--secondary-text-color, #727272);
  }
  .slider-scale {
    display: flex;
    justify-content: space-between;
    margin-top: 7px;
    color: var(--secondary-text-color, #727272);
    font-family: ${FONT_STACK};
    font-size: clamp(0.84rem, 1.7cqw, 0.95rem);
    font-weight: 400;
    line-height: 1;
    letter-spacing: 0.04em;
  }
  .off-note {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    flex: 0 0 auto;
    color: var(--disabled-text-color, #9e9e9e);
    font-size: 0.72rem;
    font-weight: 700;
    line-height: 1;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .off-note .icon {
    width: 13px;
    height: 13px;
    stroke-width: 2;
  }
  .controls {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
    flex: 0 0 auto;
    min-width: 0;
  }
  .modes {
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    gap: 2px;
    min-width: 0;
    padding: 4px;
    height: clamp(44px, 6.4cqw, 54px);
    border-radius: 12px;
    border: 1px solid color-mix(in srgb, var(--divider) 75%, transparent);
    background: color-mix(in srgb, var(--primary-text-color, #212121) 3.5%, transparent);
  }
  .mode {
    flex: 1 1 auto;
    min-width: 0;
    height: clamp(34px, 5.2cqw, 44px);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: clamp(4px, 1cqw, 8px);
    padding: 0 clamp(6px, 1.4cqw, 12px);
    border: 0;
    border-radius: 9px;
    background: transparent;
    color: var(--secondary-text-color, #727272);
    font: inherit;
    cursor: pointer;
    white-space: nowrap;
  }
  .mode .icon {
    width: clamp(14px, 2.3cqw, 20px);
    height: clamp(14px, 2.3cqw, 20px);
    flex: 0 0 auto;
    stroke-width: 1.9;
  }
  .mode span {
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: ${FONT_STACK};
    font-size: clamp(0.84rem, 2.1cqw, 1.05rem);
    font-weight: 500;
    line-height: 1;
    letter-spacing: 0.045em;
    text-transform: uppercase;
  }
  .mode-heat { --mode-color: var(--warm); }
  .mode-cool { --mode-color: var(--cool); }
  .mode-heat-cool {
    --mode-color: color-mix(in srgb, var(--warm) 50%, var(--cool));
  }
  .mode-off { --mode-color: var(--secondary-text-color, #727272); }
  .mode-auto { --mode-color: var(--primary-color, #03a9f4); }
  .mode-dry { --mode-color: var(--cool); }
  .mode-fan-only { --mode-color: var(--secondary-text-color, #727272); }
  .mode.active {
    color: var(--primary-text-color, #212121);
    background: color-mix(in srgb, var(--mode-color) 18%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--mode-color) 24%, transparent);
  }
  .mode.active .icon {
    color: var(--mode-color);
  }
  .mode-heat-cool.active {
    background: linear-gradient(
      90deg,
      color-mix(in srgb, var(--warm) 17%, transparent),
      color-mix(in srgb, var(--cool) 17%, transparent)
    );
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary-text-color, #212121) 10%, transparent);
  }
  .mode-heat-cool.active .icon {
    color: var(--primary-text-color, #212121);
  }
  .mode-off.active {
    background: color-mix(in srgb, var(--primary-text-color, #212121) 8%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary-text-color, #212121) 11%, transparent);
  }
  .fan-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: clamp(5px, 1cqw, 8px);
    flex: 0 0 auto;
    height: clamp(44px, 6.4cqw, 54px);
    padding: 0 clamp(11px, 2.2cqw, 18px);
    border-radius: 12px;
    border: 1px solid color-mix(in srgb, var(--divider) 75%, transparent);
    background: color-mix(in srgb, var(--primary-text-color, #212121) 3.5%, transparent);
    color: var(--secondary-text-color, #727272);
    font: inherit;
    cursor: pointer;
  }
  .fan-btn .icon {
    width: clamp(16px, 2.6cqw, 22px);
    height: clamp(16px, 2.6cqw, 22px);
    stroke-width: 1.7;
  }
  .fan-btn span {
    font-family: ${FONT_STACK};
    font-size: clamp(0.84rem, 2.1cqw, 1.05rem);
    font-weight: 500;
    line-height: 1;
    letter-spacing: 0.045em;
    text-transform: uppercase;
  }
  .fan-btn.fan-on {
    color: var(--primary-color, #03a9f4);
    border-color: color-mix(in srgb, var(--primary-color, #03a9f4) 26%, var(--divider));
    background: color-mix(in srgb, var(--primary-color, #03a9f4) 12%, transparent);
  }
  .mode:focus-visible,
  .fan-btn:focus-visible {
    outline: 2px solid var(--primary-color, #03a9f4);
    outline-offset: 2px;
  }
  .mode:disabled,
  .fan-btn:disabled {
    cursor: default;
    opacity: 0.5;
  }
  @container (max-width: 380px) {
    .mode {
      padding: 0 4px;
    }
    .mode .icon {
      display: none;
    }
  }


`;

class ThermostatCard extends HTMLElement {
  static getStubConfig() {
    return {
      entity: "",
      name: "",
      aux_heat_entity: "",
    };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: "entity",
          label: "Climate entity",
          required: true,
          selector: { entity: { domain: "climate" } },
        },
        { name: "name", label: "Name (optional)", selector: { text: {} } },
        {
          name: "aux_heat_entity",
          label: "Auxiliary heat entity (optional)",
          selector: { entity: { domain: ["switch", "binary_sensor"] } },
        },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._view = null;
    this._live = null;
    this._drag = null;
    this._popupTimer = null;
    this._activePopup = null;
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerEnd = this._handlePointerEnd.bind(this);
    this._onPointerCancel = this._handlePointerEnd.bind(this);
    this.shadowRoot.addEventListener("click", (event) => this._handleClick(event));
    this.shadowRoot.addEventListener("keydown", (event) => this._handleKeyDown(event));
    this.shadowRoot.addEventListener("pointerdown", (event) => this._handlePointerDown(event));
    this.shadowRoot.addEventListener("focusout", (event) => this._handleFocusOut(event));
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
    this._clearDrag();
    this._hideActivePopup();
    this._config = {
      entity,
      name: config.name == null ? "" : String(config.name),
      aux_heat_entity: optionalEntity(config.aux_heat_entity, "aux_heat_entity"),
    };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._drag) {
      this._render();
    }
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    this._render();
  }

  disconnectedCallback() {
    this._clearDrag();
    this._hideActivePopup();
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return {
      columns: "full",
      rows: 6,
      min_rows: 6,
      max_rows: 6,
    };
  }

  _stateObj(entityId = this._config?.entity) {
    if (!entityId) {
      return null;
    }
    return this._hass?.states?.[entityId] || null;
  }

  _name() {
    if (this._config?.name?.trim()) {
      return this._config.name.trim();
    }
    const stateObj = this._stateObj();
    const friendly = stateObj?.attributes?.friendly_name;
    if (typeof friendly === "string" && friendly.trim()) {
      return friendly.trim();
    }
    return this._config?.entity || "Thermostat";
  }

  _auxOn() {
    const entityId = this._config?.aux_heat_entity;
    if (!entityId) {
      return false;
    }
    const stateObj = this._stateObj(entityId);
    return !!stateObj && String(stateObj.state ?? "").trim().toLowerCase() === "on";
  }

  _target(key, label, tone, value, min, max) {
    const labelText = formatNumber(value);
    return {
      key,
      label,
      tone,
      value,
      labelText,
      pct: clamp(((value - min) / (max - min)) * 100, 0, 100),
    };
  }

  _buildView() {
    const config = this._config || {};
    const stateObj = this._stateObj();
    const attributes = stateObj?.attributes || {};
    const rawState = String(stateObj?.state ?? "").trim();
    const stateLower = rawState.toLowerCase();
    const unavailable =
      !stateObj || !stateLower || stateLower === "unavailable" || stateLower === "unknown";
    const unit = temperatureUnit(attributes, this._hass);
    const { min, max } = minMaxTemperatures(attributes, unit);
    const step = temperatureStep(attributes, unit);

    const supportedModes = [];
    if (Array.isArray(attributes.hvac_modes)) {
      for (const rawMode of attributes.hvac_modes) {
        if (typeof rawMode !== "string") {
          continue;
        }
        const mode = rawMode.trim();
        if (mode && !supportedModes.includes(mode)) {
          supportedModes.push(mode);
        }
      }
    }
    supportedModes.sort((a, b) => {
      const aIndex = MODE_ORDER.indexOf(a);
      const bIndex = MODE_ORDER.indexOf(b);
      return (aIndex === -1 ? MODE_ORDER.length : aIndex) - (bIndex === -1 ? MODE_ORDER.length : bIndex);
    });

    const activeMode = unavailable ? "off" : stateLower || "off";
    const modeDef = modeDefinition(activeMode);
    let modeButtons = supportedModes;
    if (!modeButtons.length && !unavailable && MODE_DEFS[activeMode]) {
      modeButtons = [activeMode];
    }

    let statusLabel = "Off";
    let statusTone = "off";
    if (unavailable) {
      statusLabel = stateObj ? humanize(stateLower || "unavailable") : "Unavailable";
      statusTone = "off";
    } else if (activeMode === "off") {
      statusLabel = "Off";
      statusTone = "off";
    } else {
      const action = String(attributes.hvac_action ?? "").trim().toLowerCase();
      if (action && HVAC_ACTIONS[action]) {
        statusLabel = HVAC_ACTIONS[action].label;
        statusTone = HVAC_ACTIONS[action].tone;
      } else {
        statusLabel = modeDef.label;
        statusTone = activeMode === "heat" ? "heating" : activeMode === "cool" ? "cooling" : "idle";
      }
    }

    const currentRaw = finiteNumber(attributes.current_temperature);
    const current =
      unavailable || currentRaw === null
        ? null
        : {
            raw: currentRaw,
            label: formatNumber(currentRaw),
            pct: clamp(((currentRaw - min) / (max - min)) * 100, 0, 100),
          };

    const lowRaw = finiteNumber(attributes.target_temp_low);
    const highRaw = finiteNumber(attributes.target_temp_high);
    const singleRaw = finiteNumber(attributes.temperature);
    const targets = [];
    let rangeMode = "none";
    if (!unavailable && activeMode !== "off") {
      if (activeMode === "heat_cool" && lowRaw !== null && highRaw !== null) {
        rangeMode = "range";
        targets.push(this._target("low", "Heat target", "warm", lowRaw, min, max));
        targets.push(this._target("high", "Cool target", "cool", highRaw, min, max));
      } else {
        let targetRaw = singleRaw;
        if (targetRaw === null) {
          if (activeMode === "heat") {
            targetRaw = lowRaw;
          } else if (activeMode === "cool" || activeMode === "dry") {
            targetRaw = highRaw;
          } else {
            targetRaw = lowRaw ?? highRaw;
          }
        }
        if (targetRaw !== null) {
          rangeMode = "single";
          const tone = activeMode === "cool" || activeMode === "dry" ? "cool" : "warm";
          const label =
            activeMode === "heat"
              ? "Heat target"
              : activeMode === "cool"
                ? "Cool target"
                : "Target temperature";
          targets.push(this._target("single", label, tone, targetRaw, min, max));
        }
      }
    }

    const fanModes = [];
    if (Array.isArray(attributes.fan_modes)) {
      for (const rawFanMode of attributes.fan_modes) {
        if (typeof rawFanMode === "string" && rawFanMode.trim() && !fanModes.includes(rawFanMode.trim())) {
          fanModes.push(rawFanMode.trim());
        }
      }
    }
    const fanMode = String(attributes.fan_mode ?? "").trim();
    const fanLabel = humanize(fanMode || fanModes[0] || "");
    const fanOn = !!fanMode && !["auto", "off"].includes(fanMode.toLowerCase());
    const showFan = fanModes.length > 0;

    const minLabel = formatNumber(min);
    const maxLabel = formatNumber(max);
    const unitText = unit ? ` ${unit}` : "";
    let rangeAriaLabel = "Target temperature";
    if (rangeMode === "range") {
      rangeAriaLabel = `${targets[0].label} ${targets[0].labelText}${unitText}, ${targets[1].label} ${targets[1].labelText}${unitText}. Scale ${minLabel} to ${maxLabel}${unitText}`;
    } else if (rangeMode === "single") {
      rangeAriaLabel = `${targets[0].label} ${targets[0].labelText}${unitText}. Scale ${minLabel} to ${maxLabel}${unitText}`;
    }

    return {
      entityId: config.entity || "",
      name: this._name(),
      unit,
      min,
      max,
      minLabel,
      maxLabel,
      step,
      mode: activeMode,
      modeDef,
      statusLabel,
      statusTone,
      unavailable,
      current,
      targets,
      rangeMode,
      rangeAriaLabel,
      modeButtons,
      showFan,
      fanModes,
      fanMode,
      fanLabel,
      fanOn,
      auxOn: this._auxOn(),
    };
  }

  _targetMarkup(target, view) {
    const toneClass = target.tone === "cool" ? "cool-target" : "heat-target";
    const edgeClass = target.pct < 10 ? " edge-low" : target.pct > 90 ? " edge-high" : "";
    const pct = `${target.pct.toFixed(2)}%`;
    const unit = view.unit ? `<span class="unit">${escapeHtml(view.unit)}</span>` : "";
    const valueText = `${target.labelText}${view.unit ? ` ${view.unit}` : ""}`;
    const handle = `
      <div class="slider-handle ${toneClass}" style="left: ${pct}" role="slider" tabindex="0"
        data-target="${escapeHtml(target.key)}" data-value="${escapeHtml(target.value)}"
        aria-label="${escapeHtml(target.label)}" aria-orientation="horizontal"
        aria-valuemin="${escapeHtml(view.min)}" aria-valuemax="${escapeHtml(view.max)}"
        aria-valuenow="${escapeHtml(target.value)}" aria-valuetext="${escapeHtml(valueText)}"></div>
    `;
    const popup = `
      <div class="target-popup ${toneClass}" data-popup="${escapeHtml(target.key)}" style="left: ${pct}" aria-hidden="true">
        <span class="value">${escapeHtml(target.labelText)}${unit}</span>
      </div>
    `;
    const stat = `
      <div class="dot-stat ${toneClass}${edgeClass}" data-stat="${escapeHtml(target.key)}" style="left: ${pct}">
        <span class="stat-value">${escapeHtml(target.labelText)}${unit}</span>
      </div>
    `;
    return { handle, popup, stat };
  }

  _rangeMarkup(view) {
    const handles = [];
    const popups = [];
    const stats = [];
    for (const target of view.targets) {
      const markup = this._targetMarkup(target, view);
      handles.push(markup.handle);
      popups.push(markup.popup);
      stats.push(markup.stat);
    }
    let band = "";
    if (view.rangeMode === "range" && view.targets.length === 2) {
      const left = Math.min(view.targets[0].pct, view.targets[1].pct);
      const width = Math.abs(view.targets[1].pct - view.targets[0].pct);
      band = `<div class="slider-band" style="left: ${left.toFixed(2)}%; width: ${width.toFixed(2)}%"></div>`;
    }
    const currentDot = view.current
      ? `<span class="current-dot" style="left: ${view.current.pct.toFixed(2)}%" title="Current temperature ${escapeHtml(view.current.label)}${escapeHtml(view.unit)}" aria-hidden="true"></span>`
      : "";
    return `
      <div class="range-wrap" role="group" aria-label="${escapeHtml(view.rangeAriaLabel)}">
        <div class="slider-track">
          ${band}
          ${currentDot}
          ${handles.join("")}
          ${popups.join("")}
        </div>
        <div class="dot-stats">${stats.join("")}</div>
        <div class="slider-scale" aria-hidden="true">
          <span>${escapeHtml(view.minLabel)}°</span>
          <span>${escapeHtml(view.maxLabel)}°</span>
        </div>
      </div>
    `;
  }

  _modeButtonsMarkup(view) {
    return view.modeButtons
      .map((mode) => {
        const def = modeDefinition(mode);
        const active = !view.unavailable && mode === view.mode;
        const disabled = view.unavailable ? " disabled" : "";
        return `
          <button type="button" class="mode mode-${escapeHtml(def.css)}${active ? " active" : ""}"
            data-mode="${escapeHtml(mode)}" aria-label="${escapeHtml(def.label)} mode"
            aria-pressed="${active ? "true" : "false"}"${disabled}>
            ${icon(def.icon)}
            <span>${escapeHtml(def.label)}</span>
          </button>
        `;
      })
      .join("");
  }

  _cardMarkup(view) {
    const heroLabel = view.current
      ? `Current temperature ${view.current.label}${view.unit ? ` ${view.unit}` : ""}`
      : "Current temperature unavailable";
    const heroTemp = view.current
      ? `${escapeHtml(view.current.label)}${view.unit ? `<span class="unit">${escapeHtml(view.unit)}</span>` : ""}`
      : "—";
    const unavailableClass = view.current ? "" : " unavailable";
    const hasRange = view.rangeMode !== "none";
    let stageBody;
    if (hasRange) {
      stageBody = this._rangeMarkup(view);
    } else {
      const noteText = view.unavailable
        ? view.statusLabel
        : view.mode === "off"
          ? "System off"
          : "No setpoint";
      const noteIcon = view.unavailable || view.mode === "off" ? "power" : "thermostat";
      stageBody = `
        <div class="off-note">
          ${icon(noteIcon)}
          <span>${escapeHtml(noteText)}</span>
        </div>
      `;
    }
    const modesMarkup = this._modeButtonsMarkup(view);
    const fanMarkup = view.showFan
      ? `
        <button type="button" class="fan-btn${view.fanOn ? " fan-on" : ""}"
          aria-label="Fan mode: ${escapeHtml(view.fanLabel)}" title="Change fan mode"${view.unavailable ? " disabled" : ""}>
          ${icon("fan")}
          <span>${escapeHtml(view.fanLabel)}</span>
        </button>
      `
      : "";
    const controlsMarkup =
      view.modeButtons.length || view.showFan
        ? `<div class="controls">
            ${view.modeButtons.length ? `<div class="modes" role="group" aria-label="Thermostat mode">${modesMarkup}</div>` : ""}
            ${fanMarkup}
          </div>`
        : "";
    const auxMarkup = view.auxOn
      ? `<span class="pill aux">${icon("bolt")}Aux heat</span>`
      : "";

    return `
      <ha-card data-mode="${escapeHtml(view.modeDef.css)}" data-status="${escapeHtml(view.statusTone)}">
        <div class="watermark" aria-hidden="true">${icon(view.modeDef.watermark)}</div>
        <header class="header">
          <span class="badge" aria-hidden="true">${icon("thermostat")}</span>
          <span class="title">${escapeHtml(view.name)}</span>
          <div class="pills">
            <span class="pill status"><span class="dot"></span>${escapeHtml(view.statusLabel)}</span>
            ${auxMarkup}
          </div>
        </header>
        <section class="stage" aria-label="Temperature">
          <div class="hero">
            <div class="hero-temp${unavailableClass}" aria-label="${escapeHtml(heroLabel)}">${heroTemp}</div>
          </div>
          ${stageBody}
        </section>
        ${controlsMarkup}
      </ha-card>
    `;
  }

  _render() {
    if (!this.shadowRoot) {
      return;
    }
    if (!this._config) {
      this._clearPopupTimer();
      this._activePopup = null;
      this.shadowRoot.innerHTML = "";
      return;
    }
    this._clearPopupTimer();
    this._activePopup = null;
    const view = this._buildView();
    this._view = view;
    this._live = {
      unit: view.unit,
      min: view.min,
      max: view.max,
      step: view.step,
      rangeMode: view.rangeMode,
    };
    this.shadowRoot.innerHTML = `<style>${CARD_STYLES}</style>${this._cardMarkup(view)}`;
  }

  _callService(service, data) {
    if (typeof this._hass?.callService !== "function") {
      return;
    }
    this._hass.callService("climate", service, data);
  }

  _handleClick(event) {
    const modeButton = event.target?.closest?.("button.mode");
    if (modeButton) {
      this._setMode(modeButton.dataset.mode);
      return;
    }
    const fanButton = event.target?.closest?.(".fan-btn");
    if (fanButton) {
      this._cycleFan();
    }
  }

  _setMode(mode) {
    if (!mode || !this._config || !this._view || this._view.unavailable) {
      return;
    }
    const stateObj = this._stateObj();
    const currentMode = String(stateObj?.state ?? "").trim().toLowerCase();
    if (currentMode === mode) {
      return;
    }
    this._callService("set_hvac_mode", {
      entity_id: this._config.entity,
      hvac_mode: mode,
    });
  }

  _cycleFan() {
    if (!this._config || !this._view || this._view.unavailable) {
      return;
    }
    const { fanModes, fanMode } = this._view;
    if (fanModes.length < 2) {
      return;
    }
    const index = fanModes.indexOf(fanMode);
    const next = fanModes[(index + 1) % fanModes.length];
    if (!next || next === fanMode) {
      return;
    }
    this._callService("set_fan_mode", {
      entity_id: this._config.entity,
      fan_mode: next,
    });
  }

  _handleFor(target) {
    return this.shadowRoot.querySelector(`.slider-handle[data-target="${target}"]`);
  }

  _popupFor(target) {
    return this.shadowRoot.querySelector(`.target-popup[data-popup="${target}"]`);
  }

  _statFor(target) {
    return this.shadowRoot.querySelector(`.dot-stat[data-stat="${target}"]`);
  }

  _clearPopupTimer() {
    if (this._popupTimer !== null) {
      clearTimeout(this._popupTimer);
      this._popupTimer = null;
    }
  }

  _showPopup(target) {
    if (!target) {
      return;
    }
    this._clearPopupTimer();
    if (this._activePopup && this._activePopup !== target) {
      this._hidePopup(this._activePopup);
    }
    const popup = this._popupFor(target);
    if (!popup) {
      return;
    }
    popup.classList.add("visible");
    this._statFor(target)?.classList.add("popup-open");
    this._activePopup = target;
  }

  _hidePopup(target = this._activePopup) {
    if (!target) {
      return;
    }
    this._popupFor(target)?.classList.remove("visible");
    this._statFor(target)?.classList.remove("popup-open");
    this._handleFor(target)?.classList.remove("adjusting");
    if (this._activePopup === target) {
      this._activePopup = null;
    }
  }

  _hideActivePopup() {
    this._clearPopupTimer();
    if (this._activePopup) {
      this._hidePopup(this._activePopup);
    }
  }

  _currentTargetValues() {
    const values = {};
    for (const handle of this.shadowRoot.querySelectorAll(".slider-handle")) {
      values[handle.dataset.target] = Number(handle.dataset.value);
    }
    return values;
  }

  _boundedValue(target, rawValue) {
    const live = this._live;
    if (!live) {
      return rawValue;
    }
    let value = snapToStep(rawValue, live.step, live.min, live.max);
    if (live.rangeMode === "range") {
      const values = this._currentTargetValues();
      if (target === "low" && Number.isFinite(values.high)) {
        value = Math.min(value, values.high);
      } else if (target === "high" && Number.isFinite(values.low)) {
        value = Math.max(value, values.low);
      }
    }
    return value;
  }

  _setEdgeClass(el, pct) {
    if (!el) {
      return;
    }
    el.classList.toggle("edge-low", pct < 10);
    el.classList.toggle("edge-high", pct > 90);
  }

  _updateLiveTarget(target, rawValue) {
    const live = this._live;
    if (!live) {
      return;
    }
    const value = this._boundedValue(target, rawValue);
    const handle = this._handleFor(target);
    if (!handle) {
      return;
    }
    const pct = clamp(((value - live.min) / (live.max - live.min)) * 100, 0, 100);
    const label = formatNumber(value);
    handle.style.left = `${pct}%`;
    handle.dataset.value = String(value);
    handle.setAttribute("aria-valuenow", String(value));
    handle.setAttribute("aria-valuetext", `${label}${live.unit ? ` ${live.unit}` : ""}`);
    const valueMarkup = `${escapeHtml(label)}${live.unit ? `<span class="unit">${escapeHtml(live.unit)}</span>` : ""}`;
    const popup = this._popupFor(target);
    if (popup) {
      popup.style.left = `${pct}%`;
      const popupValue = popup.querySelector(".value");
      if (popupValue) {
        popupValue.innerHTML = valueMarkup;
      }
    }
    const stat = this._statFor(target);
    if (stat) {
      stat.style.left = `${pct}%`;
      this._setEdgeClass(stat, pct);
      const valueEl = stat.querySelector(".stat-value");
      if (valueEl) {
        valueEl.innerHTML = valueMarkup;
      }
    }
    this._updateBandAndLabel();
  }

  _updateBandAndLabel() {
    const live = this._live;
    const rangeWrap = this.shadowRoot.querySelector(".range-wrap");
    if (!live || !rangeWrap) {
      return;
    }
    const values = this._currentTargetValues();
    if (live.rangeMode === "range" && Number.isFinite(values.low) && Number.isFinite(values.high)) {
      const band = this.shadowRoot.querySelector(".slider-band");
      if (band) {
        const lowPct = clamp(((values.low - live.min) / (live.max - live.min)) * 100, 0, 100);
        const highPct = clamp(((values.high - live.min) / (live.max - live.min)) * 100, 0, 100);
        band.style.left = `${Math.min(lowPct, highPct)}%`;
        band.style.width = `${Math.abs(highPct - lowPct)}%`;
      }
      const lowLabel = formatNumber(values.low);
      const highLabel = formatNumber(values.high);
      const unitText = live.unit ? ` ${live.unit}` : "";
      rangeWrap.setAttribute(
        "aria-label",
        `Heat target ${lowLabel}${unitText}, cool target ${highLabel}${unitText}`
      );
    } else if (live.rangeMode === "single" && Number.isFinite(values.single)) {
      const label = formatNumber(values.single);
      const unitText = live.unit ? ` ${live.unit}` : "";
      rangeWrap.setAttribute("aria-label", `Target temperature ${label}${unitText}`);
    }
  }

  _sendTargets() {
    if (!this._config || !this._live) {
      return;
    }
    const live = this._live;
    const values = this._currentTargetValues();
    if (live.rangeMode === "range") {
      if (!Number.isFinite(values.low) || !Number.isFinite(values.high)) {
        return;
      }
      this._callService("set_temperature", {
        entity_id: this._config.entity,
        target_temp_low: values.low,
        target_temp_high: values.high,
      });
      return;
    }
    if (live.rangeMode === "single" && Number.isFinite(values.single)) {
      this._callService("set_temperature", {
        entity_id: this._config.entity,
        temperature: values.single,
      });
    }
  }

  _eventWindow() {
    return this.ownerDocument?.defaultView || (typeof window !== "undefined" ? window : null);
  }

  _handlePointerDown(event) {
    const handle = event.target?.closest?.(".slider-handle");
    if (!handle || !this._live || this._drag) {
      return;
    }
    if (event.button !== undefined && event.button !== 0) {
      return;
    }
    const win = this._eventWindow();
    if (!win) {
      return;
    }
    this._drag = {
      key: handle.dataset.target,
      pointerId: event.pointerId,
      initial: this._currentTargetValues(),
    };
    handle.classList.add("dragging");
    this._showPopup(handle.dataset.target);
    handle.focus?.();
    try {
      handle.setPointerCapture?.(event.pointerId);
    } catch {
      /* Pointer capture is optional. */
    }
    win.addEventListener("pointermove", this._onPointerMove);
    win.addEventListener("pointerup", this._onPointerEnd);
    win.addEventListener("pointercancel", this._onPointerCancel);
    event.preventDefault?.();
  }

  _handlePointerMove(event) {
    if (!this._drag || !this._live) {
      return;
    }
    if (
      this._drag.pointerId !== undefined &&
      event.pointerId !== undefined &&
      event.pointerId !== this._drag.pointerId
    ) {
      return;
    }
    const track = this.shadowRoot.querySelector(".slider-track");
    const rect = track?.getBoundingClientRect?.();
    if (!rect || !rect.width) {
      return;
    }
    const ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const raw = this._live.min + ratio * (this._live.max - this._live.min);
    this._updateLiveTarget(this._drag.key, raw);
    event.preventDefault?.();
  }

  _handlePointerEnd(event) {
    if (!this._drag) {
      return;
    }
    if (
      this._drag.pointerId !== undefined &&
      event?.pointerId !== undefined &&
      event.pointerId !== this._drag.pointerId
    ) {
      return;
    }
    const { key, initial } = this._drag;
    const handle = this._handleFor(key);
    try {
      handle?.releasePointerCapture?.(this._drag.pointerId);
    } catch {
      /* Pointer capture is optional. */
    }
    this._clearDrag();
    const current = this._currentTargetValues();
    if (JSON.stringify(current) !== JSON.stringify(initial)) {
      this._sendTargets();
    }
  }

  _clearDrag() {
    const win = this._eventWindow();
    win?.removeEventListener("pointermove", this._onPointerMove);
    win?.removeEventListener("pointerup", this._onPointerEnd);
    win?.removeEventListener("pointercancel", this._onPointerCancel);
    if (this._drag) {
      const key = this._drag.key;
      this._drag = null;
      this._handleFor(key)?.classList.remove("dragging");
      this._hidePopup(key);
    }
  }

  _handleFocusOut(event) {
    const handle = event.target?.closest?.(".slider-handle");
    if (!handle || this._drag) {
      return;
    }
    const target = handle.dataset.target;
    if (target && target === this._activePopup) {
      this._clearPopupTimer();
      this._hidePopup(target);
    }
  }

  _handleKeyDown(event) {
    const handle = event.target?.closest?.(".slider-handle");
    if (!handle || !this._live) {
      return;
    }
    const keyName = event.key;
    if (
      !["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp", "Home", "End", "PageUp", "PageDown"].includes(
        keyName
      )
    ) {
      return;
    }
    event.preventDefault();
    const target = handle.dataset.target;
    const current = Number(handle.dataset.value);
    if (!Number.isFinite(current)) {
      return;
    }
    const live = this._live;
    const step = live.step;
    let raw = current;
    if (keyName === "ArrowLeft" || keyName === "ArrowDown") {
      raw = current - step;
    } else if (keyName === "ArrowRight" || keyName === "ArrowUp") {
      raw = current + step;
    } else if (keyName === "PageDown") {
      raw = current - step * 10;
    } else if (keyName === "PageUp") {
      raw = current + step * 10;
    } else if (keyName === "Home") {
      raw = live.min;
    } else if (keyName === "End") {
      raw = live.max;
    }
    const next = this._boundedValue(target, raw);
    if (next === current) {
      return;
    }
    this._updateLiveTarget(target, next);
    handle.classList.add("adjusting");
    this._showPopup(target);
    this._popupTimer = setTimeout(() => {
      this._popupTimer = null;
      this._hidePopup(target);
    }, 1200);
    this._sendTargets();
  }
}

customElements.define("thermostat-card", ThermostatCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "thermostat-card",
  name: "Thermostat",
  description: "Control a climate entity's mode, temperature targets, fan, and auxiliary heat.",
  preview: true,
});
