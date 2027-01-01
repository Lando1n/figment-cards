# Task List card

Shows the open tasks from any Home Assistant `todo` entity, Microsoft To Do style: a title and count pill up top, a divider, then one row per task with a circular check button and its due date. Checking a task completes it; the row turns into an **Undo** bar in the same spot for five seconds, and tapping the bar marks the task as needing action again. Completed tasks are not shown.

The number of visible tasks adapts to the height of the card: taller cards show more rows, and any remaining open tasks are summarised by a “+N more” footer. The pill always shows the total number of open tasks.

In the sections view the card defaults to 12 columns by 4 rows and supports the 2×12 and 2×6 layouts (rows × columns), resizing down to two rows tall. **The 1×12 layout (one row tall) is not supported** — the card requires at least two rows, so a one-row compact strip is skipped by design.

![Task List card showing open tasks with due dates at two sizes, plus the undo bar after completing a task](images/task-list-card.png)

Add the card from the dashboard card picker as **Task List**, or paste YAML:

```yaml
type: custom:task-list-card
entity: todo.tasks
name: Tasks
```

## Options

| Option | Default | Description |
| --- | --- | --- |
| `entity` | unset | The `todo` entity whose open tasks are shown. Required. |
| `name` | The entity's friendly name, or `Tasks` | Title shown at the top of the card. |

The visual editor exposes the same options.

## Behaviour

- Tasks are read live from the entity through Home Assistant's `todo/item/subscribe` WebSocket subscription (falling back to `todo/item/list`), so changes from other clients appear immediately. Tasks are shown in the list's own order, filtered to open (`needs_action`) items.
- Due dates are labelled relative to today: overdue tasks show “Overdue ·” with the date in red, today's tasks show “Today”, tomorrow's show “Tomorrow”, and later tasks show the weekday and date. Tasks without a due date omit the date line.
- A repeat icon at the right edge of a row marks recurring tasks. Core `todo` items do not expose recurrence, so core lists never show the badge; integrations that do expose it are supported — for example, [MS365-ToDo](https://github.com/RogerSelwyn/MS365-ToDo) tasks are matched through the entity's `all_todos` attribute (`is_recurring`, keyed by `todo_id`).
- Completing and undoing use the `todo.update_item` service with `status: completed` / `status: needs_action`, and submit immediately — the undo bar genuinely reverts the completion. If the entity does not support updating items, the check buttons are disabled.
- When no open tasks remain, the card switches to an “All done” state; a missing or unavailable entity shows a neutral unavailable state.
