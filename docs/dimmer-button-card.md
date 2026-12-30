# Dimmer Button

A compact light button that toggles on tap and opens a simple popup for brightness and color control.

![Dimmer Button card](images/dimmer-button-card.png)

## What it shows

- A compact button with icon and name (no state text).
- The card lights up when the light is on, with intensity reflecting the light's brightness percentage.
- A control button that opens a popup with:
  - a brightness slider
  - basic color swatches (red, orange, yellow, green, cyan, blue, purple, pink, and white)

## Configuration

| Key | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `entity` | light entity ID | Yes | | The light entity to control. |
| `name` | string | No | Entity friendly name | Optional display name. |
| `icon` | string | No | Built-in light icon | Optional icon (for example `mdi:lamp`). |

```yaml
type: custom:dimmer-button-card
entity: light.living_room
name: Living Room
```

## Notes

- Tapping the main button toggles the light (`light.toggle`).
- The brightness slider sends `light.turn_on` with `brightness_pct`.
- Color swatches send `light.turn_on` with `rgb_color`.
- The popup is a simple in-card modal (opened by the icon button).
- Card brightness reflects the light's current brightness (dimmer = subtler tint, brighter = stronger tint).
