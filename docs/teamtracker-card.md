# Team Tracker card

Shows live sports scores from a sensor created by the [ha-teamtracker](https://github.com/vasqued2/ha-teamtracker) integration. The card switches between pre-game, in-game, post-game, bye, and no-game layouts, with sport-specific details for football, baseball, basketball, cricket, golf, hockey, MMA, racing, soccer, tennis, and volleyball. Double-click the card to open the sensor's more-info dialog.

![Team Tracker card showing pre-game, in-game, and post-game states](images/teamtracker-card.png)

Add the card from the dashboard card picker as **Team Tracker**, or paste YAML:

```yaml
type: custom:teamtracker-card
entity: sensor.team_tracker
home_side: left
show_league: true
outline: true
outline_color: "#ffe500"
```

In the sections view, the card recommends a 12-column width with rows sized to the current state, and you can still resize its width and height manually. The layout stretches to fill the cell you choose.

Team and opponent logo URLs from the sensor are rewritten to `/local/<filename>` by removing everything through `/i/` from the URL. NHL and NFL team and league logos are bundled with the card so they work offline. For other leagues, copy those logo files into your Home Assistant `config/www` folder at the matching path so they load locally. Player headshots for golf, MMA, racing, and tennis, and fallback images keep their remote URLs.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `entity` | required | Teamtracker sensor entity. |
| `card_title` | Sensor league when `show_league` is true | Custom title at the top of the card. Overrides the league title. |
| `home_side` | Sensor team on the left | `left` or `right`. Forces the home team onto that side of the scoreboard. Leave unset to show the sensor team on the left. |
| `outline` | `false` | Draw team-coloured outlines around timeout and win-probability bars. |
| `outline_color` | `#ffffff` | Outline colour used when `outline` is true. |
| `show_timeouts` | `true` | Show timeout indicators during in-game layouts. |
| `show_rank` | `true` | Show team ranks next to team names. |
| `show_league` | `false` | Use the sensor's league name as the title when `card_title` is unset. |
| `team_url` | Sensor `team_url` | Override the link on the team name and logo. Set to `more-info` to remove the link. |
| `opponent_url` | Sensor `opponent_url` | Override the link on the opponent name and logo. Set to `more-info` to remove the link. |
| `bottom_url` | Sensor `event_url` | Override the link on the bottom section of the card. Set to `more-info` to remove the link. |
| `debug` | `false` | Append the entity ID, last update time, and card version to the title. |

The visual editor exposes the same options. Missing, unavailable, and invalid sensor states render inline messages inside the card.

## Source

Ported from [Lando1n/ha-offline-teamtracker-card](https://github.com/Lando1n/ha-offline-teamtracker-card), which is based on [vasqued2/ha-teamtracker-card](https://github.com/vasqued2/ha-teamtracker-card) by vasqued2 and contributors and [D34DC3N73R/ha-nfl-card](https://github.com/D34DC3N73R/ha-nfl-card) by D34DC3N73R. Distributed under GPL-3.0.
