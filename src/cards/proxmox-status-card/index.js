// Proxmox status card: shows Proxmox VE node statuses with each node's VMs
// nested underneath, using the status entities created by the Proxmox VE
// integration (core `proxmoxve` or custom `proxmoxve_custom`).

const PROXMOX_ENTITY_SELECTOR = {
  entity: { domain: ["sensor", "binary_sensor"] },
};

const PROXMOX_SERVER_ICON = `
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
    <rect x="3" y="4" width="18" height="7" rx="2" />
    <rect x="3" y="13" width="18" height="7" rx="2" />
    <path d="M7 7.5h.01M7 16.5h.01" />
  </svg>
`;

const PROXMOX_VM_ICON = `
  <svg
    class="vm-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </svg>
`;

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

function readEntity(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${label} requires an entity`);
  }
  return value.trim();
}

function readName(value) {
  return value == null ? "" : String(value).trim();
}

function readVms(value, nodeIndex) {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error(`nodes[${nodeIndex}].vms must be a list`);
  }
  return value.map((vm, vmIndex) => {
    if (!vm || typeof vm !== "object" || Array.isArray(vm)) {
      throw new Error(`nodes[${nodeIndex}].vms[${vmIndex}] must be an object`);
    }
    return {
      entity: readEntity(vm.entity, `nodes[${nodeIndex}].vms[${vmIndex}]`),
      name: readName(vm.name),
    };
  });
}

function readNodes(value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("at least one node entity is required");
  }
  return value.map((node, index) => {
    if (!node || typeof node !== "object" || Array.isArray(node)) {
      throw new Error(`nodes[${index}] must be an object`);
    }
    return {
      entity: readEntity(node.entity, `nodes[${index}]`),
      name: readName(node.name),
      vms: readVms(node.vms, index),
    };
  });
}

function humanizeState(value) {
  return String(value)
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function stateInfo(kind, stateObj) {
  if (!stateObj) {
    return { key: "unavailable", tone: "unknown", label: "Unavailable" };
  }
  const raw = String(stateObj.state ?? "").trim();
  if (!raw) {
    return { key: "unknown", tone: "unknown", label: "Unknown" };
  }
  const lower = raw.toLowerCase();
  if (lower === "unavailable" || lower === "unknown") {
    return {
      key: lower,
      tone: "unknown",
      label: humanizeState(lower),
    };
  }
  if (lower === "on" || lower === "online" || lower === "running") {
    return kind === "node"
      ? { key: "online", tone: "up", label: "Online" }
      : { key: "running", tone: "up", label: "Running" };
  }
  if (lower === "off") {
    return kind === "node"
      ? { key: "offline", tone: "down", label: "Offline" }
      : { key: "not_running", tone: "down", label: "Not running" };
  }
  if (lower === "offline") {
    return { key: "offline", tone: "down", label: "Offline" };
  }
  if (lower === "stopped") {
    return { key: "stopped", tone: "down", label: "Stopped" };
  }
  if (lower === "suspended" || lower === "paused") {
    return { key: lower, tone: "idle", label: humanizeState(lower) };
  }
  return {
    key: lower.replace(/[^a-z0-9_-]/g, "") || "unknown",
    tone: "idle",
    label: humanizeState(raw),
  };
}

function entityName(configuredName, stateObj, entityId) {
  if (configuredName) {
    return configuredName;
  }
  const friendly = stateObj?.attributes?.friendly_name;
  if (typeof friendly === "string" && friendly.trim()) {
    return friendly.trim();
  }
  return entityId;
}

class ProxmoxStatusCard extends HTMLElement {
  static getStubConfig() {
    return {
      nodes: [],
    };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: "nodes",
          label: "Proxmox nodes",
          required: true,
          selector: {
            object: {
              multiple: true,
              label_field: "entity",
              fields: {
                entity: {
                  label: "Node status entity",
                  required: true,
                  selector: PROXMOX_ENTITY_SELECTOR,
                },
                name: {
                  label: "Node name (optional)",
                  selector: { text: {} },
                },
                vms: {
                  label: "Virtual machines",
                  selector: {
                    object: {
                      multiple: true,
                      label_field: "entity",
                      fields: {
                        entity: {
                          label: "VM status entity",
                          required: true,
                          selector: PROXMOX_ENTITY_SELECTOR,
                        },
                        name: {
                          label: "VM name (optional)",
                          selector: { text: {} },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._render();
  }

  setConfig(config) {
    if (!config || typeof config !== "object" || Array.isArray(config)) {
      throw new Error("Invalid configuration");
    }
    this._config = {
      nodes: readNodes(config.nodes),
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

  getCardSize() {
    return this._rows();
  }

  getGridOptions() {
    const rows = this._rows();
    return {
      columns: 12,
      rows,
      min_rows: rows,
    };
  }

  _rows() {
    if (!this._config) {
      return 2;
    }
    const vmCount = this._config.nodes.reduce(
      (total, node) => total + node.vms.length,
      0
    );
    return Math.max(2, 1 + this._config.nodes.length + vmCount);
  }

  _nodeRows() {
    return this._config.nodes.map((node) => {
      const nodeState = this._hass?.states?.[node.entity];
      const vms = node.vms.map((vm) => {
        const vmState = this._hass?.states?.[vm.entity];
        return {
          name: entityName(vm.name, vmState, vm.entity),
          info: stateInfo("vm", vmState),
        };
      });
      return {
        name: entityName(node.name, nodeState, node.entity),
        info: stateInfo("node", nodeState),
        vms,
      };
    });
  }

  _render() {
    if (!this.shadowRoot) {
      return;
    }
    if (!this._config) {
      this.shadowRoot.innerHTML = "";
      return;
    }

    const nodes = this._nodeRows();
    const allVms = nodes.flatMap((node) => node.vms);
    const nodesOnline = nodes.filter((node) => node.info.tone === "up").length;
    const vmsRunning = allVms.filter((vm) => vm.info.tone === "up").length;
    const nodeNoun = nodes.length === 1 ? "node" : "nodes";
    const summaryParts = [`${nodesOnline}/${nodes.length} ${nodeNoun}`];
    const summaryAria = [
      `${nodesOnline} of ${nodes.length} ${nodeNoun} online`,
    ];
    if (allVms.length > 0) {
      const vmNoun = allVms.length === 1 ? "VM" : "VMs";
      summaryParts.push(`${vmsRunning}/${allVms.length} ${vmNoun}`);
      summaryAria.push(
        `${vmsRunning} of ${allVms.length} ${vmNoun} running`
      );
    }

    const nodesHtml = nodes
      .map((node) => {
        const vmsHtml = node.vms
          .map(
            (vm) => `
              <div
                class="vm"
                data-status="${escapeHtml(vm.info.key)}"
                data-tone="${escapeHtml(vm.info.tone)}"
              >
                ${PROXMOX_VM_ICON}
                <span class="vm-name">${escapeHtml(vm.name)}</span>
                <span class="vm-status">
                  <span class="dot" aria-hidden="true"></span>
                  <span class="status-label">${escapeHtml(vm.info.label)}</span>
                </span>
              </div>
            `
          )
          .join("");
        return `
          <section
            class="node"
            data-status="${escapeHtml(node.info.key)}"
            data-tone="${escapeHtml(node.info.tone)}"
          >
            <div class="node-head">
              <span class="node-icon">${PROXMOX_SERVER_ICON}</span>
              <span class="node-name">${escapeHtml(node.name)}</span>
              <span class="status-pill">
                <span class="dot" aria-hidden="true"></span>
                <span class="status-label">${escapeHtml(node.info.label)}</span>
              </span>
            </div>
            ${node.vms.length > 0 ? `<div class="vms">${vmsHtml}</div>` : ""}
          </section>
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
          padding: 12px 14px;
          border-radius: var(--ha-card-border-radius, 16px);
          background: var(--ha-card-background, var(--card-background-color, #fff));
          color: var(--primary-text-color, #212121);
          overflow: hidden;
        }
        .header {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          margin-bottom: 10px;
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
        .badge .icon {
          width: 20px;
          height: 20px;
        }
        .title {
          font-size: 1.05rem;
          font-weight: 600;
          line-height: 1.2;
          letter-spacing: -0.01em;
          white-space: nowrap;
        }
        .summary {
          margin-left: auto;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          color: var(--secondary-text-color, #727272);
          font-size: 0.76rem;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
        }
        .nodes {
          display: flex;
          flex: 1;
          flex-direction: column;
          gap: 10px;
          min-height: 0;
        }
        .node,
        .vm {
          --status-color: var(--disabled-text-color, #9e9e9e);
        }
        .node[data-tone="up"],
        .vm[data-tone="up"] {
          --status-color: var(--success-color, #43a047);
        }
        .node[data-tone="down"],
        .vm[data-tone="down"] {
          --status-color: var(--error-color, #db4437);
        }
        .node[data-tone="idle"],
        .vm[data-tone="idle"] {
          --status-color: var(--warning-color, #ffa600);
        }
        .node {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 10px;
          box-sizing: border-box;
          border-radius: 12px;
          border: 1px solid
            color-mix(
              in srgb,
              var(--status-color) 24%,
              var(--divider-color, rgba(127, 127, 127, 0.24))
            );
          background: color-mix(
            in srgb,
            var(--status-color) 6%,
            var(--ha-card-background, var(--card-background-color, #fff))
          );
        }
        .node-head {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }
        .node-icon {
          display: flex;
          flex: 0 0 auto;
          color: var(--status-color);
        }
        .node-icon .icon {
          width: 18px;
          height: 18px;
        }
        .node-name {
          flex: 1;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: 0.95rem;
          font-weight: 600;
          line-height: 1.2;
        }
        .status-pill {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 6px;
          padding: 3px 9px;
          border-radius: 999px;
          background: color-mix(in srgb, var(--status-color) 14%, transparent);
          color: var(--primary-text-color, #212121);
          font-size: 0.74rem;
          font-weight: 700;
          line-height: 1.2;
          white-space: nowrap;
        }
        .dot {
          width: 8px;
          height: 8px;
          flex: 0 0 auto;
          border-radius: 50%;
          background: var(--status-color);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--status-color) 18%, transparent);
        }
        .vms {
          display: flex;
          flex-direction: column;
          gap: 6px;
          margin-left: 5px;
          padding-left: 12px;
          border-left: 2px solid color-mix(in srgb, var(--status-color) 24%, transparent);
        }
        .vm {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
          padding: 6px 8px;
          border-radius: 9px;
          background: color-mix(
            in srgb,
            var(--status-color) 6%,
            var(--secondary-background-color, rgba(127, 127, 127, 0.06))
          );
        }
        .vm-icon {
          width: 16px;
          height: 16px;
          flex: 0 0 auto;
          color: var(--status-color);
        }
        .vm-name {
          flex: 1;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: 0.9rem;
          line-height: 1.2;
        }
        .vm-status {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 6px;
          color: var(--secondary-text-color, #727272);
          font-size: 0.74rem;
          font-weight: 600;
          line-height: 1.2;
          white-space: nowrap;
        }
        .vm-status .dot {
          width: 7px;
          height: 7px;
          box-shadow: 0 0 0 2px color-mix(in srgb, var(--status-color) 18%, transparent);
        }
      </style>
      <ha-card>
        <div class="header">
          <div class="badge" aria-hidden="true">${PROXMOX_SERVER_ICON}</div>
          <span class="title">Proxmox</span>
          <span
            class="summary"
            aria-label="${escapeHtml(summaryAria.join(", "))}"
          >${escapeHtml(summaryParts.join(" · "))}</span>
        </div>
        <div class="nodes">${nodesHtml}</div>
      </ha-card>
    `;
  }
}

customElements.define("proxmox-status-card", ProxmoxStatusCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "proxmox-status-card",
  name: "Proxmox Status",
  description:
    "Show Proxmox VE node statuses with nested virtual machine statuses.",
  preview: true,
});
