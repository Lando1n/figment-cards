# Climate card

Shows a room's temperature and humidity with the metric you choose displayed prominently. Both values are read from the sensor entities you configure.

In the sections view, the card starts 2 grid rows high and 12 columns wide. Use Home Assistant's native card resize controls to change its size.

![Climate card showing temperature as the primary metric and humidity as the primary metric](images/climate-card.png)

The screenshot shows a living room with temperature as the primary metric, and a bathroom with humidity as the primary metric.

Add the card from the dashboard card picker as **Climate**, or paste YAML:

```yaml
type: custom:climate-card
name: Living Room
temperature_entity: sensor.living_room_temperature
humidity_entity: sensor.living_room_humidity
primary: temperature
```

## Options

| Option | Default | Description |
| --- | --- | --- |
| `name` | Primary entity friendly name | Room label shown at the top of the card. Falls back to the primary entity ID when the state has no friendly name. |
| `temperature_entity` | required | Temperature sensor entity. |
| `humidity_entity` | required | Humidity sensor entity. |
| `primary` | `temperature` | Which metric to show as the main value. `temperature` or `humidity`. |

The visual editor exposes the same options. The card displays each sensor's state and `unit_of_measurement` as provided by Home Assistant. Missing, unknown, and unavailable states show the state text instead of a value.
