// Server Rack card: compact single-row status card for a server rack.
// Shows a name, temperature, humidity, and top/bottom fan toggle buttons.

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
    <svg class="fan-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 12c2.2-2.2 5.5-2.2 6.8-.9 1.3 1.3.4 3.6-2 4.4-1.5.5-3.3.2-4.8-1.2"/>
      <path d="M12 12c-2.2 2.2-5.5 2.2-6.8.9-1.3-1.3-.4-3.6 2-4.4 1.5-.5 3.3-.2 4.8 1.2"/>
      <path d="M12 12c2.2 2.2 2.2 5.5.9 6.8-1.3 1.3-3.6.4-4.4-2-.5-1.5-.2-3.3 1.2-4.8"/>
      <path d="M12 12c-2.2-2.2-2.2-5.5-.9-6.8 1.3-1.3 3.6-.4 4.4 2 .5 1.5.2 3.3-1.2 4.8"/>
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>
    </svg>
  `;
}

function fanArrowIcon(direction) {
  const paths = direction === "up"
    ? '<path d="M12 19V5"/><path d="M6.5 10.5 12 5l5.5 5.5"/>'
    : '<path d="M12 5v14"/><path d="M6.5 13.5 12 19l5.5-5.5"/>';
  return `
    <svg class="fan-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      ${paths}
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
          label: "Top fan entity",
          required: true,
          selector: { entity: { domain: ["switch", "fan", "input_boolean"] } },
        },
        { name: "fan1_name", label: "Top fan name (optional)", selector: { text: {} } },
        {
          name: "fan2_entity",
          label: "Bottom fan entity",
          required: true,
          selector: { entity: { domain: ["switch", "fan", "input_boolean"] } },
        },
        { name: "fan2_name", label: "Bottom fan name (optional)", selector: { text: {} } },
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
    if (!stateObj) return { raw: "", unit: "", unavailable: true };
    const raw = String(stateObj.state ?? "").trim();
    if (!raw || raw === "unknown" || raw === "unavailable") {
      return { raw: "", unit: "", unavailable: true };
    }
    const unit = String(stateObj.attributes?.unit_of_measurement ?? "").trim();
    return { raw, unit, unavailable: false };
  }

  _formatSensor(info) {
    if (info.unavailable) {
      return "Unavailable";
    }
    const unit = info.unit ? `<span class="unit"> ${escapeHtml(info.unit)}</span>` : "";
    return `${escapeHtml(info.raw)}${unit}`;
  }

  _fanState(entityId) {
    const stateObj = this._stateObj(entityId);
    if (!stateObj) return { on: false, unavailable: true };
    const raw = String(stateObj.state ?? "").trim().toLowerCase();
    if (!raw || raw === "unknown" || raw === "unavailable") {
      return { on: false, unavailable: true };
    }
    return { on: !OFF_STATES.has(raw), unavailable: false };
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
    const fan1Label = this._config.fan1_name ? `${this._config.fan1_name} (Top fan)` : "Top fan";
    const fan2Label = this._config.fan2_name ? `${this._config.fan2_name} (Bottom fan)` : "Bottom fan";
    const tempAria = temp.unavailable ? "Unavailable" : `${temp.raw} ${temp.unit}`.trim();
    const humAria = hum.unavailable ? "Unavailable" : `${hum.raw} ${hum.unit}`.trim();

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          height: 100%;
        }
        ha-card {
          display: flex;
          align-items: center;
          height: 100%;
          box-sizing: border-box;
          padding: 12px 14px;
          overflow: hidden;
          border-radius: var(--ha-card-border-radius, 16px);
          --ha-card-border-width: 0;
          --ha-card-border-color: transparent;
          border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.22));
          border: 1px solid color-mix(in srgb, var(--primary-text-color, #fff) 8%, transparent);
          background: var(--ha-card-background, var(--card-background-color, #fff));
          background: linear-gradient(
            135deg,
            color-mix(in srgb, #ff8a4c 8%, var(--ha-card-background, var(--card-background-color, #fff))),
            var(--ha-card-background, var(--card-background-color, #fff)) 42%,
            color-mix(in srgb, #4fc3f7 8%, var(--ha-card-background, var(--card-background-color, #fff)))
          );
          color: var(--primary-text-color, #212121);
          container-type: inline-size;
        }
        .rack-card {
          display: flex;
          align-items: center;
          width: 100%;
          min-width: 0;
        }
        .cell-name {
          display: flex;
          align-items: center;
          gap: 8px;
          flex: 0 1 auto;
          min-width: 0;
          max-width: 190px;
        }
        .name-icon {
          width: 30px;
          height: 30px;
          border-radius: 9px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
          background: color-mix(in srgb, var(--primary-color, #03a9f4) 16%, transparent);
          color: var(--primary-color, #03a9f4);
        }
        .name-icon-svg {
          width: 18px;
          height: 18px;
          display: block;
        }
        .name {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: 1rem;
          font-weight: 600;
          line-height: 1.2;
          letter-spacing: -0.01em;
        }
        .divider {
          display: none;
          flex: 0 0 1px;
          width: 1px;
          height: 44px;
          background: color-mix(in srgb, var(--divider-color, rgba(127, 127, 127, 0.24)) 70%, transparent);
        }
        .metric {
          display: flex;
          align-items: center;
          gap: 8px;
          flex: 0 0 auto;
          min-width: 0;
          margin-left: 14px;
        }
        .metric-temp {
          --metric-accent: #ff8a4c;
        }
        .metric-hum {
          --metric-accent: #4fc3f7;
        }
        .metric-icon-wrap {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
          color: var(--metric-accent, var(--primary-color, #03a9f4));
        }
        .metric-icon {
          width: 22px;
          height: 22px;
          display: block;
        }
        .metric.unavailable .metric-icon-wrap {
          opacity: 0.5;
        }
        .metric-value {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          color: var(--primary-text-color, #212121);
          font-size: 1.25rem;
          font-weight: 700;
          line-height: 1;
          letter-spacing: -0.03em;
          font-variant-numeric: tabular-nums;
        }
        .metric-value.unavailable {
          font-size: 0.95rem;
          font-weight: 600;
          letter-spacing: normal;
          color: var(--secondary-text-color, #727272);
        }
        .unit {
          font-size: 0.58em;
          font-weight: 700;
          letter-spacing: normal;
          color: var(--secondary-text-color, #727272);
        }
        .cell-fans {
          display: flex;
          align-items: center;
          gap: 8px;
          flex: 0 0 auto;
          margin-left: auto;
        }
        .fan-btn {
          position: relative;
          appearance: none;
          box-sizing: border-box;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 56px;
          height: 50px;
          padding: 0;
          border-radius: 12px;
          border: 1px solid rgba(127, 127, 127, 0.2);
          border: 1px solid color-mix(in srgb, var(--primary-text-color, #fff) 10%, transparent);
          background: color-mix(in srgb, var(--primary-text-color, #fff) 4%, transparent);
          color: var(--secondary-text-color, #9b9b9b);
          font: inherit;
          cursor: pointer;
          transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
        }
        .fan-btn:hover:not(:disabled) {
          background: color-mix(in srgb, var(--primary-text-color, #fff) 7%, transparent);
        }
        .fan-btn:focus-visible {
          outline: 2px solid var(--primary-color, #03a9f4);
          outline-offset: 2px;
        }
        .fan-btn.on {
          background: color-mix(in srgb, var(--primary-color, #03a9f4) 16%, transparent);
          border-color: color-mix(in srgb, var(--primary-color, #03a9f4) 42%, transparent);
          color: color-mix(in srgb, var(--primary-color, #03a9f4) 72%, #fff);
        }
        .fan-btn.unavailable {
          border-style: dashed;
          border-color: color-mix(in srgb, var(--disabled-text-color, #9e9e9e) 28%, transparent);
          background: color-mix(in srgb, var(--primary-text-color, #fff) 2%, transparent);
          color: var(--disabled-text-color, #9e9e9e);
          cursor: default;
        }
        .fan-icon {
          width: 30px;
          height: 30px;
          display: block;
          transform: translate(-2px, 2px);
        }
        .fan-arrow {
          position: absolute;
          top: 6px;
          right: 7px;
          width: 11px;
          height: 11px;
          display: block;
        }

        @container (min-width: 650px) {
          .cell-name {
            flex: 0 0 162px;
            gap: 10px;
            max-width: none;
          }
          .name-icon {
            width: 32px;
            height: 32px;
            border-radius: 10px;
          }
          .name-icon-svg {
            width: 20px;
            height: 20px;
          }
          .name {
            font-size: 1.05rem;
          }
          .divider {
            display: block;
            margin: 0 18px;
          }
          .cell-name + .divider {
            margin-left: 0;
          }
          .divider-fans {
            margin-left: auto;
            margin-right: 17px;
          }
          .metric {
            display: flex;
            flex-direction: row;
            align-items: center;
            gap: 10px;
            min-height: 0;
            margin-left: 0;
          }
          .metric-icon {
            width: 32px;
            height: 32px;
          }
          .metric-value {
            font-size: 1.875rem;
            letter-spacing: -0.035em;
          }
          .metric-value.unavailable {
            font-size: 0.9rem;
            line-height: 30px;
          }
          .unit {
            font-size: 0.5em;
          }
          .cell-fans {
            margin-left: 0;
            gap: 8px;
          }
          .fan-btn {
            width: 72px;
            height: 54px;
            border-radius: 13px;
          }
          .fan-icon {
            width: 48px;
            height: 48px;
            transform: translate(-3px, 2px);
          }
          .fan-arrow {
            top: 8px;
            right: 9px;
            width: 13px;
            height: 13px;
          }
        }

        @container (max-width: 490px) {
          ha-card {
            padding: 8px;
          }
          .cell-name {
            max-width: 132px;
            gap: 0;
          }
          .name-icon {
            display: none;
          }
          .name {
            font-size: 0.76rem;
          }
          .metric {
            gap: 5px;
            margin-left: 10px;
          }
          .metric-icon {
            width: 20px;
            height: 20px;
          }
          .metric-value {
            font-size: 1.125rem;
            letter-spacing: -0.02em;
          }
          .metric-value.unavailable {
            font-size: 0.72rem;
          }
          .unit {
            font-size: 0.58em;
          }
          .cell-fans {
            gap: 4px;
            margin-left: auto;
          }
          .fan-btn {
            width: 46px;
            height: 46px;
            border-radius: 11px;
          }
          .fan-icon {
            width: 34px;
            height: 34px;
            transform: translate(-2px, 1.5px);
          }
          .fan-arrow {
            top: 6px;
            right: 5px;
            width: 11px;
            height: 11px;
          }
        }
      </style>
      <ha-card>
        <div class="rack-card">
          <div class="cell cell-name">
            <div class="name-icon" aria-hidden="true">${rackIcon()}</div>
            <div class="name" title="${escapeHtml(name)}">${escapeHtml(name)}</div>
          </div>
          <div class="divider" aria-hidden="true"></div>
          <div class="metric metric-temp${temp.unavailable ? " unavailable" : ""}" aria-label="Temperature ${escapeHtml(tempAria)}">
            <span class="metric-icon-wrap" aria-hidden="true">${temperatureIcon()}</span>
            <div class="metric-value${temp.unavailable ? " unavailable" : ""}">${this._formatSensor(temp)}</div>
          </div>
          <div class="divider" aria-hidden="true"></div>
          <div class="metric metric-hum${hum.unavailable ? " unavailable" : ""}" aria-label="Humidity ${escapeHtml(humAria)}">
            <span class="metric-icon-wrap" aria-hidden="true">${humidityIcon()}</span>
            <div class="metric-value${hum.unavailable ? " unavailable" : ""}">${this._formatSensor(hum)}</div>
          </div>
          <div class="divider divider-fans" aria-hidden="true"></div>
          <div class="cell cell-fans">
            <button
              class="fan-btn ${fan1.on ? "on" : ""} ${fan1.unavailable ? "unavailable" : ""}"
              type="button"
              data-fan-entity="${escapeHtml(this._config.fan1_entity)}"
              aria-label="${escapeHtml(fan1Label)}"
              title="${escapeHtml(fan1Label)}"
              aria-pressed="${fan1.on ? "true" : "false"}"
              ${fan1.unavailable ? "disabled" : ""}
            >
              ${fanIcon()}
              ${fanArrowIcon("up")}
            </button>
            <button
              class="fan-btn ${fan2.on ? "on" : ""} ${fan2.unavailable ? "unavailable" : ""}"
              type="button"
              data-fan-entity="${escapeHtml(this._config.fan2_entity)}"
              aria-label="${escapeHtml(fan2Label)}"
              title="${escapeHtml(fan2Label)}"
              aria-pressed="${fan2.on ? "true" : "false"}"
              ${fan2.unavailable ? "disabled" : ""}
            >
              ${fanIcon()}
              ${fanArrowIcon("down")}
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
  description: "Compact server rack status row with temperature, humidity, and top/bottom fan toggles.",
  preview: true,
});
