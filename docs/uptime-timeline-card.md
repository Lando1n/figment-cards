# Uptime Timeline card

Shows a binary sensor's recent history as a minimal timeline bar. Use it for website health checks or any other up/down sensor.

In the sections view, the card starts two grid rows high and 12 columns wide.

![Uptime Timeline card showing healthy, down, unavailable, and longer-window examples](images/uptime-timeline-card.png)

The screenshot shows healthy, currently down, unavailable, and 72-hour examples rendered from the built bundle.

Add the card from the dashboard card picker as **Uptime Timeline**, or paste YAML:

```yaml
type: custom:uptime-timeline-card
entity: binary_sensor.website_http
name: Website
hours: 24
```

## Options

| Option | Default | Description |
| --- | --- | --- |
| `entity` | required | Binary sensor entity to display. |
| `name` | Entity friendly name | Label shown at the top left of the card. The entity ID is never shown. |
| `hours` | `24` | Hours of history shown in the timeline. Must be a whole number from `1` to `168`. |

## Behaviour

The card reads history through Home Assistant's `history/history_during_period` WebSocket command and refreshes periodically. Green segments mean `on`, red means `off`, and gray means unavailable or unknown history. Uptime is calculated from the known on/off time in the configured window, and the timeline scales to the selected number of hours.
