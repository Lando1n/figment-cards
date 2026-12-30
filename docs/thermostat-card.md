# Thermostat

Controls a Home Assistant climate entity with a large current temperature, a setpoint range track, mode buttons, an optional fan control, and an optional auxiliary heat indicator.

![Thermostat card showing heat/cool and heat modes](images/thermostat-card.png)

The screenshot shows heat/cool mode with the live target value popup open and auxiliary heat, plus heat mode with the fan on.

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

- The current temperature appears above the range track with a dot at the current reading. In heat/cool mode, heat and cool handles mark the target range with their values directly underneath. Single-target modes show one handle and value.
- Drag a handle, or focus it and use the arrow keys, Page Up, Page Down, Home, and End, to change the target. While dragging, a tinted value popup above the handle shows the live target about to be set and hides the static value underneath; keyboard adjustments show the same popup briefly. Changes use the climate entity's `target_temp_step`, falling back to 0.5°C or 1°F like Home Assistant when the entity does not report one. Targets stay within the entity's min/max temperatures and keep the low target at or below the high target. Releasing a drag or pressing a key calls `climate.set_temperature` with `temperature` for single-target modes or `target_temp_low` and `target_temp_high` for heat/cool mode.
- Mode buttons show the entity's supported `hvac_modes` in a stable order. Selecting a mode calls `climate.set_hvac_mode`.
- When the climate entity exposes `fan_modes`, a fan button shows the current fan mode and cycles through the available modes with `climate.set_fan_mode`.
- When the entity is off, the current temperature stays visible and the range track is replaced with **System off**. When the entity is missing, unknown, or unavailable, the card shows **Unavailable** and disables its controls.
- Warm and cool accents can be themed with the `--figment-thermostat-warm-color` and `--figment-thermostat-cool-color` CSS custom properties.
