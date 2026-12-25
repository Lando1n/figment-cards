// Server Rack card: compact single-row status card for a server rack.
// Shows a name, temperature, humidity, and two fan toggle buttons.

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

function rackIcon() {
  return `
    <svg class="name-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <rect x="4" y="3" width="16" height="18" rx="2"/>
      <path d="M8 7h8"/>
      <path d="M8 11h8"/>
      <path d="M8 15h4"/>
      <circle cx="16.5" cy="15.5" r="0.8" fill="currentColor" stroke="none"/>
    </svg>
  `;
}

function temperatureIcon() {
  return `
    <svg class="metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a3.5 3.5 0 1 0 4 0Z"/>
      <path d="M10 8h-1.5"/>
      <path d="M10 11h-1.5"/>
      <path d="M12 17.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" fill="currentColor" stroke="none"/>
    </svg>
  `;
}

function humidityIcon() {
  return `
    <svg class="metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 3.5C12 3.5 6.5 10 6.5 14.2a5.5 5.5 0 1 0 11 0C17.5 10 12 3.5 12 3.5Z"/>
      <path d="M9.2 14.6a2.9 2.9 0 0 0 2.8 2.4"/>
    </svg>
  `;
}

function fanIcon() {
  return `
    <svg class="fan-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 12c2.2-2.2 5.5-2.2 6.8-.9 1.3 1.3.4 3.6-2 4.4-1.5.5-3.3.2-4.8-1.2"/>
      <path d="M12 12c-2.2 2.2-5.5 2.2-6.8.9-1.3-1.3-.4-3.6 2-4.4 1.5-.5 3.3-.2 4.8 1.2"/>
      <path d="M12 12c2.2 2.2 2.2 5.5.9 6.8-1.3 1.3-3.6.4-4.4-2-.5-1.5-.2-3.3 1.2-4.8"/>
      <path d="M12 12c-2.2-2.2-2.2-5.5-.9-6.8 1.3-1.3 3.6-.4 4.4 2 .5 1.5.2 3.3-1.2 4.8"/>
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>
    </svg>
  `;
}

const OFF_STATES = new Set(["off", "unavailable", "unknown", "0", "standby", "idle"]);

class ServerRackCard extends HTMLElement {
  static getStubConfig() {
    return {
      name: "Server Rack",
      temperature_entity: "sensor.server_rack_temperature",
      humidity_entity: "sensor.server_rack_humidity",
      fan1_entity: "switch.server_rack_fan_1",
      fan2_entity: "switch.server_rack_fan_2",
    };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "name", label: "Name", selector: { text: {} } },
        {
          name: "temperature_entity",
          label: "Temperature sensor",
          required: true,
          selector: { entity: { domain: "sensor" } },
        },
        {
          name: "humidity_entity",
          label: "Humidity sensor",
          required: true,
          selector: { entity: { domain: "sensor" } },
        },
        {
          name: "fan1_entity",
          label: "Fan 1 entity",
          required: true,
          selector: { entity: { domain: ["switch", "fan", "input_boolean"] } },
        },
        { name: "fan1_name", label: "Fan 1 name (optional)", selector: { text: {} } },
        {
          name: "fan2_entity",
          label: "Fan 2 entity",
          required: true,
          selector: { entity: { domain: ["switch", "fan", "input_boolean"] } },
        },
        { name: "fan2_name", label: "Fan 2 name (optional)", selector: { text: {} } },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._onClick = this._onClick.bind(this);
    this._render();
  }

  setConfig(config) {
    if (!config || typeof config !== "object") {
      throw new Error("Invalid configuration");
    }
    const required = ["temperature_entity", "humidity_entity", "fan1_entity", "fan2_entity"];
    for (const key of required) {
      const value = config[key];
      if (typeof value !== "string" || !value.trim()) {
        throw new Error(`${key} is required`);
      }
    }
    this._config = {
      name: config.name == null ? "Server Rack" : String(config.name),
      temperature_entity: config.temperature_entity.trim(),
      humidity_entity: config.humidity_entity.trim(),
      fan1_entity: config.fan1_entity.trim(),
      fan1_name: config.fan1_name == null ? "" : String(config.fan1_name).trim(),
      fan2_entity: config.fan2_entity.trim(),
      fan2_name: config.fan2_name == null ? "" : String(config.fan2_name).trim(),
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
    this.shadowRoot?.addEventListener("click", this._onClick);
  }

  disconnectedCallback() {
    this.shadowRoot?.removeEventListener("click", this._onClick);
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

  _stateObj(entityId) {
    if (!entityId || !this._hass?.states) return null;
    return this._hass.states[entityId] || null;
  }

  _sensorDisplay(entityId) {
    const stateObj = this._stateObj(entityId);
    if (!stateObj) return { label: "Unavailable", unavailable: true };
    const raw = String(stateObj.state ?? "").trim();
    if (!raw || raw === "unknown" || raw === "unavailable") {
      return { label: "Unavailable", unavailable: true };
    }
    const unit = String(stateObj.attributes?.unit_of_measurement ?? "").trim();
    return { label: unit ? `${raw} ${unit}` : raw, unavailable: false };
  }

  _fanState(entityId) {
    const stateObj = this._stateObj(entityId);
    if (!stateObj) return { on: false, unavailable: true, name: "" };
    const raw = String(stateObj.state ?? "").trim().toLowerCase();
    if (!raw || raw === "unknown" || raw === "unavailable") {
      return { on: false, unavailable: true, name: "" };
    }
    const friendly = typeof stateObj.attributes?.friendly_name === "string"
      ? stateObj.attributes.friendly_name.trim()
      : "";
    return { on: !OFF_STATES.has(raw), unavailable: false, name: friendly };
  }

  _fanName(entityId, fallback) {
    const state = this._fanState(entityId);
    return state.name || fallback;
  }

  async _toggle(entityId) {
    if (!entityId || !this._hass) return;
    await this._hass.callService("homeassistant", "toggle", { entity_id: entityId });
  }

  _onClick(ev) {
    const button = ev.target.closest("[data-fan-entity]");
    if (!button) return;
    ev.preventDefault();
    ev.stopPropagation();
    const entityId = button.getAttribute("data-fan-entity");
    if (!entityId || button.disabled) return;
    this._toggle(entityId).catch((err) => {
      // eslint-disable-next-line no-console
      console.error("Server rack fan toggle failed", err);
    });
  }

  _render() {
    if (!this.shadowRoot) return;
    if (!this._config) {
      this.shadowRoot.innerHTML = "";
      return;
    }

    const name = this._config.name || "Server Rack";
    const temp = this._sensorDisplay(this._config.temperature_entity);
    const hum = this._sensorDisplay(this._config.humidity_entity);
    const fan1 = this._fanState(this._config.fan1_entity);
    const fan2 = this._fanState(this._config.fan2_entity);
    const fan1Name = this._config.fan1_name || fan1.name || "Fan 1";
    const fan2Name = this._config.fan2_name || fan2.name || "Fan 2";

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          height: 100%;
        }
        ha-card {
          display: block;
          height: 100%;
          box-sizing: border-box;
          overflow: hidden;
          border-radius: var(--ha-card-border-radius, 16px);
          background: var(--ha-card-background, var(--card-background-color, #1c1c1c));
          color: var(--primary-text-color, #e1e1e1);
          container-type: inline-size;
        }
        .rack-card {
          display: flex;
          align-items: center;
          min-height: 100%;
          height: 100%;
          width: 100%;
          min-width: 0;
          padding: 8px 10px;
          box-sizing: border-box;
          gap: 0;
          overflow: hidden;
        }
        .cell {
          display: flex;
          align-items: center;
          min-width: 0;
        }
        .cell-name {
          flex: 1 1 56px;
          padding-right: 8px;
          min-width: 0;
          gap: 8px;
        }
        .cell-metric {
          flex: 0 1 auto;
          padding: 0 8px;
          border-left: 1px solid var(--divider-color, rgba(255,255,255,0.12));
          gap: 6px;
          min-width: 0;
        }
        .cell-fans {
          flex: 0 1 auto;
          padding-left: 8px;
          border-left: 1px solid var(--divider-color, rgba(255,255,255,0.12));
          gap: 6px;
          min-width: 0;
        }
        .name-icon {
          width: 28px;
          height: 28px;
          border-radius: 9px;
          background: rgba(79, 195, 247, 0.12);
          color: var(--primary-color, #4fc3f7);
          display: flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
        }
        .name-icon.unavailable {
          background: rgba(255,255,255,0.06);
          color: var(--secondary-text-color, #9b9b9b);
        }
        .name-icon-svg,
        .fan-icon-svg {
          width: 18px;
          height: 18px;
          display: block;
        }
        .name {
          font-size: clamp(0.78rem, 2.5vw, 1rem);
          font-weight: 600;
          line-height: 1.2;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          color: var(--primary-text-color, #e1e1e1);
        }
        .metric-icon-wrap {
          width: 20px;
          height: 20px;
          color: var(--secondary-text-color, #9b9b9b);
          display: flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
        }
        .metric-icon-wrap.unavailable {
          opacity: 0.6;
        }
        .metric-icon {
          width: 20px;
          height: 20px;
          display: block;
        }
        .metric-value {
          font-size: clamp(0.95rem, 4.5vw, 1.45rem);
          font-weight: 700;
          line-height: 1;
          white-space: nowrap;
          letter-spacing: -0.02em;
          color: var(--primary-text-color, #e1e1e1);
          font-variant-numeric: tabular-nums;
          overflow: hidden;
          text-overflow: ellipsis;
          min-width: 0;
        }
        .metric-value.unavailable {
          color: var(--secondary-text-color, #9b9b9b);
          font-weight: 500;
          font-size: clamp(0.72rem, 2.8vw, 1rem);
          letter-spacing: normal;
        }
        .fan-btn {
          appearance: none;
          border: 1px solid rgba(255,255,255,0.08);
          background: rgba(255,255,255,0.04);
          color: var(--secondary-text-color, #9b9b9b);
          border-radius: 10px;
          width: 52px;
          min-width: 0;
          max-width: 72px;
          flex: 0 1 52px;
          min-height: 44px;
          padding: 4px 2px;
          box-sizing: border-box;
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 2px;
          font: inherit;
          cursor: pointer;
          transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
        }
        .fan-btn:hover:not(:disabled) {
          background: rgba(255,255,255,0.07);
        }
        .fan-btn:focus-visible {
          outline: 2px solid var(--primary-color, #4fc3f7);
          outline-offset: 2px;
        }
        .fan-btn.on {
          background: rgba(79, 195, 247, 0.14);
          border-color: rgba(79, 195, 247, 0.35);
          color: #8fd8ff;
        }
        .fan-btn.on .fan-icon {
          color: #7fd3ff;
        }
        .fan-btn.unavailable {
          opacity: 0.6;
          border-style: dashed;
          cursor: default;
        }
        .fan-icon {
          width: 18px;
          height: 18px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
        }
        .fan-title {
          font-size: 0.62rem;
          font-weight: 500;
          line-height: 1.1;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100%;
        }

        @container (min-width: 620px) {
          .rack-card { padding: 10px 16px; }
          .cell-name { flex-basis: 90px; padding-right: 12px; gap: 10px; }
          .name-icon { width: 32px; height: 32px; }
          .name-icon-svg, .fan-icon-svg { width: 20px; height: 20px; }
          .metric-icon-wrap, .metric-icon { width: 22px; height: 22px; }
          .name { font-size: 1rem; }
          .cell-metric { padding: 0 14px; gap: 8px; }
          .metric-value { font-size: 1.45rem; }
          .cell-fans { padding-left: 12px; gap: 8px; }
          .fan-btn { width: 72px; max-width: 72px; flex-basis: 72px; min-height: 52px; gap: 4px; border-radius: 12px; padding: 6px 4px; }
          .fan-icon { width: 20px; height: 20px; }
          .fan-title { font-size: 0.72rem; }
        }

        @container (max-width: 430px) {
          .rack-card { padding: 6px 8px; }
          .name-icon { display: none; }
          .cell-name { flex-basis: 44px; padding-right: 6px; gap: 0; }
          .name { font-size: 0.76rem; }
          .cell-metric { padding: 0 6px; gap: 4px; }
          .metric-icon-wrap { display: none; }
          .metric-value { font-size: 0.95rem; }
          .metric-value.unavailable { font-size: 0.72rem; }
          .cell-fans { padding-left: 6px; gap: 4px; }
          .fan-btn { width: 42px; max-width: 42px; flex-basis: 42px; min-height: 40px; padding: 3px 2px; gap: 2px; border-radius: 9px; }
          .fan-icon { width: 16px; height: 16px; }
          .fan-icon-svg { width: 16px; height: 16px; }
          .fan-title { font-size: 0.56rem; }
        }

        @media (max-width: 450px) {
          .rack-card { padding: 6px 8px; }
          .name-icon { display: none; }
          .cell-name { flex-basis: 44px; padding-right: 6px; gap: 0; }
          .cell-metric { padding: 0 6px; gap: 4px; }
          .metric-icon-wrap { display: none; }
          .metric-value { font-size: 0.95rem; }
          .cell-fans { padding-left: 6px; gap: 4px; }
          .fan-btn { width: 42px; max-width: 42px; flex-basis: 42px; min-height: 40px; padding: 3px 2px; gap: 2px; }
          .fan-title { font-size: 0.56rem; }
        }
      </style>
      <ha-card>
        <div class="rack-card">
          <div class="cell cell-name">
            <div class="name-icon ${temp.unavailable && hum.unavailable ? "unavailable" : ""}" aria-hidden="true">
              ${rackIcon()}
            </div>
            <div class="name" title="${escapeHtml(name)}">${escapeHtml(name)}</div>
          </div>

          <div class="cell cell-metric" aria-label="Temperature ${escapeHtml(temp.label)}">
            <div class="metric-icon-wrap ${temp.unavailable ? "unavailable" : ""}" aria-hidden="true">
              ${temperatureIcon()}
            </div>
            <div class="metric-value ${temp.unavailable ? "unavailable" : ""}">${escapeHtml(temp.label)}</div>
          </div>

          <div class="cell cell-metric" aria-label="Humidity ${escapeHtml(hum.label)}">
            <div class="metric-icon-wrap ${hum.unavailable ? "unavailable" : ""}" aria-hidden="true">
              ${humidityIcon()}
            </div>
            <div class="metric-value ${hum.unavailable ? "unavailable" : ""}">${escapeHtml(hum.label)}</div>
          </div>

          <div class="cell cell-fans">
            <button
              class="fan-btn ${fan1.on ? "on" : ""} ${fan1.unavailable ? "unavailable" : ""}"
              type="button"
              data-fan-entity="${escapeHtml(this._config.fan1_entity)}"
              aria-pressed="${fan1.on ? "true" : "false"}"
              aria-label="${escapeHtml(fan1Name)}"
              title="${escapeHtml(fan1Name)}"
              ${fan1.unavailable ? "disabled" : ""}
            >
              <span class="fan-icon" aria-hidden="true">${fanIcon()}</span>
              <span class="fan-title">${escapeHtml(fan1Name)}</span>
            </button>
            <button
              class="fan-btn ${fan2.on ? "on" : ""} ${fan2.unavailable ? "unavailable" : ""}"
              type="button"
              data-fan-entity="${escapeHtml(this._config.fan2_entity)}"
              aria-pressed="${fan2.on ? "true" : "false"}"
              aria-label="${escapeHtml(fan2Name)}"
              title="${escapeHtml(fan2Name)}"
              ${fan2.unavailable ? "disabled" : ""}
            >
              <span class="fan-icon" aria-hidden="true">${fanIcon()}</span>
              <span class="fan-title">${escapeHtml(fan2Name)}</span>
            </button>
          </div>
        </div>
      </ha-card>
    `;
  }
}

customElements.define("server-rack-card", ServerRackCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "server-rack-card",
  name: "Server Rack",
  description: "Compact server rack status row with temperature, humidity, and fan toggles.",
  preview: true,
});
