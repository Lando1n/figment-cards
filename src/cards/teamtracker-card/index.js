// Teamtracker card: displays real-time sports scores from a ha-teamtracker
// sensor. Ported from ha-offline-teamtracker-card (GPL-3.0).
import { LitElement } from "lit";
import { VERSION } from "./const.js";
import { renderBye } from "./render_bye.js";
import {
  renderMissingConfig,
  renderMissingObj,
  renderStateInvalid,
  renderStateUnavailable,
} from "./render_error.js";
import { renderIn } from "./render_in.js";
import { renderNotFound } from "./render_not_found.js";
import { renderPost } from "./render_post.js";
import { renderPre } from "./render_pre.js";
import { initCardData, setCardFormat, setDefaults, setStartInfo } from "./set_defaults.js";
import { setSportData } from "./set_sports.js";
import { cardStyles } from "./styles.js";
import { Translator } from "./translator.js";

export class TeamTrackerCard extends LitElement {
  static get properties() {
    return {
      hass: { attribute: false },
      _config: { state: true },
    };
  }

  static get styles() {
    return cardStyles;
  }

  static getStubConfig() {
    return { entity: "" };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: "entity",
          label: "Teamtracker sensor",
          required: true,
          selector: { entity: { domain: "sensor" } },
        },
        { name: "card_title", label: "Title override", selector: { text: {} } },
        {
          name: "home_side",
          label: "Home side",
          selector: {
            select: {
              options: [
                { value: "", label: "Team on Left" },
                { value: "left", label: "Home on Left" },
                { value: "right", label: "Home on Right" },
              ],
            },
          },
        },
        { name: "show_league", label: "Show league", selector: { boolean: {} } },
        { name: "show_rank", label: "Show rank", selector: { boolean: {} } },
        { name: "show_timeouts", label: "Show timeouts", selector: { boolean: {} } },
        { name: "outline", label: "Outline team colours", selector: { boolean: {} } },
        { name: "outline_color", label: "Outline colour", selector: { text: {} } },
        { name: "team_url", label: "Team URL override", selector: { text: {} } },
        { name: "opponent_url", label: "Opponent URL override", selector: { text: {} } },
        { name: "bottom_url", label: "Bottom URL override", selector: { text: {} } },
        { name: "debug", label: "Show debug info", selector: { boolean: {} } },
      ],
    };
  }

  constructor() {
    super();
    this._config = undefined;
    this._actionConfig = undefined;
    this._handleDoubleClick = this._handleDoubleClick.bind(this);
  }

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener("dblclick", this._handleDoubleClick);
  }

  disconnectedCallback() {
    this.removeEventListener("dblclick", this._handleDoubleClick);
    super.disconnectedCallback();
  }

  setConfig(config) {
    if (!config || typeof config !== "object") {
      throw new Error("Invalid configuration");
    }
    const entity = typeof config.entity === "string" ? config.entity.trim() : "";

    this._config = { ...config, entity };
    this._actionConfig = {
      entity: this._config.entity,
      double_tap_action: {
        action: "more-info",
      },
    };
  }

  getCardSize() {
    const stateObj = this.hass?.states?.[this._config?.entity];

    switch (stateObj?.state) {
      case "PRE":
        return 7;
      case "IN":
        return 10;
      case "POST":
        return 5;
      case "BYE":
        return 4;
      case "NOT_FOUND":
        return 4;
      default:
        return 4;
    }
  }

  getGridOptions() {
    const stateObj = this.hass?.states?.[this._config?.entity];
    let rows = 3;
    switch (stateObj?.state) {
      case "PRE":
        rows = 5;
        break;
      case "IN":
        rows = stateObj.attributes?.sport === "baseball" ? 8 : 7;
        break;
      case "POST":
        rows = 4;
        break;
      default:
        rows = 3;
        break;
    }
    return {
      columns: 12,
      rows,
      min_rows: 3,
    };
  }

  render() {
    if (!this._config) {
      return renderMissingConfig();
    }
    if (!this._config.entity) {
      return renderMissingObj("");
    }
    if (!this.hass) {
      return renderMissingConfig();
    }

    const stateObj = this.hass.states?.[this._config.entity];
    if (!stateObj) {
      return renderMissingObj(this._config.entity);
    }
    if (stateObj.state == "unavailable") {
      return renderStateUnavailable(this._config.entity);
    }

    const o = {};
    const c = {};

    o.cardTitle = this._config.card_title || "";
    o.outline = this._config.outline;
    o.outlineColor = this._config.outline_color || "#ffffff";
    o.showLeague = this._config.show_league;
    o.homeSide = String(this._config.home_side ?? "").toUpperCase();
    o.teamURL = this._config.team_url;
    o.opponentURL = this._config.opponent_url;
    o.bottomURL = this._config.bottom_url;
    o.show_timeouts = this._config.show_timeouts !== false;
    o.show_rank = this._config.show_rank !== false;
    o.debug = this._config.debug;
    o.darkMode = this.hass.themes?.darkMode;

    let team = 1;
    let oppo = 2;
    if (
      (o.homeSide == "RIGHT" && stateObj.attributes.team_homeaway == "home") ||
      (o.homeSide == "LEFT" && stateObj.attributes.opponent_homeaway == "home")
    ) {
      team = 2;
      oppo = 1;
    }

    const lang =
      this.hass.selectedLanguage ||
      this.hass.language ||
      (typeof navigator !== "undefined" ? navigator.language : null) ||
      "en";
    const locale = this.hass.locale || {};
    const time_format = locale.time_format || "language";
    const t = new Translator(lang);

    let sport = stateObj.attributes.sport || "default";
    if (t.translate(sport + ".startTerm") == "{" + sport + ".startTerm" + "}") {
      sport = "default";
    }

    let server_time_zone = null;
    if (locale.time_zone == "server") {
      server_time_zone = this.hass.config?.time_zone || null;
    }

    initCardData(c);
    setStartInfo(c, stateObj, t, lang, time_format, server_time_zone);
    setCardFormat(o, c);
    setDefaults(t, lang, stateObj, c, o, sport, team, oppo);
    setSportData(sport, t, stateObj, c, team, oppo);
    c.state = stateObj.state;

    if (stateObj.attributes.league) {
      if (stateObj.attributes.league.includes("NCAA")) {
        c.notFoundLogo = "https://a.espncdn.com/i/espn/misc_logos/500/ncaa.png";
      }
    }

    if (Math.max(String(c.score[1]).length, String(c.score[2]).length) > 4) {
      c.scoreSize = "2em";
    }

    if (o.debug) {
      const lastUpdate = new Date(stateObj.attributes.last_update);
      let updateTime = lastUpdate.toLocaleTimeString(lang, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      if (server_time_zone) {
        updateTime = lastUpdate.toLocaleTimeString(lang, {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          timeZone: server_time_zone,
        });
      }
      c.title = this._config.entity + " " + c.title + "(";
      if (stateObj.attributes.api_message) {
        c.title = c.title + stateObj.attributes.api_message[0];
      }
      c.title = c.title + updateTime + ") " + VERSION;
    }

    switch (stateObj.state) {
      case "PRE":
        return renderPre(c);
      case "IN":
        return renderIn(c);
      case "POST":
        return renderPost(c);
      case "BYE":
        return renderBye(c);
      case "NOT_FOUND":
        return renderNotFound(c);
      default:
        return renderStateInvalid(c);
    }
  }

  _handleDoubleClick() {
    if (!this._actionConfig) {
      return;
    }

    this.dispatchEvent(
      new CustomEvent("hass-action", {
        bubbles: true,
        composed: true,
        detail: {
          config: this._actionConfig,
          action: "double_tap",
        },
      })
    );
  }
}

customElements.define("teamtracker-card", TeamTrackerCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "teamtracker-card",
  name: "Team Tracker",
  description: "Show real-time sports scores from a ha-teamtracker sensor.",
  preview: true,
});
