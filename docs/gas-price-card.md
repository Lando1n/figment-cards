# Gas Price card

Shows current regular, mid-grade, premium, and diesel fuel prices from [GasBuddy](https://github.com/firstof9/ha-gasbuddy) sensors, along with the lowest price each grade reached over a configurable recent window. Set any fuel entity to leave that grade off the card; only the configured grades are displayed.

In the sections view, the card recommends a 12-column width with rows sized to the configured fuel grades, and the layout stretches to fill the cell you choose.

![Gas Price card showing current prices and recent lows for two stations](images/gas-price-card.png)

The screenshot shows a station with all four grades and a 7-day low, plus a station with only regular and diesel configured and a 14-day low.

Add the card from the dashboard card picker as **Gas Price**, or paste YAML:

```yaml
type: custom:gas-price-card
name: Shell Main St
regular: sensor.shell_main_st_regular_gas
midgrade: sensor.shell_main_st_midgrade_gas
premium: sensor.shell_main_st_premium_gas
diesel: sensor.shell_main_st_diesel
days: 7
```

## Options

| Option | Default | Description |
| --- | --- | --- |
| `name` | First configured entity's friendly name | Station label shown at the top of the card. |
| `regular` | unset | GasBuddy regular gas price sensor. Omit to hide regular. |
| `midgrade` | unset | GasBuddy mid-grade gas price sensor. Omit to hide mid-grade. |
| `premium` | unset | GasBuddy premium gas price sensor. Omit to hide premium. |
| `diesel` | unset | GasBuddy diesel price sensor. Omit to hide diesel. |
| `days` | `7` | Number of days to look back for each grade's lowest price. Must be a whole number from 1 to 30. |

At least one of `regular`, `midgrade`, `premium`, or `diesel` is required. The visual editor exposes the same options.

Current prices are read from each sensor's state and formatted using its `unit_of_measurement` (for example `USD/gallon` or `EUR/liter`). The recent low is loaded from Home Assistant's recorder history through the `history/history_during_period` WebSocket command. The current price is always included in the low, so if recorder history is unavailable the card still shows the current price as the low.
