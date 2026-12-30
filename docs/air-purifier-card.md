# Air Purifier

A tile for an air purifier fan. Air quality is the primary reading, filter life sits underneath as a muted secondary reading, and the card tints to match air quality while the fan is on.

![Air Purifier card showing an on and off purifier](images/air-purifier-card.png)

Add the card from the dashboard card picker as **Air Purifier**, or paste YAML:

```yaml
type: custom:air-purifier-card
entity: fan.living_room_purifier
name: Living Room
air_quality_entity: sensor.living_room_pm25
filter_entity: sensor.living_room_filter
```

## Options

| Option | Default | Description |
| --- | --- | --- |
| `entity` | required | Fan entity for the air purifier. |
| `name` | Entity friendly name | Label shown at the bottom left of the card. Falls back to the entity ID when the fan has no friendly name. |
| `air_quality_entity` | none | Sensor whose state is shown as the main reading. Hidden when omitted. |
| `filter_entity` | none | Sensor whose state is shown as filter life under the divider. Hidden when omitted. |

The visual editor exposes the same options. Numeric sensor states are rounded to at most one decimal place, with the sensor's `unit_of_measurement` as provided by Home Assistant. Missing, unknown, and unavailable states show the state text instead of a value.

## Behaviour

- Tap anywhere on the card to toggle the fan (`fan.toggle`).
- Tap the sliders button in the top left corner to open the fan power popup. The slider snaps to 0, 25, 50, 75, or 100%, whichever is closest, and sends `fan.set_percentage` when released. The bar and highlighted mark show the current setting. Tap **Done** or the backdrop to close it.
- While the fan is on, the card tint follows the air quality reading: up to 35 is good, up to 75 is moderate, and above 75 is poor. When the fan is off the card uses a neutral tint.
- Filter life turns warning-colored at 20% or lower.
- In the sections view the card starts 2 rows high and 12 columns wide. At one row high it switches to a compact horizontal layout, and it adapts its spacing for narrow 2-column widths.

![Fan power slider popup](images/air-purifier-card-settings.png)
