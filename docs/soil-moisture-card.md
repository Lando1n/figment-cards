# Soil Moisture card

Shows a soil moisture sensor as a one-row tile. The background colour follows your safe range: red below the minimum, orange approaching either boundary, green in the safe band, and red again above the maximum.

In the sections view, the card starts one grid row high and 12 columns wide. Use Home Assistant's native card resize controls to change both its width and height; the tile and its contents stretch to fill the space you pick.

![Soil Moisture card showing low, safe, and high readings](images/soil-moisture-card.png)

The screenshot shows readings of 21% (low), 45% (safe), and 80% (high) with the default boundaries.

Add the card from the dashboard card picker as **Hass Cards Soil Moisture**, or paste YAML:

```yaml
type: custom:hass-cards-soil-moisture-card
entity: sensor.shed_garden_soil_moisture
name: Shed Garden
icon: mdi:watering-can
min: 30
max: 60
buffer: 5
```

## Options

| Option | Default | Description |
| --- | --- | --- |
| `entity` | required | Soil moisture sensor entity. |
| `name` | Entity friendly name | Tile label. Falls back to the entity ID when the state has no friendly name. |
| `icon` | `mdi:watering-can` | Icon shown at the left of the tile. |
| `min` | `30` | Lower bound of the safe range, as a percentage. |
| `max` | `60` | Upper bound of the safe range, as a percentage. |
| `buffer` | `5` | Width of the warning band inside each edge of the safe range, in percentage points. Set to `0` for a single flat green band between `min` and `max`. |

`min` must be at least 0, `max` at most 100, and `min` less than `max`. `buffer` must be at least 0 and at most half the distance between `min` and `max`. The visual editor uses the same options.

Readings below `min` shade from red at 0% to orange just under `min`. Readings inside the safe range shade from orange at `min` to green at `min + buffer`, stay green through the middle, then shade back to orange at `max`. Readings above `max` shade from orange just over `max` back to red at 100%. Unknown, unavailable, and non-numeric states show the state text without a percent sign on a neutral background.
