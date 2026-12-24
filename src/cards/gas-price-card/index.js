// Gas Price card: shows current fuel prices from GasBuddy price sensors and the
// lowest price seen over a configurable recent window.

const GAS_PRICE_DEFAULT_DAYS = 7;
const GAS_PRICE_MAX_DAYS = 30;
const GAS_PRICE_HISTORY_REFRESH_MS = 10 * 60 * 1000;

const GAS_PRICE_FUELS = [
  { key: "regular", label: "Regular" },
  { key: "premium", label: "Premium" },
  { key: "diesel", label: "Diesel" },
];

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

function readNumber(value, fallback, name) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new Error(`${name} must be a number`);
  }
  return number;
}

function parseCurrency(unit) {
  const match = /^([A-Za-z]{3})(?:\/|$)/.exec(String(unit ?? "").trim());
  return match ? match[1].toUpperCase() : "USD";
}

function formatPrice(value, unit, locale) {
  const currency = parseCurrency(unit);
  const options = {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  };
  try {
    return new Intl.NumberFormat(locale || undefined, options).format(value);
  } catch {
    return new Intl.NumberFormat(locale || undefined, {
      ...options,
      currency: "USD",
    }).format(value);
  }
}

class GasPriceCard extends HTMLElement {
  static getStubConfig() {
    return {
      name: "",
      regular: "",
      premium: "",
      diesel: "",
      days: GAS_PRICE_DEFAULT_DAYS,
    };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "name", label: "Station name (optional)", selector: { text: {} } },
        {
          name: "regular",
          label: "Regular gas entity",
          selector: { entity: { domain: "sensor" } },
        },
        {
          name: "premium",
          label: "Premium gas entity",
          selector: { entity: { domain: "sensor" } },
        },
        {
          name: "diesel",
          label: "Diesel gas entity",
          selector: { entity: { domain: "sensor" } },
        },
        {
          name: "days",
          label: "Lowest price window (days)",
          selector: { number: { min: 1, max: 30, step: 1, mode: "box" } },
        },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._history = {};
    this._lastHistoryFetch = 0;
    this._historyFetchInFlight = false;
    this._historyRequestId = 0;
    this._render();
  }

  setConfig(config) {
    if (!config || typeof config !== "object") {
      throw new Error("Invalid configuration");
    }

    const fuelEntities = {};
    for (const fuel of GAS_PRICE_FUELS) {
      const value = config[fuel.key];
      if (value === undefined || value === null || value === "") {
        fuelEntities[fuel.key] = "";
        continue;
      }
      if (typeof value !== "string" || !value.trim()) {
        throw new Error(`${fuel.key} must be an entity ID`);
      }
      fuelEntities[fuel.key] = value.trim();
    }

    if (!GAS_PRICE_FUELS.some((fuel) => fuelEntities[fuel.key])) {
      throw new Error("at least one fuel entity is required");
    }

    const days = readNumber(config.days, GAS_PRICE_DEFAULT_DAYS, "days");
    if (!Number.isInteger(days) || days < 1 || days > GAS_PRICE_MAX_DAYS) {
      throw new Error(`days must be a whole number between 1 and ${GAS_PRICE_MAX_DAYS}`);
    }

    this._config = {
      name: config.name == null ? "" : String(config.name),
      regular: fuelEntities.regular,
      premium: fuelEntities.premium,
      diesel: fuelEntities.diesel,
      days,
    };
    this._history = {};
    this._lastHistoryFetch = 0;
    this._historyFetchInFlight = false;
    this._historyRequestId += 1;
    this._render();
    this._maybeFetchHistory();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
    this._maybeFetchHistory();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    this._render();
    this._maybeFetchHistory();
  }

  getCardSize() {
    return 3;
  }

  getGridOptions() {
    return {
      columns: 12,
      rows: 3,
      min_rows: 2,
    };
  }

  _configuredFuels() {
    if (!this._config) {
      return [];
    }
    return GAS_PRICE_FUELS.filter((fuel) => this._config[fuel.key]).map((fuel) => ({
      ...fuel,
      entityId: this._config[fuel.key],
    }));
  }

  _stateValue(entityId) {
    const stateObj = this._hass?.states?.[entityId];
    if (!stateObj) {
      return null;
    }
    const raw = String(stateObj.state ?? "").trim();
    if (!raw) {
      return null;
    }
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  }

  _lowestValue(entityId) {
    let lowest = Number.isFinite(this._history[entityId]) ? this._history[entityId] : null;
    const current = this._stateValue(entityId);
    if (current !== null && (lowest === null || current < lowest)) {
      lowest = current;
    }
    return lowest;
  }

  _minFromHistory(entries) {
    if (!Array.isArray(entries)) {
      return null;
    }
    let lowest = null;
    for (const entry of entries) {
      if (!entry) {
        continue;
      }
      const raw = entry.s !== undefined ? entry.s : entry.state;
      if (raw === undefined || raw === null) {
        continue;
      }
      const text = String(raw).trim();
      if (!text) {
        continue;
      }
      const value = Number(text);
      if (!Number.isFinite(value)) {
        continue;
      }
      if (lowest === null || value < lowest) {
        lowest = value;
      }
    }
    return lowest;
  }

  _maybeFetchHistory() {
    if (!this._config || !this._hass?.connection?.sendMessagePromise) {
      return;
    }
    if (this._historyFetchInFlight) {
      return;
    }
    if (
      this._lastHistoryFetch &&
      Date.now() - this._lastHistoryFetch < GAS_PRICE_HISTORY_REFRESH_MS
    ) {
      return;
    }
    const entityIds = this._configuredFuels()
      .map((fuel) => fuel.entityId)
      .filter((entityId) => this._hass.states?.[entityId]);
    if (entityIds.length === 0) {
      return;
    }
    this._fetchHistory(entityIds);
  }

  async _fetchHistory(entityIds) {
    const now = new Date();
    const startTime = new Date(
      now.getTime() - this._config.days * 24 * 60 * 60 * 1000
    );
    const requestId = ++this._historyRequestId;
    this._historyFetchInFlight = true;
    try {
      const result = await this._hass.connection.sendMessagePromise({
        type: "history/history_during_period",
        start_time: startTime.toISOString(),
        end_time: now.toISOString(),
        entity_ids: entityIds,
        include_start_time_state: true,
        significant_changes_only: false,
        no_attributes: true,
      });
      if (requestId !== this._historyRequestId) {
        return;
      }
      const history = {};
      if (result && typeof result === "object") {
        for (const entityId of entityIds) {
          const lowest = this._minFromHistory(result[entityId]);
          if (lowest !== null) {
            history[entityId] = lowest;
          }
        }
      }
      this._history = history;
      this._lastHistoryFetch = Date.now();
      this._render();
    } catch (error) {
      if (requestId !== this._historyRequestId) {
        return;
      }
      this._lastHistoryFetch = Date.now();
      console.error("Error fetching gas price history:", error);
    } finally {
      if (requestId === this._historyRequestId) {
        this._historyFetchInFlight = false;
      }
    }
  }

  _stationName(firstEntityId) {
    if (this._config?.name?.trim()) {
      return this._config.name.trim();
    }
    const friendly = this._hass?.states?.[firstEntityId]?.attributes?.friendly_name;
    if (typeof friendly === "string" && friendly.trim()) {
      return friendly.trim();
    }
    return firstEntityId || "";
  }

  _render() {
    if (!this.shadowRoot) {
      return;
    }
    if (!this._config) {
      this.shadowRoot.innerHTML = "";
      return;
    }

    const fuels = this._configuredFuels();
    const name = this._stationName(fuels[0]?.entityId);
    const days = this._config.days;
    const lowLabel = `${days}-day low`;
    const locale = this._hass?.locale?.language || this._hass?.language;

    const rows = fuels
      .map((fuel) => {
        const stateObj = this._hass?.states?.[fuel.entityId];
        const unit = stateObj?.attributes?.unit_of_measurement;
        const current = this._stateValue(fuel.entityId);
        const lowest = this._lowestValue(fuel.entityId);
        const currentText = current === null ? "—" : formatPrice(current, unit, locale);
        const lowText = lowest === null ? "—" : formatPrice(lowest, unit, locale);
        return `
          <div
            class="row"
            role="group"
            aria-label="${escapeHtml(`${fuel.label} price ${currentText}, ${lowLabel} ${lowText}`)}"
          >
            <span class="grade">${escapeHtml(fuel.label)}</span>
            <div class="prices">
              <span class="current">${escapeHtml(currentText)}</span>
              <div class="low">
                <span class="low-label">${escapeHtml(lowLabel)}</span>
                <span class="low-value">${escapeHtml(lowText)}</span>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          height: 100%;
        }
        ha-card {
          display: flex;
          flex-direction: column;
          height: 100%;
          box-sizing: border-box;
          padding: 12px 16px;
          border-radius: var(--ha-card-border-radius, 16px);
          background: var(--ha-card-background, var(--card-background-color, #fff));
          color: var(--primary-text-color, #212121);
        }
        .header {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .icon {
          flex: 0 0 auto;
          width: 22px;
          height: 22px;
          color: var(--primary-color, currentColor);
        }
        .name {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: 1rem;
          font-weight: 500;
          line-height: 1.2;
        }
        .rows {
          display: flex;
          flex: 1;
          flex-direction: column;
          justify-content: space-evenly;
          margin-top: 4px;
        }
        .row {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 12px;
          padding: 5px 0;
          border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
        }
        .row:first-child {
          border-top: none;
        }
        .grade {
          min-width: 0;
          font-size: 0.95rem;
          font-weight: 500;
        }
        .prices {
          display: flex;
          align-items: baseline;
          gap: 10px;
          min-width: 0;
        }
        .current {
          font-size: 1.35rem;
          font-weight: 700;
          line-height: 1.1;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .low {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          line-height: 1.15;
          color: var(--secondary-text-color, #727272);
          white-space: nowrap;
        }
        .low-label {
          font-size: 0.68rem;
        }
        .low-value {
          font-size: 0.85rem;
          font-weight: 500;
          color: var(--primary-text-color, #212121);
          font-variant-numeric: tabular-nums;
        }
      </style>
      <ha-card>
        <div class="header">
          <svg
            class="icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16" />
            <path d="M3 21h12" />
            <rect x="7" y="6" width="4" height="4" rx="1" />
            <path d="M14 10h2a2 2 0 0 1 2 2v6a2 2 0 0 0 4 0v-8l-2-3" />
          </svg>
          <span class="name">${escapeHtml(name)}</span>
        </div>
        <div class="rows">${rows}</div>
      </ha-card>
    `;
  }
}

customElements.define("gas-price-card", GasPriceCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "gas-price-card",
  name: "Gas Price",
  description:
    "Show regular, premium, and diesel prices from GasBuddy sensors with the recent low.",
  preview: true,
});
