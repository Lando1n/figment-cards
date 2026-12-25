// Uptime Timeline card: shows a binary sensor's recent on/off history as a
// timeline bar. Intended for website health checks and similar binary sensors.

const DEFAULT_HOURS = 24;
const MIN_HOURS = 1;
const MAX_HOURS = 168;
const HISTORY_REFRESH_MS = 5 * 60 * 1000;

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

function normalizeState(raw) {
  const state = String(raw ?? "").trim().toLowerCase();
  if (state === "on") return "on";
  if (state === "off") return "off";
  if (state === "unavailable" || state === "unknown" || state === "") return "unknown";
  return "unknown";
}

function stateLabel(status) {
  if (status === "on") return "Online";
  if (status === "off") return "Offline";
  return "Unavailable";
}

function statusClass(status) {
  if (status === "on") return "up";
  if (status === "off") return "down";
  return "unknown";
}

function parseHistoryTime(entry) {
  if (!entry || typeof entry !== "object") return null;
  const raw = entry.lu ?? entry.last_updated ?? entry.lc ?? entry.last_changed;
  if (raw === undefined || raw === null || raw === "") return null;
  const value = typeof raw === "number" ? raw * 1000 : Date.parse(String(raw));
  return Number.isFinite(value) ? value : null;
}

function parseHistoryState(entry) {
  if (!entry || typeof entry !== "object") return "unknown";
  const raw = entry.s !== undefined ? entry.s : entry.state;
  return normalizeState(raw);
}

function buildSegments(historyEntries, startMs, endMs) {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return [];
  }

  const points = [];
  if (Array.isArray(historyEntries)) {
    for (const entry of historyEntries) {
      const time = parseHistoryTime(entry);
      if (time === null) continue;
      points.push({ time, status: parseHistoryState(entry) });
    }
  }
  points.sort((a, b) => a.time - b.time);

  let currentStatus = "unknown";
  for (const point of points) {
    if (point.time <= startMs) {
      currentStatus = point.status;
    } else {
      break;
    }
  }

  const segments = [];
  let cursor = startMs;
  for (const point of points) {
    if (point.time <= startMs) continue;
    if (point.time >= endMs) break;
    if (point.time > cursor) {
      segments.push({ status: currentStatus, duration: point.time - cursor });
      cursor = point.time;
    }
    currentStatus = point.status;
  }
  if (cursor < endMs) {
    segments.push({ status: currentStatus, duration: endMs - cursor });
  }

  const merged = [];
  for (const seg of segments) {
    if (!seg.duration || seg.duration <= 0) continue;
    const last = merged[merged.length - 1];
    if (last && last.status === seg.status) {
      last.duration += seg.duration;
    } else {
      merged.push({ status: seg.status, duration: seg.duration });
    }
  }
  return merged;
}

function summarizeSegments(segments) {
  let onMs = 0;
  let offMs = 0;
  let unknownMs = 0;
  let outages = 0;
  let previousStatus = null;

  for (const seg of segments) {
    if (seg.status === "on") onMs += seg.duration;
    else if (seg.status === "off") offMs += seg.duration;
    else unknownMs += seg.duration;

    if (seg.status === "off" && previousStatus !== "off") {
      outages += 1;
    }
    previousStatus = seg.status;
  }

  const knownMs = onMs + offMs;
  const totalMs = knownMs + unknownMs;
  const uptimePct = knownMs > 0 ? (onMs / knownMs) * 100 : null;
  return { onMs, offMs, unknownMs, knownMs, totalMs, uptimePct, outages };
}

function formatPercent(value) {
  if (!Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 10) / 10;
  if (Number.isInteger(rounded)) return `${rounded.toFixed(0)}%`;
  return `${rounded.toFixed(1)}%`;
}

class UptimeTimelineCard extends HTMLElement {
  static getStubConfig() {
    return {
      entity: "binary_sensor.website",
      name: "",
      hours: DEFAULT_HOURS,
    };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: "entity",
          label: "Binary sensor",
          required: true,
          selector: { entity: { domain: "binary_sensor" } },
        },
        { name: "name", label: "Name (optional)", selector: { text: {} } },
        {
          name: "hours",
          label: "History window (hours)",
          selector: { number: { min: MIN_HOURS, max: MAX_HOURS, step: 1, mode: "box" } },
        },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._history = null;
    this._lastHistoryFetch = 0;
    this._historyFetchInFlight = false;
    this._historyRequestId = 0;
    this._timer = null;
    this._render();
  }

  setConfig(config) {
    if (!config || typeof config !== "object") {
      throw new Error("Invalid configuration");
    }
    const entity = typeof config.entity === "string" ? config.entity.trim() : "";
    if (config.entity !== undefined && config.entity !== null && config.entity !== "" && !entity) {
      throw new Error("entity must be a binary_sensor entity ID");
    }

    const hours = Math.round(readNumber(config.hours, DEFAULT_HOURS, "hours"));
    if (!Number.isInteger(hours) || hours < MIN_HOURS || hours > MAX_HOURS) {
      throw new Error(`hours must be a whole number between ${MIN_HOURS} and ${MAX_HOURS}`);
    }

    const entityChanged = this._config?.entity !== entity;
    const hoursChanged = this._config?.hours !== hours;
    this._config = {
      entity,
      name: config.name == null ? "" : String(config.name),
      hours,
    };

    if (entityChanged || hoursChanged) {
      this._history = null;
      this._lastHistoryFetch = 0;
      this._historyRequestId += 1;
      this._historyFetchInFlight = false;
    }

    this._render();
    this._maybeFetchHistory(true);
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
    this._startTimer();
    this._render();
    this._maybeFetchHistory();
  }

  disconnectedCallback() {
    this._stopTimer();
  }

  _startTimer() {
    if (this._timer) return;
    this._timer = setInterval(() => {
      this._maybeFetchHistory();
    }, HISTORY_REFRESH_MS);
  }

  _stopTimer() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return {
      columns: 12,
      rows: 2,
      min_rows: 2,
    };
  }

  _name() {
    const configured = this._config?.name?.trim();
    if (configured) return configured;
    const entityId = this._config?.entity || "";
    const friendly = this._hass?.states?.[entityId]?.attributes?.friendly_name;
    if (typeof friendly === "string" && friendly.trim()) return friendly.trim();
    return entityId || "Uptime timeline";
  }

  _currentStatus() {
    const entityId = this._config?.entity || "";
    const stateObj = this._hass?.states?.[entityId];
    if (stateObj) {
      return normalizeState(stateObj.state);
    }
    if (!this._hass || !entityId) {
      return "on";
    }
    return "unknown";
  }

  _demoSegments() {
    return [
      { status: "on", duration: 42 },
      { status: "off", duration: 1.2 },
      { status: "on", duration: 18 },
      { status: "off", duration: 0.6 },
      { status: "on", duration: 38.2 },
    ];
  }

  _maybeFetchHistory(force = false) {
    if (!this._config?.entity || !this._hass?.connection?.sendMessagePromise) {
      return;
    }
    if (this._historyFetchInFlight) {
      return;
    }
    const now = Date.now();
    if (!force && this._lastHistoryFetch && now - this._lastHistoryFetch < HISTORY_REFRESH_MS) {
      return;
    }
    this._fetchHistory();
  }

  async _fetchHistory() {
    const entityId = this._config?.entity;
    if (!entityId) return;
    const now = new Date();
    const startTime = new Date(now.getTime() - this._config.hours * 60 * 60 * 1000);
    const requestId = ++this._historyRequestId;
    this._historyFetchInFlight = true;
    try {
      const result = await this._hass.connection.sendMessagePromise({
        type: "history/history_during_period",
        start_time: startTime.toISOString(),
        end_time: now.toISOString(),
        entity_ids: [entityId],
        include_start_time_state: true,
        significant_changes_only: false,
        no_attributes: true,
      });
      if (requestId !== this._historyRequestId) {
        return;
      }
      const entries = result && typeof result === "object" ? result[entityId] : null;
      this._history = Array.isArray(entries) ? entries : [];
      this._lastHistoryFetch = Date.now();
      this._render();
    } catch (error) {
      if (requestId !== this._historyRequestId) {
        return;
      }
      this._lastHistoryFetch = Date.now();
      console.error("Error fetching uptime timeline history:", error);
      this._render();
    } finally {
      if (requestId === this._historyRequestId) {
        this._historyFetchInFlight = false;
      }
    }
  }

  _render() {
    if (!this.shadowRoot) return;

    const entityId = this._config?.entity || "";
    const name = this._name();
    const hours = this._config?.hours ?? DEFAULT_HOURS;
    const current = this._currentStatus();
    const statusCls = statusClass(current);
    const statusText = stateLabel(current);

    const nowMs = Date.now();
    const startMs = nowMs - hours * 60 * 60 * 1000;
    let segments;
    let isDemo = false;

    if (Array.isArray(this._history)) {
      segments = buildSegments(this._history, startMs, nowMs);
      if (segments.length === 0) {
        segments = [{ status: current, duration: Math.max(1, nowMs - startMs) }];
      }
    } else if (!this._hass || !entityId) {
      segments = this._demoSegments();
      isDemo = true;
    } else {
      segments = [{ status: current, duration: Math.max(1, nowMs - startMs) }];
    }

    const summary = summarizeSegments(segments);
    const uptimeText = formatPercent(summary.uptimePct);
    const uptimeClass = summary.uptimePct === null ? "neutral" : summary.uptimePct < 95 ? "bad" : "good";
    const windowLabel = `${hours}h`;

    const segmentsHtml = segments
      .map((seg) => {
        const cls = seg.status === "on" ? "on" : seg.status === "off" ? "off" : "na";
        const flex = Math.max(seg.duration, 0.001);
        return `<div class="seg ${cls}" style="flex:${flex}" title="${escapeHtml(stateLabel(seg.status))}"></div>`;
      })
      .join("");

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          height: 100%;
        }
        ha-card {
          --status-color: var(--disabled-text-color, #9e9e9e);
          display: flex;
          flex-direction: column;
          height: 100%;
          box-sizing: border-box;
          padding: 12px 14px;
          border-radius: var(--ha-card-border-radius, 16px);
          border: 1px solid
            color-mix(
              in srgb,
              var(--status-color) 22%,
              var(--divider-color, rgba(127, 127, 127, 0.24))
            );
          background: color-mix(
            in srgb,
            var(--status-color) 6%,
            var(--ha-card-background, var(--card-background-color, #fff))
          );
          color: var(--primary-text-color, #212121);
          overflow: hidden;
        }
        ha-card[data-status="up"] { --status-color: var(--success-color, #43a047); }
        ha-card[data-status="down"] { --status-color: var(--error-color, #db4437); }
        .card {
          display: flex;
          flex: 1;
          flex-direction: column;
          gap: 10px;
          min-width: 0;
          justify-content: center;
        }
        .header {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .badge {
          display: flex;
          flex: 0 0 auto;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          border-radius: 10px;
          background: color-mix(
            in srgb,
            var(--primary-color, #03a9f4) 16%,
            transparent
          );
          color: var(--primary-color, #03a9f4);
        }
        .badge svg {
          width: 20px;
          height: 20px;
          display: block;
        }
        .name {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: 1.05rem;
          font-weight: 600;
          line-height: 1.2;
          letter-spacing: -0.01em;
        }
        .status {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          margin-left: auto;
          padding: 3px 8px;
          border-radius: 999px;
          background: color-mix(in srgb, var(--status-color) 14%, transparent);
          color: var(--status-color);
          font-size: 0.74rem;
          font-weight: 600;
          line-height: 1.2;
          white-space: nowrap;
          flex: 0 0 auto;
        }
        .dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: currentColor;
        }
        .timeline {
          display: flex;
          width: 100%;
          height: 24px;
          border-radius: 999px;
          overflow: hidden;
          background: color-mix(
            in srgb,
            var(--disabled-text-color, #9e9e9e) 20%,
            transparent
          );
          box-shadow: inset 0 0 0 1px
            color-mix(
              in srgb,
              var(--divider-color, rgba(127, 127, 127, 0.24)) 60%,
              transparent
            );
          gap: 2px;
        }
        .seg {
          height: 100%;
          min-width: 0;
        }
        .seg.on { background: var(--success-color, #43a047); }
        .seg.off { background: var(--error-color, #db4437); }
        .seg.na { background: var(--disabled-text-color, #9e9e9e); opacity: 0.55; }
        .meta {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 10px;
          color: var(--secondary-text-color, #727272);
          font-size: 0.76rem;
          font-weight: 500;
          line-height: 1.2;
        }
        .uptime strong {
          margin-left: 4px;
          font-size: 0.88rem;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }
        .uptime.good strong { color: var(--success-color, #43a047); }
        .uptime.bad strong { color: var(--error-color, #db4437); }
        .uptime.neutral strong { color: var(--secondary-text-color, #727272); }
        .window {
          flex: 0 0 auto;
          font-variant-numeric: tabular-nums;
        }
      </style>
      <ha-card data-status="${statusCls}">
        <div
          class="card"
          data-entity="${escapeHtml(entityId)}"
          data-hours="${escapeHtml(String(hours))}"
          data-demo="${isDemo ? "true" : "false"}"
        >
          <div class="header">
            <span class="badge" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false">
                <circle cx="12" cy="12" r="9"/>
                <path d="M3 12h4l2-4 3 8 2-4h7"/>
              </svg>
            </span>
            <span class="name" title="${escapeHtml(name)}">${escapeHtml(name)}</span>
            <span class="status ${statusCls}"><span class="dot" aria-hidden="true"></span><span>${escapeHtml(statusText)}</span></span>
          </div>
          <div class="timeline" role="img" aria-label="Uptime timeline for the last ${escapeHtml(String(hours))} hours">${segmentsHtml}</div>
          <div class="meta">
            <span class="uptime ${uptimeClass}">Uptime <strong>${escapeHtml(uptimeText)}</strong></span>
            <span class="window">${escapeHtml(windowLabel)}</span>
          </div>
        </div>
      </ha-card>
    `;
  }
}

customElements.define("uptime-timeline-card", UptimeTimelineCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "uptime-timeline-card",
  name: "Uptime Timeline",
  description: "Timeline showing a binary sensor's on/off history over a configurable window.",
  preview: true,
});
