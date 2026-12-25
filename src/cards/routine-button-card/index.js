// Routine / Script button card: centered icon button with timed run animation.

const DEFAULT_COLOR = "#7aa7ff";
const RUN_MS = 2000;

const DEFAULT_ICONS = {
  scene: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5l2 3M14 5l2 3M3 9h18"/>',
  script: '<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z"/><path d="M14 2v5h5"/><path d="m9 13 2 2 4-5"/>',
  default: '<path d="M8 5l10 7-10 7V5Z"/>',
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

class RoutineButtonCard extends HTMLElement {
  static getStubConfig() {
    return { entity: "", name: "", icon: "", color: DEFAULT_COLOR, show_name: true };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", label: "Entity", required: true, selector: { entity: { domain: ["script", "scene"] } } },
        { name: "name", label: "Name (optional)", selector: { text: {} } },
        { name: "icon", label: "Icon (optional)", selector: { icon: {} } },
        { name: "color", label: "Accent color", selector: { text: {} } },
        { name: "show_name", label: "Show name", selector: { boolean: {} } },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._running = false;
    this._runTimer = null;
    this._onClick = this._onClick.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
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
      color: typeof config.color === "string" && config.color.trim() ? config.color.trim() : DEFAULT_COLOR,
      show_name: config.show_name !== false,
    };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    // No state-driven visual; avoid re-rendering so the run animation isn't interrupted.
    if (!this.shadowRoot?.querySelector("ha-card")) this._render();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    if (!this.shadowRoot?.querySelector("ha-card")) this._render();
  }

  disconnectedCallback() {
    clearTimeout(this._runTimer);
    this._runTimer = null;
    this._running = false;
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return { columns: 6, rows: 2, min_rows: 1, min_columns: 2, max_rows: 4 };
  }

  _name() {
    if (this._config?.name) return this._config.name;
    const entity = this._config?.entity;
    if (!entity) return "Routine";
    const s = this._hass?.states?.[entity];
    return s?.attributes?.friendly_name || entity.split(".").slice(1).join(" ").replace(/_/g, " ") || "Routine";
  }

  _domain() {
    const entity = this._config?.entity || "";
    return entity.split(".")[0];
  }

  _iconInner() {
    const icon = typeof this._config?.icon === "string" ? this._config.icon.trim() : "";
    if (icon) {
      return `<ha-icon class="icon" icon="${escapeHtml(icon)}"></ha-icon>`;
    }
    const domain = this._domain();
    const path = DEFAULT_ICONS[domain] || DEFAULT_ICONS.default;
    return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${path}</svg>`;
  }

  _startRun() {
    this._running = true;
    this._render();
    clearTimeout(this._runTimer);
    this._runTimer = setTimeout(() => {
      this._running = false;
      this._runTimer = null;
      this._render();
    }, RUN_MS);
  }

  async _activate() {
    const entity = this._config?.entity;
    if (!entity || !this._hass) return;
    this._startRun();
    try {
      await this._hass.callService("homeassistant", "turn_on", { entity_id: entity });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Routine button action failed", err);
      this._running = false;
      clearTimeout(this._runTimer);
      this._runTimer = null;
      this._render();
    }
  }

  _onClick(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    this._activate();
  }

  _onKeyDown(ev) {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      this._activate();
    }
  }

  _render() {
    if (!this.shadowRoot) return;
    const config = this._config || {};
    const name = this._name();
    const showName = config.show_name !== false;
    const hasName = showName && name !== "";
    const color = config.color || DEFAULT_COLOR;
    const running = this._running;
    const label = name || config.entity || "Routine";

    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; height: 100%; }
        ha-card {
          --routine-accent: ${escapeHtml(color)};
          height: 100%;
          border-radius: var(--ha-card-border-radius, 16px);
          background: var(--ha-card-background, var(--card-background-color, #1c1c1c));
          color: var(--primary-text-color, #e1e1e1);
          box-sizing: border-box;
          overflow: hidden;
          position: relative;
          --ha-card-border-width: 0;
          --ha-card-border-color: transparent;
          border: 1px solid transparent;
        }
        ha-card.running {
          border-color: color-mix(in srgb, var(--routine-accent) 28%, transparent);
        }
        .run-border {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          z-index: 2;
          overflow: visible;
        }
        .run-border rect {
          fill: none;
          stroke: var(--routine-accent);
          stroke-width: 2.5;
          stroke-linecap: round;
          stroke-dasharray: 22 78;
          stroke-dashoffset: 100;
          vector-effect: non-scaling-stroke;
          animation: routine-border-run 1.4s linear infinite;
        }
        @keyframes routine-border-run {
          to { stroke-dashoffset: 0; }
        }
        .button {
          all: unset;
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          width: 100%;
          height: 100%;
          min-height: 56px;
          padding: 16px;
          cursor: pointer;
          position: relative;
          z-index: 1;
          border-radius: inherit;
          transition: background-color 120ms ease;
        }
        .button:hover {
          background: color-mix(in srgb, var(--primary-text-color, #fff) 4%, transparent);
        }
        .button:focus-visible {
          outline: 2px solid var(--primary-color, #4ea1ff);
          outline-offset: -2px;
        }
        .button.running {
          background: color-mix(in srgb, var(--routine-accent) 10%, transparent);
        }
        .icon-wrap {
          width: 44px;
          height: 44px;
          border-radius: 14px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: color-mix(in srgb, var(--routine-accent) 14%, transparent);
          color: color-mix(in srgb, var(--routine-accent) 82%, #cfcfcf);
          flex: 0 0 auto;
        }
        .button.running .icon-wrap {
          background: color-mix(in srgb, var(--routine-accent) 22%, transparent);
          color: color-mix(in srgb, var(--routine-accent) 92%, #ffffff);
        }
        .icon {
          width: 22px;
          height: 22px;
          display: block;
          --mdc-icon-size: 22px;
          stroke: currentColor;
          stroke-width: 1.8;
          stroke-linecap: round;
          stroke-linejoin: round;
          fill: none;
        }
        .name {
          font-size: 14px;
          font-weight: 600;
          color: var(--primary-text-color, #e3e3e3);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100%;
          text-align: center;
          line-height: 1.2;
          letter-spacing: 0.01em;
        }
        .empty {
          padding: 14px 16px;
          color: var(--secondary-text-color, #9b9b9b);
          font-size: 13px;
        }
      </style>
      <ha-card class="${running ? "running" : ""}">
        ${running ? `
          <svg class="run-border" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <rect x="1" y="1" width="98" height="98" rx="6" ry="6" pathLength="100" />
          </svg>
        ` : ""}
        ${!config.entity ? `
          <div class="empty">Select a script or scene.</div>
        ` : `
          <button class="button ${running ? "running" : ""}" type="button" aria-label="${escapeHtml(label)}">
            <span class="icon-wrap">${this._iconInner()}</span>
            ${hasName ? `<span class="name">${escapeHtml(name)}</span>` : ""}
          </button>
        `}
      </ha-card>
    `;

    const btn = this.shadowRoot.querySelector(".button");
    if (btn) {
      btn.addEventListener("click", this._onClick);
      btn.addEventListener("keydown", this._onKeyDown);
    }
  }
}

customElements.define("routine-button-card", RoutineButtonCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "routine-button-card",
  name: "Routine Button",
  description: "Centered button for scripts and scenes with a run animation.",
  preview: true,
});
