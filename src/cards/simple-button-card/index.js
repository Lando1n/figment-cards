// Button card: compact entity button with configurable actions.

const DEFAULT_ON_COLOR = "#ffb454";

const BUTTON_ICON_PATHS = {
  light: '<path d="M9 21h6"/><path d="M10 17h4v4h-4z" fill="currentColor" fill-opacity="0.15"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.5.4.8 1 .8 1.6V17h5.4v-1.5c0-.6.3-1.2.8-1.6A6 6 0 0 0 12 3Z" fill="none"/>',
  switch: '<path d="M8 7h8a5 5 0 0 1 0 10H8A5 5 0 0 1 8 7Z" fill="none"/><circle cx="16" cy="12" r="2.5" fill="currentColor"/>',
  default: '<circle cx="12" cy="12" r="8.5" fill="none"/><path d="M12 8v4l2.5 2.5" fill="none"/>',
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

function normalizeAction(action, fallback) {
  if (!action || typeof action !== "object") return fallback;
  if (typeof action.action !== "string" || !action.action) return fallback;
  return { ...action };
}

const DEFAULT_TAP_ACTION = { action: "toggle" };
const DEFAULT_HOLD_ACTION = { action: "more-info" };
const DEFAULT_DOUBLE_TAP_ACTION = { action: "none" };

class ButtonCard extends HTMLElement {
  static getStubConfig() {
    return {
      entity: "",
      name: "",
      icon: "",
      color: DEFAULT_ON_COLOR,
      tap_action: { ...DEFAULT_TAP_ACTION },
      hold_action: { ...DEFAULT_HOLD_ACTION },
      double_tap_action: { ...DEFAULT_DOUBLE_TAP_ACTION },
    };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", label: "Entity", required: true, selector: { entity: {} } },
        { name: "name", label: "Name (optional)", selector: { text: {} } },
        { name: "icon", label: "Icon (optional)", selector: { icon: {} } },
        { name: "color", label: "On color", selector: { text: {} } },
        { name: "tap_action", label: "Tap action", selector: { ui_action: {} } },
        { name: "hold_action", label: "Hold action", selector: { ui_action: {} } },
        { name: "double_tap_action", label: "Double tap action", selector: { ui_action: {} } },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._holdTimer = null;
    this._holdFired = false;
    this._lastTap = 0;
    this._tapTimer = null;
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onPointerLeave = this._onPointerLeave.bind(this);
    this._onClick = this._onClick.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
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
      color: typeof config.color === "string" && config.color.trim() ? config.color.trim() : DEFAULT_ON_COLOR,
      tap_action: normalizeAction(config.tap_action, { ...DEFAULT_TAP_ACTION }),
      hold_action: normalizeAction(config.hold_action, { ...DEFAULT_HOLD_ACTION }),
      double_tap_action: normalizeAction(config.double_tap_action, { ...DEFAULT_DOUBLE_TAP_ACTION }),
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

  disconnectedCallback() {
    this._clearTimers();
  }

  getCardSize() {
    return 1;
  }

  getGridOptions() {
    return { columns: 6, rows: 1, min_rows: 1 };
  }

  _stateObj() {
    const entity = this._config?.entity;
    if (!entity || !this._hass?.states) return null;
    return this._hass.states[entity] || null;
  }

  _name() {
    if (this._config?.name) return this._config.name;
    const s = this._stateObj();
    return s?.attributes?.friendly_name || this._config?.entity || "Button";
  }

  _isOn() {
    const s = this._stateObj();
    if (!s) return false;
    const state = String(s.state || "").toLowerCase();
    return !["off", "unavailable", "unknown", "closed", "locked", "standby", "idle", "docked", "paused"].includes(state);
  }

  _iconPath() {
    const entity = this._config?.entity || "";
    const domain = entity.split(".")[0];
    if (domain === "light") return BUTTON_ICON_PATHS.light;
    if (domain === "switch" || domain === "input_boolean") return BUTTON_ICON_PATHS.switch;
    return BUTTON_ICON_PATHS.default;
  }

  _clearTimers() {
    clearTimeout(this._holdTimer);
    clearTimeout(this._tapTimer);
    this._holdTimer = null;
    this._tapTimer = null;
  }

  _fireMoreInfo() {
    const entity = this._config?.entity;
    if (!entity) return;
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      bubbles: true,
      composed: true,
      detail: { entityId: entity },
    }));
  }

  async _runAction(actionConfig) {
    const action = actionConfig?.action || "none";
    if (action === "none") return;
    if (action === "more-info") {
      this._fireMoreInfo();
      return;
    }
    if (action === "toggle") {
      const entity = this._config?.entity;
      if (!entity || !this._hass) return;
      await this._hass.callService("homeassistant", "toggle", { entity_id: entity });
      return;
    }
    if (action === "navigate") {
      const path = actionConfig.navigation_path;
      if (typeof path !== "string" || !path) return;
      history.pushState(null, "", path);
      window.dispatchEvent(new CustomEvent("location-changed", { bubbles: true, composed: true }));
      return;
    }
    if (action === "url") {
      const url = actionConfig.url_path;
      if (typeof url !== "string" || !url) return;
      window.open(url, "_blank");
      return;
    }
    if (action === "call-service" || action === "perform-action") {
      const service = actionConfig.perform_action || actionConfig.service || "";
      const [domain, srv] = String(service).split(".");
      if (!domain || !srv || !this._hass) return;
      const data = actionConfig.data || actionConfig.service_data || {};
      const target = actionConfig.target || {};
      await this._hass.callService(domain, srv, data, target);
    }
  }

  _handleAction(kind) {
    const config = this._config;
    if (!config) return;
    const action = kind === "hold" ? config.hold_action
      : kind === "double_tap" ? config.double_tap_action
      : config.tap_action;
    this._runAction(action).catch((err) => {
      // eslint-disable-next-line no-console
      console.error("Button card action failed", err);
    });
  }

  _onPointerDown(ev) {
    if (ev.button !== 0) return;
    this._holdFired = false;
    clearTimeout(this._holdTimer);
    this._holdTimer = setTimeout(() => {
      this._holdFired = true;
      this._handleAction("hold");
    }, 500);
  }

  _onPointerUp() {
    clearTimeout(this._holdTimer);
    this._holdTimer = null;
  }

  _onPointerLeave() {
    clearTimeout(this._holdTimer);
    this._holdTimer = null;
  }

  _onClick(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    if (this._holdFired) {
      this._holdFired = false;
      return;
    }
    const now = Date.now();
    const doubleAction = this._config?.double_tap_action?.action || "none";
    if (doubleAction !== "none" && now - this._lastTap < 250) {
      clearTimeout(this._tapTimer);
      this._tapTimer = null;
      this._lastTap = 0;
      this._handleAction("double_tap");
      return;
    }
    this._lastTap = now;
    clearTimeout(this._tapTimer);
    this._tapTimer = setTimeout(() => {
      this._handleAction("tap");
    }, doubleAction !== "none" ? 250 : 0);
  }

  _onKeyDown(ev) {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      this._handleAction("tap");
    }
  }

  _render() {
    if (!this.shadowRoot) return;
    const config = this._config || {};
    const name = this._name();
    const on = this._isOn();
    const color = config.color || DEFAULT_ON_COLOR;
    const hasCustomIcon = typeof config.icon === "string" && config.icon.trim();
    const iconInner = hasCustomIcon
      ? `<ha-icon class="icon" icon="${escapeHtml(config.icon.trim())}"></ha-icon>`
      : `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${this._iconPath()}</svg>`;

    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; height: 100%; }
        ha-card {
          height: 100%;
          border-radius: var(--ha-card-border-radius, 16px);
          background: var(--ha-card-background, var(--card-background-color, #1c1c1c));
          color: var(--primary-text-color, #e1e1e1);
          box-sizing: border-box;
          overflow: hidden;
          --ha-card-border-width: 0;
          --ha-card-border-color: transparent;
          border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.22));
          border: 1px solid color-mix(in srgb, var(--primary-text-color, #fff) 8%, transparent);
        }
        ha-card.on {
          border-color: color-mix(in srgb, ${escapeHtml(color)} 28%, transparent);
        }
        .button {
          all: unset;
          box-sizing: border-box;
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          height: 100%;
          min-height: 0;
          padding: 8px 12px;
          cursor: pointer;
          position: relative;
          transition: background-color 120ms ease, border-color 120ms ease;
        }
        .button:focus-visible {
          outline: 2px solid var(--primary-color, #4ea1ff);
          outline-offset: -2px;
          border-radius: inherit;
        }
        .button.on {
          background: color-mix(in srgb, ${escapeHtml(color)} 14%, var(--ha-card-background, var(--card-background-color, #1c1c1c)));
        }
        .icon-wrap {
          width: 32px;
          height: 32px;
          border-radius: 10px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: color-mix(in srgb, var(--primary-text-color, #fff) 8%, transparent);
          color: var(--secondary-text-color, #9a9a9a);
          flex: 0 0 auto;
        }
        .button.on .icon-wrap {
          background: color-mix(in srgb, ${escapeHtml(color)} 18%, transparent);
          color: ${escapeHtml(color)};
        }
        .icon {
          width: 20px;
          height: 20px;
          display: block;
          --mdc-icon-size: 20px;
        }
        .name {
          font-size: 15px;
          font-weight: 600;
          color: var(--primary-text-color, #e3e3e3);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          min-width: 0;
          letter-spacing: 0.01em;
        }
        .button.on .name {
          color: var(--primary-text-color, #f6efe4);
        }
        .empty {
          padding: 14px 16px;
          color: var(--secondary-text-color, #9b9b9b);
          font-size: 13px;
        }
      </style>
      <ha-card class="${on ? "on" : "off"}">
        ${!config.entity ? `
          <div class="empty">Select an entity.</div>
        ` : `
          <button class="button ${on ? "on" : "off"}" type="button" aria-label="${escapeHtml(name)}">
            <span class="icon-wrap">${iconInner}</span>
            <span class="name">${escapeHtml(name)}</span>
          </button>
        `}
      </ha-card>
    `;

    const btn = this.shadowRoot.querySelector(".button");
    if (btn) {
      btn.addEventListener("click", this._onClick);
      btn.addEventListener("pointerdown", this._onPointerDown);
      btn.addEventListener("pointerup", this._onPointerUp);
      btn.addEventListener("pointerleave", this._onPointerLeave);
      btn.addEventListener("keydown", this._onKeyDown);
    }
  }
}

customElements.define("simple-button-card", ButtonCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "simple-button-card",
  name: "Simple Button",
  description: "Compact entity button with configurable actions.",
  preview: true,
});
