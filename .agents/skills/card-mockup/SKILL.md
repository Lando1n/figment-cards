---
name: card-mockup
description: Mock up a new Figment card before implementing it. Use when proposing a new card or a major visual redesign and the user should see and approve a rendered image before source code is added.
---

# Card mockup

Produce a visual mockup the user can approve before touching `src/`, `dist/`, or docs. The mockup is a throwaway artifact; the real implementation follows only after explicit approval.

## 1. Confirm the design inputs

Before drawing anything, make sure these are clear (ask the user when there are real alternatives or trade-offs):

- Card name, purpose, and the single thing it should communicate at a glance.
- Required config (entity/integration) and which entity attributes or service payloads it needs. Verify them against the backing integration or library; never guess.
- States/variants to show (normal, warning/error, unavailable, loading, expanded panel, etc.).
- Size/shape: expected `getGridOptions()` footprint (columns/rows) and whether it should resize.

Keep the config minimal. Do not invent options "for later".

## 2. Build a standalone HTML mockup

Do not create or modify card source for the mockup. Work in a temp directory:

```sh
mkdir -p /tmp/opencode/card-mockup-<card-name>
```

Write `/tmp/opencode/card-mockup-<card-name>/mockup.html` as a self-contained page that reproduces the card's shadow-DOM markup and styles. It should look like the real card would look inside Home Assistant.

Use this skeleton (adapt the card markup/styles; keep the HA variable set):

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Card mockup</title>
  <style>
    :root {
      color-scheme: dark;
      --primary-text-color: #e1e1e1;
      --secondary-text-color: #9b9b9b;
      --ha-card-background: #1c1c1c;
      --ha-card-border-radius: 12px;
      --ha-card-border-color: rgba(255, 255, 255, 0.12);
      --ha-card-box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
      --card-primary-color: #03a9f4;
      --primary-background-color: #111111;
      --divider-color: rgba(255, 255, 255, 0.12);
      --success-color: #4caf50;
      --warning-color: #ff9800;
      --error-color: #f44336;
    }
    body {
      margin: 0;
      padding: 24px;
      background: var(--primary-background-color);
      font-family: "Noto Sans", Roboto, sans-serif;
      color: var(--primary-text-color);
    }
    .row { display: flex; gap: 16px; flex-wrap: wrap; align-items: flex-start; }
    .variant { width: 320px; } /* match the intended grid width */
    .label {
      margin: 0 0 8px;
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    /* ha-card shim: real HA provides this element; the mockup styles it. */
    ha-card {
      display: block;
      background: var(--ha-card-background);
      border-radius: var(--ha-card-border-radius);
      border: 1px solid var(--ha-card-border-color);
      box-shadow: var(--ha-card-box-shadow);
      color: var(--primary-text-color);
      overflow: hidden;
    }
  </style>
</head>
<body>
  <div class="row">
    <div class="variant">
      <p class="label">Normal</p>
      <ha-card>
        <!-- paste the card's inner markup here -->
      </ha-card>
    </div>
    <!-- add more .variant blocks for other states -->
  </div>
</body>
</html>
```

Mockup rules:

- Match real card conventions: render inside `ha-card`, use Home Assistant CSS variables, no duplicate title heading unless the design calls for one, inline SVG icons with `currentColor` (no emoji icons).
- Show every meaningful state as a labeled variant in the same image so the user can judge the full behaviour at once.
- Size each variant to the card's intended footprint (sections grid is 12 columns wide; a 12-column card is roughly full width, a 6-column card roughly half). Set an explicit width on `.variant` so the render is stable.
- Use realistic sample data. Do not use real private addresses or credentials; plausible placeholder values are fine.
- If the card is Lit-based in implementation, the mockup can still be plain HTML/CSS; the goal is visual approval, not running component code.

## 3. Render the mockup to a PNG

Screenshot the HTML with a headless browser. A reliable way from this repo (Node 22 available, no project dependency change needed) is Puppeteer via `npx`:

```sh
cat > /tmp/opencode/card-mockup-<card-name>/render.mjs <<'EOF'
import puppeteer from "puppeteer";
import path from "node:path";

const dir = path.dirname(new URL(import.meta.url).pathname);
const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 800, deviceScaleFactor: 2 });
await page.goto(`file://${dir}/mockup.html`, { waitUntil: "networkidle0" });
const body = await page.$("body");
await body.screenshot({ path: `${dir}/mockup.png` });
await browser.close();
console.log(`${dir}/mockup.png`);
EOF
npx -y puppeteer@24 node /tmp/opencode/card-mockup-<card-name>/render.mjs
```

Notes:

- The first run may download a browser; that is expected. If a Chrome/Chromium binary is already available, you can pass `executablePath` to `puppeteer.launch()` instead.
- If the mockup is taller than the viewport, screenshot the `body` element (as above) rather than the viewport so nothing is clipped. Adjust the viewport width to fit the number of variants.
- Keep the output under `/tmp/opencode/`.

## 4. Display the image for approval

After rendering, show the image to the user by reading the PNG file with the `read` tool (it renders images inline):

- `read` `/tmp/opencode/card-mockup-<card-name>/mockup.png`

Then ask the user to approve the mockup or request changes. Be specific about what you want confirmed (layout, states shown, information hierarchy, config surface) when there is more than one reasonable direction.

Do not proceed to implementation until the user approves.

## 5. Iterate or implement

- **Changes requested:** edit `mockup.html`, re-render, display the new PNG, and ask again.
- **Approved:** implement the real card following the `figment-cards` skill (`src/cards/<name>/index.js`, import in `src/index.js`, build, jsdom tests, docs page, real screenshots in `docs/images/`, README entry). The throwaway mockup can be discarded.

## What not to do

- Do not touch `src/`, `dist/figment-cards.js`, `docs/images/`, or the README for a mockup-only review.
- Do not guess Home Assistant entity attributes, service names, or integration behavior in the mockup's sample data; confirm them first.
- Do not present a mockup as the final card. Real screenshots in `docs/images/` are generated from the shipped bundle after implementation.
