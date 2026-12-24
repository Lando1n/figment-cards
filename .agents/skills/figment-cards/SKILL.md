---
name: hass-cards
description: Building, changing, testing, or documenting dashboard cards in this monorepo. Use for card source, bundle, mock hass, jsdom test, screenshot, or docs work.
---

# Figment Cards

## Bundle anatomy

- `src/index.js` is the entry point for the single IIFE bundle. Import every card entry from `src/cards/<card-name>/index.js` here.
- `npm run build` runs `scripts/build.cjs`, which calls esbuild and writes `dist/figment-cards.js`. Commit the rebuilt file with the source change.
- `dist/figment-cards.js` is the HACS plugin file. HACS requires a JS file matching the repository name, `figment-cards.js`, in `dist/` or the repo root.
- `src/index.js` ensures `window.customCards` is an array. Each card module pushes one entry with `type`, `name`, `description`, and `preview: true`, and defines the matching custom element.
- Cards define custom elements named `<card-name>-card` without a `hass-cards-` prefix (for example `soil-moisture-card` and `teamtracker-card`). `package.json` has no runtime dependencies; Lit is bundled into `dist/figment-cards.js` by esbuild and stays in `devDependencies`.

## Card module template

Use this shape for a new card in `src/cards/<card-name>/index.js`, then import it from `src/index.js`:

```js
class ExampleCard extends HTMLElement {
  static getStubConfig() {
    return { entity: "" };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", label: "Entity", required: true, selector: { entity: {} } },
      ],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = {};
  }

  setConfig(config) {
    if (!config.entity) {
      throw new Error("entity is required");
    }
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    this._render();
  }

  getGridOptions() {
    return { columns: 12, rows: 1, min_rows: 1 };
  }

  _render() {
    if (!this.shadowRoot) {
      return;
    }
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        .wrap { padding: 16px; }
      </style>
      <ha-card>
        <div class="wrap">State: ${this._hass?.states?.[this._config.entity]?.state ?? "unknown"}</div>
      </ha-card>
    `;
  }
}

customElements.define("example-card", ExampleCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "example-card",
  name: "Example",
  description: "Short sentence for the card picker.",
  preview: true,
});
```

Edit the template to match the real config and behavior. Do not leave placeholder names or demo text in shipped code.

## Card patterns

- Use a `<card-name>-card` custom element name without a repository prefix, and keep it stable so existing dashboards do not break. Push a `window.customCards` entry whose `type` matches the element name. Add `getStubConfig()` and `getConfigForm()` for the visual editor. Every form field needs a `selector` or `type` so Home Assistant renders it. Implement `getGridOptions()` with a numeric `rows` value to allow height resizing in the sections view.
- Render inside `ha-card` with Home Assistant CSS variables. Cards normally render edge to edge with no duplicate title heading.
- Preserve in-progress input values across `hass` updates. Capture values before replacing `innerHTML` and restore them after.
- Expand and collapse panels in place. A submit success should collapse the panel and emit a `hass-notification` toast. Show inline errors and stay open on failure.
- Start intervals in `connectedCallback` and clear them in `disconnectedCallback`. Update only text nodes on each tick, never re-render inputs.
- Namespace `localStorage` keys by card type and entity or device ID.
- Use inline SVG icons with `currentColor`. Do not use color emoji as UI icons.
- Keep config options minimal and exact. Verify service names and entity attributes against the integration or library before using them.

## Testing

- `npm run test:cards` rebuilds the bundle through `pretest:cards`, then runs `tests-js/cards.test.cjs` in jsdom.
- The harness loads `dist/figment-cards.js` and checks the `window.customCards` registration. Add a section per card that creates the element, assigns a mock `hass`, and asserts DOM and payload behavior through recorded `callService` and `callWS` calls.
- The `tick()` helper waits 10 ms regardless of arguments. Use explicit `setTimeout` sleeps for timing checks.
- CI rebuilds the bundle and fails if `dist/figment-cards.js` differs from the committed file.

## Docs and screenshots

- Every card gets `docs/<card-name>.md` with embedded screenshots from `docs/images/`.
- Add the card to the README card table with its docs link.
- Screenshots are rendered headlessly from the shipped bundle with a mock `hass` using Puppeteer and chrome-headless-shell, matching the huckleberry-homeassistant workflow. Regenerate them whenever visuals change and view the new images before committing.
