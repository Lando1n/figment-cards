# Figment Cards

A collection of Home Assistant dashboard cards, distributed as one dashboard plugin.

[![Open your Home Assistant instance and open this repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=Lando1n&repository=figment-cards&category=plugin)

## Cards

| Card | What it does |
| --- | --- |
| [Area Climate Card](docs/climate-card.md) | Shows an area's temperature and humidity from Area settings with a selectable primary metric. |
| [Air Purifier](docs/air-purifier-card.md) | Shows air quality and filter life for a purifier fan, with a tap-to-toggle card and fan power popup. |
| [Simple Button](docs/simple-button-card.md) | A compact entity button that lights up when active, with configurable actions. |
| [Routine Button](docs/routine-button-card.md) | A centered button for scripts and scenes with a short run animation. |
| [Dimmer Button](docs/dimmer-button-card.md) | A compact light button with a popup for brightness and color presets. |
| [Server Rack](docs/server-rack-card.md) | A compact server rack status row with temperature, humidity, and fan toggles. |
| [Gas Price](docs/gas-price-card.md) | Shows regular, mid-grade, premium, and diesel prices from GasBuddy sensors with each grade's recent low. |
| [Proxmox Status](docs/proxmox-status-card.md) | Shows Proxmox VE node statuses with each node's virtual machine statuses nested underneath. |
| [Soil Moisture](docs/soil-moisture-card.md) | Shows a soil moisture sensor as a one-row tile with threshold-based background colours. |
| [Team Tracker](docs/teamtracker-card.md) | Shows live sports scores and game states from a `ha-teamtracker` sensor. |
| [Thermostat](docs/thermostat-card.md) | Controls a climate entity with current temperature, heat/cool setpoints, modes, optional fan, and auxiliary heat status. |
| [Weather](docs/weather-card.md) | Shows current weather, a temperature graph, and a daily forecast for a `weather` entity. |
| [Uptime Timeline](docs/uptime-timeline-card.md) | Shows a binary sensor's recent on/off history as a minimal timeline bar. |
| [Task List](docs/task-list-card.md) | Shows open tasks from a to-do list with due dates, quick completion, and a five-second undo. |

The bundle installs as one Dashboard plugin. Cards appear in the picker and work without a backing integration when you point them at entities from your own sensors or helpers.

## Installation

Open **Settings** → **Marketplace** in Home Assistant and add `Lando1n/figment-cards` from a link, then install **Figment Cards**. The badge at the top of this page opens the repository in your Marketplace. On Home Assistant 2026.10 or older, add `Lando1n/figment-cards` as a custom repository in HACS with the **Dashboard** category instead.

For manual installation, copy `dist/figment-cards.js` to your Home Assistant `config/www` directory and add `/local/figment-cards.js` as a JavaScript module resource in dashboards.

## Development

Node 22 is required.

```sh
npm ci
npm run build
npm run test:cards
```

Sources live in `src/`. The build writes `dist/figment-cards.js`, which is committed.

## License

GPL-3.0. The Team Tracker card is ported from [ha-offline-teamtracker-card](https://github.com/Lando1n/ha-offline-teamtracker-card), based on [ha-teamtracker-card](https://github.com/vasqued2/ha-teamtracker-card) by vasqued2 and contributors, which in turn was based on [ha-nfl-card](https://github.com/D34DC3N73R/ha-nfl-card) by D34DC3N73R.
