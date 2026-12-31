# Thermostat

Controls a Home Assistant climate entity with a large current temperature, selectable heat and cool targets, a range track with minus/plus step buttons, mode buttons, an optional fan control, and an optional auxiliary heat indicator.

![Thermostat card showing selectable heat/cool targets and step buttons](images/thermostat-card.png)

The screenshot shows heat/cool mode with auxiliary heat, plus heat mode with the fan on.

In the sections view, this card is intentionally fixed to a **full-width single column, 6 rows high**. Other sizes are not supported. Height and width resizing are locked so it stays on the approved full-width layout.

Add the card from the dashboard card picker as **Thermostat**, or paste YAML:

```yaml
type: custom:thermostat-card
entity: climate.living_room
name: Living Room
aux_heat_entity: binary_sensor.living_room_aux_heat
```

## Options

| Option | Default | Description |
| --- | --- | --- |
| `entity` | required | Climate entity to control. |
| `name` | Entity friendly name | Card title. Falls back to the entity ID when the climate entity has no friendly name. |
| `aux_heat_entity` | none | Optional `switch` or `binary_sensor` entity. An **Aux heat** pill appears beside the status while this entity is `on`. |

The visual editor exposes the same options.

## Behaviour

- The current temperature appears above the range track, with a dot at the current reading. In heat/cool mode, and in auto mode when the entity reports both `target_temp_low` and `target_temp_high`, the heat target sits to the left of the current temperature and the cool target to its right, with their dots on the track. Single-target modes show one target on the heat or cool side. The dots are visual markers and are not draggable.
- In dual-target modes, click or tap Heat or Cool to select which target to adjust. The selected target and its marker are emphasized, and the round minus and plus buttons beside the track take its warm or cool accent. Click minus or plus, or focus a step button and use the arrow keys, Page Up, Page Down, Home, and End, to change the selected target. Changes use the climate entity's `target_temp_step`, falling back to 0.5°C or 1°F like Home Assistant when the entity does not report one. Targets stay within the entity's min/max temperatures and keep the low target at or below the high target. Each step calls `climate.set_temperature` with `temperature` for single-target modes or `target_temp_low` and `target_temp_high` for dual-target modes.
- Mode buttons show the entity's supported `hvac_modes` in a stable order. Selecting a mode calls `climate.set_hvac_mode`.
- When the climate entity exposes `fan_modes`, a fan button shows the current fan mode and cycles through the available modes with `climate.set_fan_mode`.
- When the entity is off, the current temperature stays visible and the range track is replaced with **System off**. When the entity is missing, unknown, or unavailable, the card shows **Unavailable** and disables its controls.
- Warm and cool accents can be themed with the `--figment-thermostat-warm-color` and `--figment-thermostat-cool-color` CSS custom properties.
