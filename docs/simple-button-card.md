# Simple Button

A compact entity button card. It shows an icon and name, and lights up when the entity is active.

![Simple Button card](images/simple-button-card.png)

## What it shows

- Entity icon and name (no state text).
- Neutral styling when off/inactive.
- Lit accent styling when on/active (configurable color, defaults to yellow/orange).

## Configuration

| Key | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `entity` | entity ID | Yes | | The entity this button represents. |
| `name` | string | No | Entity friendly name | Optional display name. |
| `icon` | string | No | Built-in icon | Optional icon (for example `mdi:lightbulb`). |
| `color` | string | No | `#ffb454` | Color used for the active/on state. |
| `tap_action` | action | No | `toggle` | Action on tap. |
| `hold_action` | action | No | `more-info` | Action on hold. |
| `double_tap_action` | action | No | `none` | Action on double tap. |

Actions use standard Home Assistant action fields (`action`, `navigation_path`, `url_path`, `perform_action`/`service`, `target`, `data`).

```yaml
type: custom:simple-button-card
entity: light.living_room
name: Living Room
color: "#ffb454"
tap_action:
  action: toggle
hold_action:
  action: more-info
double_tap_action:
  action: none
```

## Notes

- Tap defaults to `toggle` (uses the Home Assistant `homeassistant.toggle` service).
- Hold defaults to `more-info`.
- The card treats common inactive states (`off`, `unavailable`, `unknown`, `closed`, `locked`, `standby`, `idle`, `docked`, `paused`) as off; other states are shown as active.
