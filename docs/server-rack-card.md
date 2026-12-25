# Server Rack card

Shows a compact one-row server rack status strip with a name, temperature, humidity, and top/bottom fan toggle buttons.

The card is sized for a 12-column by 1-row sections layout. The first column is a static name. Temperature and humidity are read from sensor entities, with large values and smaller units. The two fan buttons are icon-only and toggle the configured entities through Home Assistant's `homeassistant.toggle` service; a small up arrow marks the top fan and a down arrow marks the bottom fan.

![Server Rack card showing normal and unavailable states](images/server-rack-card.png)

The screenshot shows a normal state (`27.4 °C`, `45 %`, top fan on, bottom fan off) and an unavailable state.

Add the card from the dashboard card picker as **Server Rack**, or paste YAML:

```yaml
type: custom:server-rack-card
name: Server Rack
temperature_entity: sensor.server_rack_temperature
humidity_entity: sensor.server_rack_humidity
fan1_entity: switch.server_rack_top_fan
fan2_entity: switch.server_rack_bottom_fan
```

## Options

| Option | Default | Description |
| --- | --- | --- |
| `name` | `Server Rack` | Label shown at the left of the card. |
| `temperature_entity` | required | Temperature sensor entity. |
| `humidity_entity` | required | Humidity sensor entity. |
| `fan1_entity` | required | Top fan entity toggled by the up-arrow button (`switch`, `fan`, or `input_boolean`). |
| `fan1_name` | `Top fan` | Optional accessible label and tooltip for the top fan button; not shown as visible text. |
| `fan2_entity` | required | Bottom fan entity toggled by the down-arrow button (`switch`, `fan`, or `input_boolean`). |
| `fan2_name` | `Bottom fan` | Optional accessible label and tooltip for the bottom fan button; not shown as visible text. |

The temperature and humidity values display the entity state and its `unit_of_measurement` attribute. Unknown, unavailable, and missing entities show `Unavailable`, and unavailable fan buttons are disabled.
