// Task List card: shows open tasks from a Home Assistant todo entity with
// circular complete controls, due dates, and an undo placeholder bar.

const TASK_LIST_UNDO_MS = 5000;
const TASK_LIST_HEADER_HEIGHT = 54;
const TASK_LIST_FOOTER_HEIGHT = 20;
const TASK_LIST_ROW_HEIGHT = 50;
const TASK_LIST_UPDATE_FEATURE = 4;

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

const ICONS = {
  check: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path d="m5 12.5 4.2 4.2L19 7" />
    </svg>`,
  calendar: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </svg>`,
  repeat: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path d="m17 2 4 4-4 4" />
      <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
      <path d="m7 22-4-4 4-4" />
      <path d="M21 13v1a4 4 0 0 1-4 4H3" />
    </svg>`,
  undo: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </svg>`,
  alert: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.4v5.4M12 16.4h.01" />
    </svg>`,
  list: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path d="m3 6.4 1.7 1.7 3-3.2" />
      <path d="m3 16.2 1.7 1.7 3-3.2" />
      <path d="M11.5 7h9.5M11.5 12h9.5M11.5 17h9.5" />
    </svg>`,
};

function localDate(year, month, day) {
  return new Date(year, month - 1, day);
}

function dateOffset(days) {
  const now = new Date();
  const date = localDate(now.getFullYear(), now.getMonth() + 1, now.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseDueDate(value) {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const text = String(value).trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (dateOnly) {
    return localDate(Number(dateOnly[1]), Number(dateOnly[2]), Number(dateOnly[3]));
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function demoItems() {
  return [
    { uid: "demo-1", summary: "Pay water bill", status: "needs_action", due: dateOffset(-3), is_recurring: true },
    { uid: "demo-2", summary: "Book dentist appointment", status: "needs_action", due: dateOffset(0) },
    { uid: "demo-3", summary: "Buy birthday gift for Maya", status: "needs_action", due: dateOffset(1) },
    { uid: "demo-4", summary: "Renew car registration", status: "needs_action", due: dateOffset(3), is_recurring: true },
    { uid: "demo-5", summary: "Clean out garage", status: "needs_action", due: dateOffset(5) },
    { uid: "demo-6", summary: "Schedule furnace service", status: "needs_action", due: dateOffset(7), is_recurring: true },
    { uid: "demo-7", summary: "Pick up dry cleaning", status: "needs_action", due: dateOffset(9) },
    { uid: "demo-8", summary: "Return library books", status: "needs_action", due: dateOffset(10) },
  ].map((item) => ({ ...item }));
}

class TaskListCard extends HTMLElement {
  static getStubConfig() {
    return { entity: "todo.tasks", name: "Tasks" };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: "entity",
          label: "To-do list entity",
          required: true,
          selector: { entity: { domain: "todo" } },
        },
        { name: "name", label: "Name (optional)", selector: { text: {} } },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._preview = false;
    this._items = null;
    this._pendingUndos = [];
    this._unsub = null;
    this._subEntity = null;
    this._subscribingEntity = null;
    this._fetchInFlightEntity = null;
    this._listFetchedEntity = null;
    this._loadError = false;
    this._dataGeneration = 0;
    this._resizeObserver = null;
    this._hostHeight = 0;
    this._onClick = this._onClick.bind(this);
    this._render();
  }

  set preview(value) {
    this._preview = !!value;
    this._render();
  }

  get preview() {
    return this._preview;
  }

  setConfig(config) {
    if (!config || typeof config !== "object") {
      throw new Error("Invalid configuration");
    }
    const entity = typeof config.entity === "string" ? config.entity.trim() : "";
    if (!entity) {
      throw new Error("entity is required");
    }
    if (!entity.startsWith("todo.")) {
      throw new Error("entity must be a todo entity");
    }
    const previousEntity = this._config?.entity || "";
    this._config = {
      entity,
      name: config.name == null ? "" : String(config.name),
    };
    if (previousEntity && previousEntity !== entity) {
      this._resetDataSource();
      this._clearPendingUndos();
    }
    this._render();
    this._ensureDataSource();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
    this._ensureDataSource();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    this._render();
    this.shadowRoot?.addEventListener("click", this._onClick);
    this._observeHeight();
    this._ensureDataSource();
  }

  disconnectedCallback() {
    this.shadowRoot?.removeEventListener("click", this._onClick);
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    this._resetDataSource();
    this._clearPendingUndos();
  }

  getCardSize() {
    return 4;
  }

  getGridOptions() {
    return {
      columns: 12,
      rows: 4,
      min_rows: 2,
    };
  }

  _observeHeight() {
    this._updateHeight(this.clientHeight);
    if (this._resizeObserver || typeof ResizeObserver === "undefined") {
      return;
    }
    this._resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      this._updateHeight(entry?.contentRect?.height ?? this.clientHeight);
    });
    this._resizeObserver.observe(this);
  }

  _updateHeight(height) {
    if (!height || height <= 0) {
      return;
    }
    const mode = height <= 88 ? "short" : height < 168 ? "medium" : "tall";
    const changed = Math.abs(height - this._hostHeight) >= 1;
    this._hostHeight = height;
    if (this.dataset.height !== mode) {
      this.dataset.height = mode;
    }
    if (changed) {
      this._render();
    }
  }

  _visibleCapacity(totalSlots) {
    const height = this._hostHeight || this.clientHeight || 0;
    if (!height) {
      return 3;
    }
    let capacity = Math.floor((height - TASK_LIST_HEADER_HEIGHT) / TASK_LIST_ROW_HEIGHT);
    if (capacity < totalSlots) {
      capacity = Math.floor(
        (height - TASK_LIST_HEADER_HEIGHT - TASK_LIST_FOOTER_HEIGHT) / TASK_LIST_ROW_HEIGHT
      );
    }
    return Math.max(1, capacity);
  }

  _resetDataSource() {
    this._dataGeneration += 1;
    if (typeof this._unsub === "function") {
      try {
        this._unsub();
      } catch {
        // Ignore unsubscribe failures during teardown.
      }
    }
    this._unsub = null;
    this._subEntity = null;
    this._subscribingEntity = null;
    this._fetchInFlightEntity = null;
    this._listFetchedEntity = null;
    this._items = null;
    this._loadError = false;
  }

  _clearPendingUndos() {
    for (const pending of this._pendingUndos) {
      if (pending.timer) {
        clearTimeout(pending.timer);
      }
    }
    this._pendingUndos = [];
  }

  _ensureDataSource() {
    const entity = this._config?.entity;
    if (!entity || this._preview || !this._hass) {
      return;
    }
    if (this._subEntity === entity && this._unsub) {
      return;
    }
    if (this._subscribingEntity === entity || this._fetchInFlightEntity === entity) {
      return;
    }
    if (this._listFetchedEntity === entity) {
      return;
    }

    const generation = this._dataGeneration;
    const connection = this._hass.connection;
    if (typeof connection?.subscribeMessage === "function") {
      this._subscribingEntity = entity;
      this._subEntity = entity;
      connection
        .subscribeMessage(
          (event) => {
            if (generation !== this._dataGeneration || this._subEntity !== entity) {
              return;
            }
            const items = Array.isArray(event) ? event : event?.items;
            if (Array.isArray(items)) {
              this._items = items.map((item) => ({ ...item }));
              this._loadError = false;
              this._listFetchedEntity = entity;
              this._render();
            }
          },
          { type: "todo/item/subscribe", entity_id: entity }
        )
        .then((unsub) => {
          if (generation !== this._dataGeneration || this._subEntity !== entity) {
            if (typeof unsub === "function") {
              unsub();
            }
            return;
          }
          this._subscribingEntity = null;
          this._unsub = typeof unsub === "function" ? unsub : () => {};
        })
        .catch(() => {
          if (generation !== this._dataGeneration) {
            return;
          }
          this._subscribingEntity = null;
          this._subEntity = null;
          this._fetchList(entity, generation);
        });
      return;
    }

    this._fetchList(entity, generation);
  }

  async _fetchList(entity, generation = this._dataGeneration) {
    if (this._fetchInFlightEntity === entity) {
      return;
    }
    const hass = this._hass;
    let fetcher = null;
    if (typeof hass?.callWS === "function") {
      fetcher = (message) => hass.callWS(message);
    } else if (typeof hass?.connection?.sendMessagePromise === "function") {
      fetcher = (message) => hass.connection.sendMessagePromise(message);
    }
    if (!fetcher) {
      if (generation === this._dataGeneration) {
        this._loadError = true;
        this._render();
      }
      return;
    }
    this._fetchInFlightEntity = entity;
    try {
      const result = await fetcher({ type: "todo/item/list", entity_id: entity });
      if (generation !== this._dataGeneration) {
        return;
      }
      if (!Array.isArray(result?.items)) {
        throw new Error("todo/item/list did not return items");
      }
      this._items = result.items.map((item) => ({ ...item }));
      this._listFetchedEntity = entity;
      this._loadError = false;
    } catch (error) {
      if (generation === this._dataGeneration) {
        this._loadError = true;
        console.error("Task List: failed to load to-do items", error);
      }
    } finally {
      if (this._fetchInFlightEntity === entity) {
        this._fetchInFlightEntity = null;
      }
      if (generation === this._dataGeneration) {
        this._render();
      }
    }
  }

  _stateObj() {
    const entity = this._config?.entity;
    if (!entity || !this._hass?.states) {
      return null;
    }
    return this._hass.states[entity] || null;
  }

  _title() {
    if (this._config?.name?.trim()) {
      return this._config.name.trim();
    }
    const friendly = this._stateObj()?.attributes?.friendly_name;
    if (typeof friendly === "string" && friendly.trim()) {
      return friendly.trim();
    }
    return "Tasks";
  }

  _canUpdate() {
    if (this._preview || typeof this._hass?.callService !== "function") {
      return false;
    }
    const supported = Number(this._stateObj()?.attributes?.supported_features);
    if (Number.isFinite(supported) && supported !== 0) {
      return (supported & TASK_LIST_UPDATE_FEATURE) === TASK_LIST_UPDATE_FEATURE;
    }
    return true;
  }

  _itemKey(item) {
    const value = item?.uid ?? item?.todo_id ?? item?.summary ?? item?.subject ?? "";
    return String(value);
  }

  _itemSummary(item) {
    const value = String(item?.summary ?? item?.subject ?? "").trim();
    return value || "Untitled task";
  }

  _isOpen(item) {
    return String(item?.status ?? "").toLowerCase() !== "completed";
  }

  _dueValue(item) {
    return item?.due ?? item?.due_date ?? item?.due_datetime ?? null;
  }

  _recurringMap() {
    const map = new Map();
    const stateObj = this._stateObj();
    for (const key of ["all_todos", "overdue_todos"]) {
      const entries = stateObj?.attributes?.[key];
      if (!Array.isArray(entries)) {
        continue;
      }
      for (const entry of entries) {
        const id = entry?.todo_id ?? entry?.id ?? entry?.uid;
        if (id == null) {
          continue;
        }
        const recurring =
          entry.is_recurring === true ||
          entry.recurring === true ||
          entry.recurrence != null;
        map.set(String(id), recurring);
      }
    }
    return map;
  }

  _isRecurring(item, recurringMap) {
    if (
      item?.is_recurring === true ||
      item?.recurring === true ||
      item?.isRecurring === true ||
      item?.recurrence != null
    ) {
      return true;
    }
    return recurringMap.get(this._itemKey(item)) === true;
  }

  _sourceItems() {
    if (this._preview) {
      return demoItems();
    }
    return this._items;
  }

  _sequence() {
    const items = this._sourceItems() || [];
    const openItems = items.filter((item) => this._isOpen(item));
    const pendingKeys = new Set(this._pendingUndos.map((pending) => pending.uid));
    const sequence = openItems
      .filter((item) => !pendingKeys.has(this._itemKey(item)))
      .map((item) => ({ type: "task", item, key: this._itemKey(item) }));
    const pending = [...this._pendingUndos].sort((a, b) => a.index - b.index);
    for (const entry of pending) {
      const index = Math.max(0, Math.min(entry.index, sequence.length));
      sequence.splice(index, 0, { type: "undo", pending: entry, key: entry.uid });
    }
    return sequence;
  }

  _formatDue(value) {
    const dueDate = parseDueDate(value);
    if (!dueDate) {
      return null;
    }
    const now = new Date();
    const today = localDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
    const dueDay = localDate(dueDate.getFullYear(), dueDate.getMonth() + 1, dueDate.getDate());
    const diffDays = Math.round((dueDay.getTime() - today.getTime()) / 86400000);
    const locale = this._hass?.locale?.language || this._hass?.language || undefined;
    const options = { weekday: "short", month: "short", day: "numeric" };
    if (dueDate.getFullYear() !== now.getFullYear()) {
      options.year = "numeric";
    }
    let formatted;
    try {
      formatted = new Intl.DateTimeFormat(locale, options).format(dueDate);
    } catch {
      formatted = new Intl.DateTimeFormat(undefined, options).format(dueDate);
    }
    if (diffDays < 0) {
      return { label: `Overdue · ${formatted}`, tone: "overdue" };
    }
    if (diffDays === 0) {
      return { label: "Today", tone: "today" };
    }
    if (diffDays === 1) {
      return { label: "Tomorrow", tone: "upcoming" };
    }
    return { label: formatted, tone: "upcoming" };
  }

  async _callUpdate(itemKey, status) {
    await this._hass.callService(
      "todo",
      "update_item",
      { item: itemKey, status },
      { entity_id: this._config.entity }
    );
  }

  async _completeItem(item) {
    if (!item || !this._canUpdate()) {
      return;
    }
    const key = this._itemKey(item);
    if (!key || this._pendingUndos.some((pending) => pending.uid === key)) {
      return;
    }
    const sequence = this._sequence();
    const index = Math.max(
      0,
      sequence.findIndex((entry) => entry.type === "task" && entry.key === key)
    );
    const pending = {
      uid: key,
      summary: this._itemSummary(item),
      index,
      startedAt: Date.now(),
      timer: null,
    };
    pending.timer = setTimeout(() => this._expirePendingUndo(key), TASK_LIST_UNDO_MS);
    this._pendingUndos.push(pending);
    this._render();
    try {
      await this._callUpdate(key, "completed");
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Task List: failed to complete task", error);
      this._removePendingUndo(key);
      this._render();
    }
  }

  async _undoPending(uid) {
    const pending = this._pendingUndos.find((entry) => entry.uid === uid);
    if (!pending || !this._canUpdate()) {
      return;
    }
    this._removePendingUndo(uid);
    if (Array.isArray(this._items)) {
      this._items = this._items.map((item) =>
        this._itemKey(item) === uid ? { ...item, status: "needs_action" } : item
      );
    }
    this._render();
    try {
      await this._callUpdate(uid, "needs_action");
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Task List: failed to undo task completion", error);
      if (Array.isArray(this._items)) {
        this._items = this._items.map((item) =>
          this._itemKey(item) === uid ? { ...item, status: "completed" } : item
        );
      }
      const restored = {
        ...pending,
        startedAt: Date.now(),
        timer: setTimeout(() => this._expirePendingUndo(uid), TASK_LIST_UNDO_MS),
      };
      this._pendingUndos.push(restored);
      this._render();
    }
  }

  _removePendingUndo(uid) {
    const index = this._pendingUndos.findIndex((entry) => entry.uid === uid);
    if (index >= 0) {
      const [pending] = this._pendingUndos.splice(index, 1);
      if (pending.timer) {
        clearTimeout(pending.timer);
      }
    }
  }

  _expirePendingUndo(uid) {
    const index = this._pendingUndos.findIndex((entry) => entry.uid === uid);
    if (index < 0) {
      return;
    }
    const [pending] = this._pendingUndos.splice(index, 1);
    if (pending.timer) {
      clearTimeout(pending.timer);
    }
    if (Array.isArray(this._items)) {
      this._items = this._items.map((item) =>
        this._itemKey(item) === uid ? { ...item, status: "completed" } : item
      );
    }
    this._render();
  }

  _onClick(event) {
    const undoButton = event.target.closest?.("[data-undo-uid]");
    if (undoButton) {
      event.preventDefault();
      event.stopPropagation();
      const uid = undoButton.getAttribute("data-undo-uid");
      if (uid && !undoButton.disabled) {
        this._undoPending(uid).catch((err) => {
          // eslint-disable-next-line no-console
          console.error("Task List: undo failed", err);
        });
      }
      return;
    }
    const completeButton = event.target.closest?.("[data-complete-uid]");
    if (!completeButton || completeButton.disabled) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const uid = completeButton.getAttribute("data-complete-uid");
    const items = this._sourceItems() || [];
    const item = items.find((entry) => this._itemKey(entry) === uid);
    if (item) {
      this._completeItem(item).catch((err) => {
        // eslint-disable-next-line no-console
        console.error("Task List: complete failed", err);
      });
    }
  }

  _pill(text) {
    return `<span class="pill"><span class="dot" aria-hidden="true"></span>${escapeHtml(text)}</span>`;
  }

  _header(title, pillText) {
    return `
      <div class="header">
        <span class="name">${escapeHtml(title)}</span>
        ${this._pill(pillText)}
      </div>`;
  }

  _taskRow(item, recurringMap, canUpdate) {
    const summary = this._itemSummary(item);
    const key = this._itemKey(item);
    const due = this._formatDue(this._dueValue(item));
    const recurring = this._isRecurring(item, recurringMap);
    const dueHtml = due
      ? `<span class="due ${due.tone}">${ICONS.calendar}<span>${escapeHtml(due.label)}</span></span>`
      : "";
    const repeatHtml = recurring
      ? `<span class="repeat" role="img" aria-label="Recurring task" title="Recurring task">${ICONS.repeat}</span>`
      : "";
    return `
      <div class="row task">
        <button
          class="check"
          type="button"
          data-complete-uid="${escapeHtml(key)}"
          aria-label="Complete ${escapeHtml(summary)}"
          aria-pressed="false"
          ${canUpdate && key ? "" : "disabled"}
        >${ICONS.check}</button>
        <div class="task-body">
          <span class="summary" title="${escapeHtml(summary)}">${escapeHtml(summary)}</span>
          ${dueHtml}
        </div>
        ${repeatHtml}
      </div>`;
  }

  _undoRow(pending, canUpdate) {
    const elapsed = Math.max(0, Date.now() - pending.startedAt);
    return `
      <div class="row undo-slot">
        <button
          class="undo-bar"
          type="button"
          data-undo-uid="${escapeHtml(pending.uid)}"
          aria-label="Undo completing ${escapeHtml(pending.summary)}"
          ${canUpdate ? "" : "disabled"}
        >
          <span class="undo-state">
            <span class="undo-check" aria-hidden="true">${ICONS.check}</span>
            <span class="undo-task">${escapeHtml(pending.summary)}</span>
          </span>
          <span class="undo-action">${ICONS.undo}<span>Undo</span></span>
          <span class="undo-timer" aria-hidden="true" style="animation-delay: -${elapsed}ms"></span>
        </button>
      </div>`;
  }

  _emptyBody({ title, text, icon }) {
    return `
      <div class="empty">
        <span class="empty-icon" aria-hidden="true">${icon}</span>
        <div class="empty-copy">
          <div class="empty-title">${escapeHtml(title)}</div>
          <div class="empty-text">${escapeHtml(text)}</div>
        </div>
      </div>`;
  }

  _render() {
    if (!this.shadowRoot) {
      return;
    }
    if (!this._config) {
      this.shadowRoot.innerHTML = "";
      return;
    }

    const title = this._title();
    const stateObj = this._stateObj();
    const state = String(stateObj?.state ?? "").trim().toLowerCase();
    const entityUnavailable =
      !this._preview &&
      !!this._hass &&
      (!stateObj || state === "unavailable" || state === "unknown");
    const canUpdate = this._canUpdate();

    let tone = "primary";
    let pillText = "Loading";
    let body;

    if (entityUnavailable || (!this._preview && this._loadError && !this._items)) {
      tone = "neutral";
      pillText = "Unavailable";
      body = this._emptyBody({
        title: "Task list unavailable",
        text: "Check the to-do entity.",
        icon: ICONS.alert,
      });
    } else if (!this._preview && !this._items) {
      tone = "neutral";
      body = this._emptyBody({
        title: "Loading tasks",
        text: "Fetching your to-do list.",
        icon: ICONS.list,
      });
    } else {
      const sequence = this._sequence();
      const taskCount = sequence.filter((entry) => entry.type === "task").length;
      if (sequence.length === 0) {
        tone = "success";
        pillText = "All done";
        body = this._emptyBody({
          title: "All caught up",
          text: "No open tasks on this list.",
          icon: ICONS.check,
        });
      } else {
        pillText = `${taskCount} open`;
        const recurringMap = this._recurringMap();
        const capacity = this._visibleCapacity(sequence.length);
        const visible = sequence.slice(0, capacity);
        const hiddenTasks = sequence
          .slice(capacity)
          .filter((entry) => entry.type === "task").length;
        const rows = visible
          .map((entry) =>
            entry.type === "undo"
              ? this._undoRow(entry.pending, canUpdate)
              : this._taskRow(entry.item, recurringMap, canUpdate)
          )
          .join("");
        body = `
          <div class="list">
            <div class="task-list">${rows}</div>
            ${hiddenTasks > 0 ? `<div class="more">+${hiddenTasks} more</div>` : ""}
          </div>`;
      }
    }

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          height: 100%;
        }
        ha-card {
          --status-color: var(--primary-color, #03a9f4);
          container-type: inline-size;
          display: flex;
          flex-direction: column;
          height: 100%;
          box-sizing: border-box;
          padding: 12px 14px;
          border-radius: var(--ha-card-border-radius, 16px);
          background: var(--ha-card-background, var(--card-background-color, #fff));
          background: linear-gradient(
            180deg,
            color-mix(in srgb, var(--status-color) 6%, var(--ha-card-background, var(--card-background-color, #fff))),
            var(--ha-card-background, var(--card-background-color, #fff))
          );
          color: var(--primary-text-color, #212121);
          overflow: hidden;
        }
        ha-card[data-tone="success"] { --status-color: var(--success-color, #43a047); }
        ha-card[data-tone="neutral"] { --status-color: var(--disabled-text-color, #727272); }
        .header {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          min-height: 24px;
          flex: 0 0 auto;
        }
        .name {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: clamp(1rem, 4cqw, 1.08rem);
          font-weight: 600;
          line-height: 1.2;
          letter-spacing: -0.01em;
        }
        .pill {
          display: inline-flex;
          flex: 0 0 auto;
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
        }
        .dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: currentColor;
        }
        .divider {
          flex: 0 0 1px;
          height: 1px;
          margin-top: 10px;
          border-radius: 1px;
          background: color-mix(in srgb, var(--status-color) 18%, var(--divider-color, rgba(0, 0, 0, 0.12)));
        }
        .list {
          display: flex;
          flex: 1 1 auto;
          flex-direction: column;
          min-height: 0;
          margin-top: 4px;
          overflow: hidden;
        }
        .task-list {
          display: flex;
          flex: 1 1 auto;
          flex-direction: column;
          min-height: 0;
        }
        .row {
          display: flex;
          flex: 1 1 0;
          align-items: center;
          min-width: 0;
          min-height: 34px;
          max-height: 62px;
          margin: 0 -8px;
          padding: 0 8px;
          box-sizing: border-box;
        }
        .row + .row {
          box-shadow: inset 0 1px 0 color-mix(in srgb, var(--divider-color, rgba(0, 0, 0, 0.12)) 62%, transparent);
        }
        .task { gap: 10px; }
        .check {
          display: grid;
          flex: 0 0 auto;
          place-items: center;
          width: 22px;
          height: 22px;
          padding: 0;
          border: 1.8px solid color-mix(in srgb, var(--secondary-text-color, #727272) 72%, transparent);
          border-radius: 50%;
          background: transparent;
          color: #fff;
          cursor: pointer;
          transition: background 140ms ease, border-color 140ms ease, transform 140ms ease;
        }
        .check:hover:not(:disabled) {
          border-color: var(--primary-color, #03a9f4);
          background: color-mix(in srgb, var(--primary-color, #03a9f4) 14%, transparent);
        }
        .check:disabled { cursor: default; opacity: 0.55; }
        .check:focus-visible, .undo-bar:focus-visible {
          outline: 2px solid var(--primary-color, #03a9f4);
          outline-offset: 2px;
        }
        .check svg {
          width: 13px;
          height: 13px;
          opacity: 0;
          transform: scale(0.7);
          transition: opacity 140ms ease, transform 140ms ease;
        }
        .repeat {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          justify-content: center;
          width: 20px;
          height: 22px;
          color: color-mix(in srgb, var(--primary-color, #03a9f4) 74%, var(--secondary-text-color, #727272));
        }
        .repeat svg { display: block; width: 15px; height: 15px; }
        .task-body {
          display: flex;
          flex: 1 1 auto;
          flex-direction: column;
          justify-content: center;
          gap: 1px;
          min-width: 0;
        }
        .summary {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: clamp(0.86rem, 1.6cqw, 0.94rem);
          font-weight: 600;
          line-height: 1.22;
          letter-spacing: -0.005em;
        }
        .due {
          display: flex;
          align-items: center;
          gap: 4px;
          min-width: 0;
          color: var(--secondary-text-color, #727272);
          font-size: 0.74rem;
          font-weight: 500;
          line-height: 1.2;
          white-space: nowrap;
        }
        .due svg { flex: 0 0 auto; width: 12px; height: 12px; }
        .due > span {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .due.today { color: var(--primary-color, #03a9f4); font-weight: 600; }
        .due.overdue { color: var(--error-color, #db4437); font-weight: 600; }
        .undo-bar {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          width: 100%;
          height: 40px;
          padding: 0 12px 0 14px;
          box-sizing: border-box;
          border: 1px solid color-mix(in srgb, var(--primary-color, #03a9f4) 28%, transparent);
          border-radius: 10px;
          background: color-mix(in srgb, var(--primary-color, #03a9f4) 13%, transparent);
          color: var(--primary-color, #03a9f4);
          font: inherit;
          cursor: pointer;
          overflow: hidden;
        }
        .undo-bar:disabled { cursor: default; opacity: 0.7; }
        .undo-state {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }
        .undo-check {
          display: inline-flex;
          flex: 0 0 auto;
          width: 15px;
          height: 15px;
          color: var(--primary-color, #03a9f4);
        }
        .undo-check svg { display: block; width: 15px; height: 15px; }
        .undo-task {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          color: color-mix(in srgb, var(--secondary-text-color, #727272) 86%, transparent);
          font-size: 0.84rem;
          font-weight: 600;
          line-height: 1.2;
          text-decoration: line-through;
          text-decoration-thickness: 1.5px;
        }
        .undo-action {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 5px;
          font-size: 0.8rem;
          font-weight: 700;
          line-height: 1;
          letter-spacing: 0.005em;
        }
        .undo-action svg { width: 15px; height: 15px; }
        .undo-timer {
          position: absolute;
          left: 0;
          bottom: 0;
          width: 100%;
          height: 2px;
          background: color-mix(in srgb, var(--primary-color, #03a9f4) 62%, transparent);
          transform-origin: left center;
          animation: task-list-undo-drain ${TASK_LIST_UNDO_MS}ms linear forwards;
        }
        @keyframes task-list-undo-drain {
          from { transform: scaleX(1); }
          to { transform: scaleX(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .undo-timer { animation: none; }
        }
        .more {
          display: flex;
          flex: 0 0 18px;
          align-items: center;
          justify-content: center;
          height: 18px;
          color: var(--primary-color, #03a9f4);
          font-size: 0.74rem;
          font-weight: 600;
          line-height: 1;
          letter-spacing: 0.005em;
          white-space: nowrap;
        }
        .empty {
          display: flex;
          flex: 1 1 auto;
          align-items: center;
          justify-content: center;
          gap: 10px;
          min-height: 0;
          margin-top: 4px;
          padding: 0 8px;
          box-sizing: border-box;
          overflow: hidden;
        }
        .empty-icon {
          display: grid;
          flex: 0 0 auto;
          place-items: center;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: color-mix(in srgb, var(--status-color) 16%, transparent);
          color: var(--status-color);
        }
        .empty-icon svg { display: block; width: 19px; height: 19px; }
        .empty-copy { min-width: 0; }
        .empty-title {
          overflow: hidden;
          text-overflow: ellipsis;
          font-size: 0.9rem;
          font-weight: 600;
          line-height: 1.2;
          white-space: nowrap;
        }
        .empty-text {
          margin-top: 3px;
          overflow: hidden;
          text-overflow: ellipsis;
          color: var(--secondary-text-color, #727272);
          font-size: 0.74rem;
          font-weight: 500;
          line-height: 1.25;
          white-space: nowrap;
        }
        :host([data-height="short"]) ha-card { padding: 8px 12px; }
        :host([data-height="short"]) .divider { margin-top: 6px; }
      </style>
      <ha-card data-tone="${escapeHtml(tone)}">
        ${this._header(title, pillText)}
        <div class="divider" aria-hidden="true"></div>
        ${body}
      </ha-card>
    `;
  }
}

customElements.define("task-list-card", TaskListCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "task-list-card",
  name: "Task List",
  description:
    "Show open tasks from a to-do list with due dates, quick completion, and undo.",
  preview: true,
});
