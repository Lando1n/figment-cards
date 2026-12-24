# Server Rack card

Shows a compact one-row server rack status strip with a name, temperature, humidity, and two fan toggle buttons.

The card is sized for a 12-column by 1-row sections layout. The first column is a static name. Temperature and humidity are read from sensor entities. Fan 1 and Fan 2 are toggle buttons (icon and title) that call Home Assistant's `homeassistant.toggle` service for their configured entities.

![Server Rack card showing normal and unavailable states](images/server-rack-card.png)

The screenshot shows a normal state (`27.4 °C`, `45 %`, Fan 1 on, Fan 2 off) and an unavailable state.

Add the card from the dashboard card picker as **Server Rack**, or paste YAML:

```yaml
type: custom:server-rack-card
name: Server Rack
temperature_entity: sensor.server_rack_temperature
humidity_entity: sensor.server_rack_humidity
fan1_entity: switch.server_rack_fan_1
fan1_name: Exhaust
fan2_entity: switch.server_rack_fan_2
fan2_name: Intake
```

## Options

| Option | Default | Description |
| --- | --- | --- |
| `name` | `Server Rack` | Label shown at the left of the card. |
| `temperature_entity` | required | Temperature sensor entity. |
| `humidity_entity` | required | Humidity sensor entity. |
| `fan1_entity` | required | Entity toggled by the Fan 1 button (`switch`, `fan`, or `input_boolean`). |
| `fan1_name` | Entity friendly name / `Fan 1` | Label shown on the Fan 1 button. |
| `fan2_entity` | required | Entity toggled by the Fan 2 button (`switch`, `fan`, or `input_boolean`). |
| `fan2_name` | Entity friendly name / `Fan 2` | Label shown on the Fan 2 button. |

The temperature and humidity values are displayed using the entity state and its `unit_of_measurement` attribute. Unknown, unavailable, and missing entities show `Unavailable`, and unavailable fan buttons are disabled.
