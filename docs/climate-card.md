# Area Climate card

Shows an area's temperature and humidity using the sensors configured in Home Assistant Area settings. The metric you choose is displayed prominently.

In the sections view, the card starts 2 grid rows high and 12 columns wide. Use Home Assistant's native card resize controls to change its size. The metric values keep the same size from full width down to 6 columns wide. At one grid row high, the metrics sit side by side.

![Area Climate card showing temperature as the primary metric and humidity as the primary metric](images/climate-card.png)

The screenshot shows a living room with temperature as the primary metric, and a bathroom with humidity as the primary metric.

Add the card from the dashboard card picker as **Area Climate Card**, or paste YAML:

```yaml
type: custom:climate-card
area: living_room
name: Living Room
primary: temperature
```

## Options

| Option | Default | Description |
| --- | --- | --- |
| `area` | required | Home Assistant Area to display. The card uses the area's temperature and humidity sensors configured in Area settings. |
| `name` | Area name | Room label shown at the bottom left of the card. Falls back to the area ID when the area has no name. |
| `primary` | `temperature` | Which metric to show as the main value. `temperature` or `humidity`. |

The visual editor exposes the same options. If the area's temperature or humidity sensor is not set, that metric is not shown. The card displays each numeric sensor state rounded to at most one decimal place, with its `unit_of_measurement` as provided by Home Assistant. Missing, unknown, and unavailable states show the state text instead of a value.

Tap either metric to open Home Assistant's native more-info dialog for that sensor. The dialog opens the temperature or humidity entity individually, since Home Assistant's more-info dialog shows one entity at a time.
