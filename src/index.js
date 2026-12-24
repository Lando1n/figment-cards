// Entry point for the Hass Cards bundle.
// Import each card entry here so it is included in dist/hass-cards.js.
import "./cards/climate-card/index.js";
import "./cards/gas-price-card/index.js";
import "./cards/proxmox-status-card/index.js";
import "./cards/soil-moisture-card/index.js";
import "./cards/teamtracker-card/index.js";
import "./cards/weather-card/index.js";

window.customCards = window.customCards || [];
