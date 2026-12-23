const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const BUNDLE_PATH = path.join(__dirname, "..", "dist", "hass-cards.js");

let failures = 0;
function check(name, condition, detail) {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? " :: " + detail : ""}`);
  }
}

(async () => {
  check("bundle exists", fs.existsSync(BUNDLE_PATH));
  const code = fs.readFileSync(BUNDLE_PATH, "utf8");
  check("bundle is not empty", code.trim().length > 0);

  const dom = new JSDOM("<!doctype html><body></body>", {
    url: "http://localhost:8123/",
    runScripts: "dangerously",
    pretendToBeVisual: true,
  });
  const { window } = dom;

  window.eval(code);

  check("customCards is an array", Array.isArray(window.customCards));

  const seen = new Set();
  for (const card of window.customCards || []) {
    check("card entry has type", typeof card.type === "string" && card.type.length > 0);
    check(`card type is unique: ${card.type}`, !seen.has(card.type));
    seen.add(card.type);
    check(`card element is defined: ${card.type}`, !!window.customElements.get(card.type));
    check(
      `card entry has picker fields: ${card.type}`,
      typeof card.name === "string" &&
        card.name.length > 0 &&
        typeof card.description === "string" &&
        card.description.length > 0 &&
        card.preview === true
    );
  }

  // Add per-card sections below. Create the card element, call setConfig with
  // test config, assign a mock hass that records callService and callWS, then
  // assert DOM and payload behavior.

  console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((err) => {
  console.error("HARNESS ERROR", err);
  process.exit(2);
});
