// Dimmer Button card: compact light button with a popup for brightness and color presets.

const DEFAULT_ON_COLOR = "#ffb454";

const PRESET_COLORS = [
  { name: "Warm", rgb: [255, 180, 84] },
  { name: "Soft white", rgb: [255, 215, 161] },
  { name: "White", rgb: [244, 239, 230] },
  { name: "Cool", rgb: [207, 231, 255] },
  { name: "Blue", rgb: [126, 200, 255] },
  { name: "Green", rgb: [143, 211, 161] },
  { name: "Rose", rgb: [242, 167, 181] },
];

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

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function rgbToHex(rgb) {
  if (!Array.isArray(rgb) || rgb.length < 3) return null;
  return "#" + rgb.slice(0, 3).map((v) => clamp(Math.round(Number(v) || 0), 0, 255).toString(16).padStart(2, "0")).join("");
}

function brightnessPct(stateObj) {
  const b = Number(stateObj?.attributes?.brightness);
  if (!Number.isFinite(b)) return null;
  return Math.round((clamp(b, 0, 255) / 255) * 100);
}

class DimmerButtonCard extends HTMLElement {
  static getStubConfig() {
    return { entity: "", name: "", icon: "" };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", label: "Light entity", required: true, selector: { entity: { domain: "light" } } },
        { name: "name", label: "Name (optional)", selector: { text: {} } },
        { name: "icon", label: "Icon (optional)", selector: { icon: {} } },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._modalOpen = false;
    this._onMainClick = this._onMainClick.bind(this);
    this._onControlsClick = this._onControlsClick.bind(this);
    this._onOverlayClick = this._onOverlayClick.bind(this);
    this._onBrightnessInput = this._onBrightnessInput.bind(this);
    this._onBrightnessChange = this._onBrightnessChange.bind(this);
    this._render();
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    const entity = typeof config.entity === "string" ? config.entity.trim() : "";
    if (config.entity !== undefined && config.entity !== null && config.entity !== "" && !entity) {
      throw new Error("entity must be an entity ID");
    }
    this._config = {
      entity,
      name: config.name == null ? "" : String(config.name),
      icon: config.icon == null ? "" : String(config.icon),
    };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    // Update dynamic parts without closing modal or losing slider position.
    this._sync();
  }

  get hass() { return this._hass; }

  connectedCallback() { this._render(); }

  getCardSize() { return 1; }
  getGridOptions() { return { columns: 6, rows: 1, min_rows: 1 }; }

  _stateObj() {
    const entity = this._config?.entity;
    if (!entity || !this._hass?.states) return null;
    return this._hass.states[entity] || null;
  }

  _name() {
    if (this._config?.name) return this._config.name;
    const s = this._stateObj();
    return s?.attributes?.friendly_name || this._config?.entity || "Light";
  }

  _isOn() {
    const s = this._stateObj();
    if (!s) return false;
    return String(s.state || "").toLowerCase() === "on";
  }

  _activeColor() {
    const s = this._stateObj();
    const hex = rgbToHex(s?.attributes?.rgb_color);
    return hex || DEFAULT_ON_COLOR;
  }

  async _toggle() {
    const entity = this._config?.entity;
    if (!entity || !this._hass) return;
    await this._hass.callService("light", "toggle", { entity_id: entity });
  }

  async _setBrightness(pct) {
    const entity = this._config?.entity;
    if (!entity || !this._hass) return;
    await this._hass.callService("light", "turn_on", { entity_id: entity, brightness_pct: clamp(Math.round(pct), 1, 100) });
  }

  async _setColor(rgb) {
    const entity = this._config?.entity;
    if (!entity || !this._hass) return;
    await this._hass.callService("light", "turn_on", { entity_id: entity, rgb_color: rgb });
  }

  _onMainClick(e) {
    e.preventDefault();
    e.stopPropagation();
    this._toggle().catch((err) => console.error("Dimmer button toggle failed", err));
  }

  _onControlsClick(e) {
    e.preventDefault();
    e.stopPropagation();
    this._modalOpen = !this._modalOpen;
    this._render();
  }

  _onOverlayClick(e) {
    if (e.target?.dataset?.overlay === "true" || e.target?.dataset?.close === "true") {
      this._modalOpen = false;
      this._render();
    }
  }

  _onBrightnessInput(e) {
    const pct = Number(e.target.value);
    const label = this.shadowRoot?.querySelector("[data-pct]");
    if (label) label.textContent = `${Math.round(pct)}%`;
  }

  _onBrightnessChange(e) {
    const pct = Number(e.target.value);
    this._setBrightness(pct).catch((err) => console.error("Dimmer button brightness failed", err));
  }

  _onSwatchClick(rgb) {
    this._setColor(rgb).catch((err) => console.error("Dimmer button color failed", err));
  }

  _sync() {
    if (!this.shadowRoot || !this.shadowRoot.querySelector(".card")) return;
    const on = this._isOn();
    const color = this._activeColor();
    const name = this._name();
    const pct = brightnessPct(this._stateObj());
    const displayPct = pct ?? (on ? 100 : 0);
    const strength = on ? (0.25 + (clamp(displayPct, 1, 100) / 100) * 0.75) : 0;
    const card = this.shadowRoot.querySelector("ha-card");
    const btn = this.shadowRoot.querySelector(".button");
    const nameEl = this.shadowRoot.querySelector(".name");
    if (card) {
      card.classList.toggle("on", on);
      card.style.setProperty("--dimmer-accent", color);
      card.style.setProperty("--dimmer-bg", `${(4 + 16 * strength).toFixed(1)}%`);
      card.style.setProperty("--dimmer-border", `${(8 + 28 * strength).toFixed(1)}%`);
      card.style.setProperty("--dimmer-icon", `${(8 + 18 * strength).toFixed(1)}%`);
      card.style.setProperty("--dimmer-icon-color", `${Math.round(60 + 40 * strength)}%`);
    }
    if (btn) btn.classList.toggle("on", on);
    if (nameEl) nameEl.textContent = name;
    const pctLabel = this.shadowRoot.querySelector("[data-pct]");
    const slider = this.shadowRoot.querySelector(".brightness");
    if (pctLabel && pct != null && slider && document.activeElement !== slider) {
      pctLabel.textContent = `${pct}%`;
      slider.value = String(pct);
      slider.style.background = this._sliderBg(pct);
    }
    // update swatch selection
    const current = rgbToHex(this._stateObj()?.attributes?.rgb_color);
    this.shadowRoot.querySelectorAll(".swatch").forEach((el) => {
      const swatch = el.getAttribute("data-rgb");
      el.classList.toggle("selected", !!current && swatch === current);
    });
  }

  _sliderBg(pct) {
    const p = clamp(pct, 0, 100);
    return `linear-gradient(90deg, var(--dimmer-accent, ${DEFAULT_ON_COLOR}) 0%, var(--dimmer-accent, ${DEFAULT_ON_COLOR}) ${p}%, rgba(255,255,255,0.14) ${p}%, rgba(255,255,255,0.14) 100%)`;
  }

  _render() {
    if (!this.shadowRoot) return;
    const config = this._config || {};
    const name = this._name();
    const on = this._isOn();
    const color = this._activeColor();
    const pct = brightnessPct(this._stateObj()) ?? (on ? 100 : 0);
    const strength = on ? (0.25 + (clamp(pct, 1, 100) / 100) * 0.75) : 0;

    const hasCustomIcon = typeof config.icon === "string" && config.icon.trim();
    const iconInner = hasCustomIcon
      ? `<ha-icon class="icon" icon="${escapeHtml(config.icon.trim())}"></ha-icon>`
      : `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M9 21h6"/><path d="M10 17h4v4h-4z" fill="currentColor" fill-opacity="0.15"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.5.4.8 1 .8 1.6V17h5.4v-1.5c0-.6.3-1.2.8-1.6A6 6 0 0 0 12 3Z"/></svg>`;

    const currentRgb = rgbToHex(this._stateObj()?.attributes?.rgb_color);
    const swatches = PRESET_COLORS.map((c) => {
      const hex = rgbToHex(c.rgb);
      const selected = currentRgb && hex === currentRgb;
      return `<button class="swatch ${selected ? "selected" : ""}" data-rgb="${escapeHtml(hex)}" data-r="${c.rgb[0]}" data-g="${c.rgb[1]}" data-b="${c.rgb[2]}" title="${escapeHtml(c.name)}" aria-label="${escapeHtml(c.name)}" style="background:${hex};"></button>`;
    }).join("");

    const bgPct = (4 + 16 * strength).toFixed(1);
    const borderPct = (8 + 28 * strength).toFixed(1);
    const iconPct = (8 + 18 * strength).toFixed(1);
    const iconColorPct = Math.round(60 + 40 * strength);

    this.shadowRoot.innerHTML = `
      <style>
        :host { display:block; height:100%; }
        ha-card {
          --dimmer-accent: ${escapeHtml(color)};
          --dimmer-bg: ${bgPct}%;
          --dimmer-border: ${borderPct}%;
          --dimmer-icon: ${iconPct}%;
          --dimmer-icon-color: ${iconColorPct}%;
          height:100%;
          border-radius: var(--ha-card-border-radius, 16px);
          background: var(--ha-card-background, var(--card-background-color, #1c1c1c));
          color: var(--primary-text-color, #e1e1e1);
          box-sizing:border-box;
          overflow:hidden;
          --ha-card-border-width: 0;
          --ha-card-border-color: transparent;
          border:1px solid var(--divider-color, rgba(127, 127, 127, 0.22));
          border:1px solid color-mix(in srgb, var(--primary-text-color,#fff) 8%, transparent);
        }
        ha-card.on { border-color: color-mix(in srgb, var(--dimmer-accent) var(--dimmer-border), transparent); }
        .button {
          box-sizing:border-box;
          display:flex; align-items:center; gap:10px;
          width:100%; height:100%; min-height:0; padding:8px 10px 8px 12px;
        }
        .button.on { background: color-mix(in srgb, var(--dimmer-accent) var(--dimmer-bg), var(--ha-card-background, var(--card-background-color,#1c1c1c))); }
        .main {
          all:unset; box-sizing:border-box;
          display:flex; align-items:center; gap:12px; flex:1 1 auto; min-width:0; cursor:pointer;
        }
        .main:focus-visible, .controls-btn:focus-visible, .swatch:focus-visible, .close:focus-visible, .done:focus-visible {
          outline:2px solid var(--primary-color, #4ea1ff); outline-offset:2px;
        }
        .icon-wrap {
          width:32px; height:32px; border-radius:10px; display:inline-flex; align-items:center; justify-content:center;
          background: color-mix(in srgb, var(--primary-text-color,#fff) 8%, transparent);
          color: var(--secondary-text-color,#9a9a9a); flex:0 0 auto;
        }
        .button.on .icon-wrap { background: color-mix(in srgb, var(--dimmer-accent) var(--dimmer-icon), transparent); color: color-mix(in srgb, var(--dimmer-accent) var(--dimmer-icon-color), #b8b8b8); }
        .icon { width:20px; height:20px; display:block; --mdc-icon-size:20px; }
        .name { font-size:15px; font-weight:600; color: var(--primary-text-color,#e3e3e3); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; }
        .button.on .name { color: var(--primary-text-color,#f6efe4); }
        .controls-btn {
          width:32px; height:32px; border-radius:10px; border:1px solid rgba(255,255,255,0.08);
          background: rgba(255,255,255,0.04); color: var(--secondary-text-color,#a8a8a8);
          display:inline-flex; align-items:center; justify-content:center; cursor:pointer; flex:0 0 auto; padding:0;
        }
        .button.on .controls-btn { color: color-mix(in srgb, var(--dimmer-accent) 70%, #fff); border-color: color-mix(in srgb, var(--dimmer-accent) 20%, transparent); background: color-mix(in srgb, var(--dimmer-accent) 10%, transparent); }
        .controls-btn svg { width:18px; height:18px; display:block; }
        .empty { padding:14px 16px; color: var(--secondary-text-color,#9b9b9b); font-size:13px; }

        .overlay {
          position: fixed; inset: 0; background: rgba(0,0,0,0.45);
          display:flex; align-items:center; justify-content:center; z-index: 999;
          padding: 16px; box-sizing:border-box;
        }
        .modal {
          width: min(320px, 100%);
          background: var(--ha-card-background, #1c1c1c);
          color: var(--primary-text-color,#e1e1e1);
          border-radius: 18px;
          border: 1px solid color-mix(in srgb, var(--dimmer-accent) 20%, rgba(255,255,255,0.12));
          box-shadow: 0 8px 28px rgba(0,0,0,0.45);
          padding: 16px;
          box-sizing:border-box;
        }
        .modal-header { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; margin-bottom:14px; }
        .modal-title { font-size:15px; font-weight:600; color: var(--primary-text-color,#f0f0f0); }
        .modal-sub { font-size:12px; color: var(--secondary-text-color,#9b9b9b); margin-top:2px; }
        .close {
          width:28px; height:28px; border-radius:8px; border:0; background:rgba(255,255,255,0.06);
          color: var(--secondary-text-color,#bdbdbd); display:flex; align-items:center; justify-content:center; cursor:pointer; padding:0;
        }
        .close svg { width:16px; height:16px; display:block; }
        .section-label { font-size:12px; color: var(--secondary-text-color,#a8a8a8); margin:0 0 8px; }
        .slider-row { display:flex; align-items:center; gap:12px; margin-bottom:16px; }
        .brightness {
          -webkit-appearance:none; appearance:none; width:100%; height:6px; border-radius:999px; outline:none; cursor:pointer;
          background: ${this._sliderBg(pct)};
        }
        .brightness::-webkit-slider-thumb {
          -webkit-appearance:none; appearance:none; width:16px; height:16px; border-radius:50%; background:#fff3df;
          border:2px solid var(--dimmer-accent); box-shadow:0 1px 4px rgba(0,0,0,.45);
        }
        .brightness::-moz-range-thumb {
          width:16px; height:16px; border-radius:50%; background:#fff3df; border:2px solid var(--dimmer-accent); box-shadow:0 1px 4px rgba(0,0,0,.45);
        }
        .pct { font-size:13px; color: var(--primary-text-color,#e6e6e6); min-width:38px; text-align:right; font-variant-numeric:tabular-nums; }
        .swatches { display:flex; gap:10px; flex-wrap:wrap; }
        .swatch {
          width:28px; height:28px; border-radius:999px; border:2px solid transparent; box-sizing:border-box;
          box-shadow: inset 0 0 0 1px rgba(255,255,255,0.12); padding:0; cursor:pointer;
        }
        .swatch.selected { border-color:#f2f2f2; box-shadow: 0 0 0 2px rgba(255,255,255,0.08); }
        .modal-footer { margin-top:16px; display:flex; justify-content:flex-end; }
        .done { font-size:13px; font-weight:600; color: var(--dimmer-accent); background:transparent; border:0; padding:6px 2px; cursor:pointer; }
      </style>
      <ha-card class="${on ? "on" : "off"}">
        ${!config.entity ? `<div class="empty">Select a light entity.</div>` : `
          <div class="button ${on ? "on" : "off"} card">
            <button class="main" type="button" aria-label="Toggle ${escapeHtml(name)}">
              <span class="icon-wrap">${iconInner}</span>
              <span class="name">${escapeHtml(name)}</span>
            </button>
            <button class="controls-btn" type="button" aria-label="Open light controls" title="Brightness & color">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                <line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>
              </svg>
            </button>
          </div>
        `}
      </ha-card>
      ${this._modalOpen && config.entity ? `
        <div class="overlay" data-overlay="true">
          <div class="modal" role="dialog" aria-label="${escapeHtml(name)} controls">
            <div class="modal-header">
              <div>
                <div class="modal-title">${escapeHtml(name)}</div>
                <div class="modal-sub">Brightness & color</div>
              </div>
              <button class="close" type="button" data-close="true" aria-label="Close">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>
              </button>
            </div>
            <p class="section-label">Brightness</p>
            <div class="slider-row">
              <input class="brightness" type="range" min="1" max="100" value="${pct}" aria-label="Brightness" />
              <div class="pct" data-pct>${pct}%</div>
            </div>
            <p class="section-label">Color</p>
            <div class="swatches">${swatches}</div>
            <div class="modal-footer">
              <button class="done" type="button" data-close="true">Done</button>
            </div>
          </div>
        </div>
      ` : ""}
    `;

    const main = this.shadowRoot.querySelector(".main");
    if (main) main.addEventListener("click", this._onMainClick);
    const controls = this.shadowRoot.querySelector(".controls-btn");
    if (controls) controls.addEventListener("click", this._onControlsClick);
    const overlay = this.shadowRoot.querySelector(".overlay");
    if (overlay) overlay.addEventListener("click", this._onOverlayClick);
    const slider = this.shadowRoot.querySelector(".brightness");
    if (slider) {
      slider.addEventListener("input", this._onBrightnessInput);
      slider.addEventListener("change", this._onBrightnessChange);
    }
    this.shadowRoot.querySelectorAll(".swatch").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        const rgb = [Number(el.getAttribute("data-r")), Number(el.getAttribute("data-g")), Number(el.getAttribute("data-b"))];
        this._onSwatchClick(rgb);
      });
    });
  }
}

customElements.define("dimmer-button-card", DimmerButtonCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "dimmer-button-card",
  name: "Dimmer Button",
  description: "Compact light button with brightness and color controls.",
  preview: true,
});
