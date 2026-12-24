# Proxmox Status card

Shows Proxmox VE node statuses with each node's virtual machines nested underneath. Point each node and VM at a status entity from the [Proxmox VE](https://www.home-assistant.io/integrations/proxmoxve/) integration (or the custom Proxmox VE integration); both the Status sensor and the Status binary sensor work.

In the sections view, the card recommends a 12-column width with rows sized to the configured nodes and VMs, and the layout stretches to fill the cell you resize it to.

![Proxmox Status card showing two nodes and their virtual machines](images/proxmox-status-card.png)

The screenshot shows a two-node cluster with running, stopped, and suspended VMs, an offline node, and a compact single-node card.

Add the card from the dashboard card picker as **Proxmox Status**, or paste YAML:

```yaml
type: custom:proxmox-status-card
nodes:
  - entity: binary_sensor.pve1_status
    name: pve1
    vms:
      - entity: binary_sensor.vm_web_status
        name: Web Server
      - entity: sensor.vm_db_status
        name: Database
  - entity: binary_sensor.pve2_status
    name: pve2
    vms:
      - entity: binary_sensor.vm_media_status
        name: Media Server
```

## Options

| Option | Default | Description |
| --- | --- | --- |
| `nodes` | required | Non-empty list of Proxmox node entries. Add as many nodes as you need. |

Each entry in `nodes` has these options:

| Option | Default | Description |
| --- | --- | --- |
| `entity` | required | Node status entity (`sensor` or `binary_sensor`). |
| `name` | Entity friendly name | Node label. Falls back to the entity ID when the state has no friendly name. |
| `vms` | `[]` | List of virtual machine entries for this node. Omit or leave empty for a node with no VMs. |

Each entry in `vms` has these options:

| Option | Default | Description |
| --- | --- | --- |
| `entity` | required | VM status entity (`sensor` or `binary_sensor`). |
| `name` | Entity friendly name | VM label. Falls back to the entity ID when the state has no friendly name. |

The visual editor exposes the same nested node and VM lists. The header counts how many nodes are online and how many VMs are running.

Node states `on`, `online`, and `running` show as **Online** in green; `off`, `offline`, and `stopped` show as **Offline** in red. VM states `on`, `online`, and `running` show as **Running** in green; `off` shows as **Not running** and `stopped` as **Stopped** in red; `suspended` and `paused` show in amber. Other Proxmox VM run states, such as `io-error` or `guest-panicked`, are shown as text in amber. Missing entities, `unavailable`, and `unknown` show in neutral grey.
