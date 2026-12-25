# Routine Button

A centered button card for scripts and scenes. Tap runs the action and shows a short border animation so you can tell it was triggered.

![Routine Button card](images/routine-button-card.png)

## What it shows

- A centered icon (and optional name).
- A brief border sweep animation for about 2 seconds after tap.
- Flexible sizing: works as a compact icon-only tile or a larger named button.

## Configuration

| Key | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `entity` | entity ID (`script` or `scene`) | Yes | | The script or scene to run. |
| `name` | string | No | Entity friendly name | Optional display name override. |
| `icon` | string | No | Built-in icon | Optional icon (for example `mdi:script-text`). |
| `color` | string | No | `#7aa7ff` | Accent color for the icon and run animation. |
| `show_name` | boolean | No | `true` | Show the name. Set to `false` for an icon-only centered button. |

```yaml
type: custom:routine-button-card
entity: script.good_night
name: Good Night
color: "#7aa7ff"
show_name: true
```

Icon-only example:

```yaml
type: custom:routine-button-card
entity: scene.movie_time
show_name: false
```

## Notes

- Tapping calls `homeassistant.turn_on` for the configured entity.
- The run animation is a fixed ~2 second visual indicator; it does not track the script's actual running state.
- Designed for `script.*` and `scene.*` entities.
