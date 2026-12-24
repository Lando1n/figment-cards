# Weather

Shows the current weather for a `weather` entity, with a temperature graph and a 7-day forecast.

![Weather card](images/weather-card.png)

## What it shows

- Current condition and temperature (large).
- Humidity, and feels-like temperature when the weather entity provides it.
- A background temperature graph over the next N hours (from hourly forecast data, when available). The line color maps temperature from -20°C (white) to 40°C (red).
- A compact 7-day forecast with condition icon, low, range bar, and high.

## Configuration

| Key | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `entity` | weather entity ID | Yes | | The `weather.*` entity to display. |
| `name` | string | No | Entity friendly name | Optional display name. |
| `hours` | number | No | `24` | Number of hours shown in the background temperature graph (6-72). |

```yaml
type: custom:weather-card
entity: weather.home
name: Home
hours: 24
```

## Notes

- The card reads current values from the weather entity (`temperature`, `humidity`, `apparent_temperature`, condition/state).
- Forecasts are shown when the selected weather entity provides them (daily forecast for the 7-day list, hourly forecast for the graph).
