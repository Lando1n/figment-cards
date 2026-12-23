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

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

function throws(fn) {
  try {
    fn();
    return false;
  } catch {
    return true;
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
  const { document } = window;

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

  // ---- Soil moisture card ----
  const SoilCard = window.customElements.get("hass-cards-soil-moisture-card");
  check("soil moisture element registered", !!SoilCard);
  check(
    "soil moisture customCards entry",
    (window.customCards || []).some(
      (card) =>
        card.type === "hass-cards-soil-moisture-card" &&
        card.name === "Hass Cards Soil Moisture" &&
        card.preview === true
    )
  );

  const stub = SoilCard.getStubConfig();
  check(
    "soil moisture stub config",
    stub.entity === "" &&
      stub.icon === "mdi:watering-can" &&
      stub.min === 30 &&
      stub.max === 60 &&
      stub.buffer === 5,
    JSON.stringify(stub)
  );
  const form = SoilCard.getConfigForm();
  const formFields = form.schema.map((field) => field.name);
  check(
    "soil moisture config form fields",
    ["entity", "name", "icon", "min", "max", "buffer"].every((name) =>
      formFields.includes(name)
    ) && form.schema.find((field) => field.name === "entity").required === true,
    JSON.stringify(formFields)
  );
  const nameField = form.schema.find((field) => field.name === "name");
  check(
    "soil moisture config form has name text field",
    nameField?.selector?.text !== undefined &&
      form.schema.every((field) => field.selector !== undefined),
    JSON.stringify(form.schema)
  );

  const soilConfig = {
    entity: "sensor.shed_garden_soil_moisture",
    name: "Shed Garden",
    icon: "mdi:watering-can",
  };
  const soilHass = (state, attributes = {}) => ({
    states: {
      "sensor.shed_garden_soil_moisture": {
        state: String(state),
        attributes: { friendly_name: "Shed Garden Soil Moisture", ...attributes },
      },
    },
  });

  function makeSoilCard(config, hass) {
    const el = document.createElement("hass-cards-soil-moisture-card");
    el.setConfig(config);
    document.body.appendChild(el);
    if (hass) {
      el.hass = hass;
    }
    return el;
  }

  const soilEl = makeSoilCard(soilConfig, soilHass("45"));
  await tick();
  let soilRoot = soilEl.shadowRoot;
  let soilCard = soilRoot.querySelector("ha-card");
  check("soil moisture shadow root exists", !!soilRoot);
  check("soil moisture card renders ha-card", !!soilCard);
  check("soil moisture name rendered", soilRoot.querySelector(".name").textContent === "Shed Garden");
  check(
    "soil moisture icon rendered",
    soilRoot.querySelector("ha-icon").getAttribute("icon") === "mdi:watering-can"
  );
  check("soil moisture value rendered", soilRoot.querySelector(".value").textContent === "45%");
  check(
    "soil moisture safe zone colour",
    soilCard.dataset.zone === "safe" &&
      (soilCard.getAttribute("style") || "").includes("hsla(120, 100%, 40%, 0.2)"),
    soilCard.getAttribute("style")
  );
  check("soil moisture card size", soilEl.getCardSize() === 1, String(soilEl.getCardSize()));
  const gridOptions = soilEl.getGridOptions();
  check(
    "soil moisture grid size allows width and height resizing",
    gridOptions.columns === 12 &&
      gridOptions.rows === 1 &&
      gridOptions.min_rows === 1 &&
      gridOptions.min_columns === undefined &&
      gridOptions.max_columns === undefined &&
      gridOptions.max_rows === undefined,
    JSON.stringify(gridOptions)
  );
  check(
    "soil moisture card fills its grid cell height",
    soilRoot.querySelector("style").textContent.includes("height: 100%")
  );

  soilEl.hass = soilHass("15");
  soilRoot = soilEl.shadowRoot;
  soilCard = soilRoot.querySelector("ha-card");
  check("soil moisture low value shown", soilRoot.querySelector(".value").textContent === "15%");
  check(
    "soil moisture low zone colour",
    soilCard.dataset.zone === "low" &&
      (soilCard.getAttribute("style") || "").includes("hsla(17.5, 100%, 50%, 0.2)"),
    soilCard.getAttribute("style")
  );

  soilEl.hass = soilHass("80");
  soilRoot = soilEl.shadowRoot;
  soilCard = soilRoot.querySelector("ha-card");
  check("soil moisture high value shown", soilRoot.querySelector(".value").textContent === "80%");
  check(
    "soil moisture high zone colour",
    soilCard.dataset.zone === "high" &&
      (soilCard.getAttribute("style") || "").includes("hsla(17.5, 100%, 50%, 0.2)"),
    soilCard.getAttribute("style")
  );

  const colourCases = [
    ["30", "safe", "hsla(35, 100%, 40%, 0.2)"],
    ["32.5", "safe", "hsla(77.5, 100%, 40%, 0.2)"],
    ["57.5", "safe", "hsla(77.5, 100%, 40%, 0.2)"],
    ["60", "safe", "hsla(35, 100%, 40%, 0.2)"],
    ["100", "high", "hsla(0, 100%, 50%, 0.2)"],
  ];
  for (const [value, zone, colour] of colourCases) {
    const el = makeSoilCard(soilConfig, soilHass(value));
    const card = el.shadowRoot.querySelector("ha-card");
    check(
      `soil moisture ${value} is ${zone} with ${colour}`,
      card.dataset.zone === zone &&
        (card.getAttribute("style") || "").includes(colour),
      `${card.dataset.zone} ${card.getAttribute("style")}`
    );
  }

  const customEl = makeSoilCard(
    {
      entity: "sensor.shed_garden_soil_moisture",
      min: 20,
      max: 80,
      buffer: 10,
    },
    soilHass("50")
  );
  check(
    "soil moisture custom thresholds use safe colour",
    customEl.shadowRoot
      .querySelector("ha-card")
      .getAttribute("style")
      .includes("hsla(120, 100%, 40%, 0.2)")
  );
  customEl.hass = soilHass("10");
  check(
    "soil moisture custom low threshold colour",
    customEl.shadowRoot.querySelector("ha-card").dataset.zone === "low" &&
      customEl.shadowRoot
        .querySelector("ha-card")
        .getAttribute("style")
        .includes("hsla(17.5, 100%, 50%, 0.2)")
  );
  customEl.hass = soilHass("90");
  check(
    "soil moisture custom high threshold colour",
    customEl.shadowRoot.querySelector("ha-card").dataset.zone === "high" &&
      customEl.shadowRoot
        .querySelector("ha-card")
        .getAttribute("style")
        .includes("hsla(17.5, 100%, 50%, 0.2)")
  );

  const fallbackEl = makeSoilCard({ entity: "sensor.shed_garden_soil_moisture" }, soilHass("45"));
  check(
    "soil moisture name falls back to friendly name",
    fallbackEl.shadowRoot.querySelector(".name").textContent === "Shed Garden Soil Moisture"
  );
  check(
    "soil moisture icon defaults to watering can",
    fallbackEl.shadowRoot.querySelector("ha-icon").getAttribute("icon") === "mdi:watering-can"
  );
  fallbackEl.hass = soilHass("45", { friendly_name: "" });
  check(
    "soil moisture name falls back to entity id",
    fallbackEl.shadowRoot.querySelector(".name").textContent === "sensor.shed_garden_soil_moisture"
  );

  const unavailableEl = makeSoilCard(soilConfig, soilHass("unavailable"));
  const unavailableCard = unavailableEl.shadowRoot.querySelector("ha-card");
  check(
    "soil moisture unavailable shows state without percent",
    unavailableEl.shadowRoot.querySelector(".value").textContent === "unavailable" &&
      !unavailableEl.shadowRoot.textContent.includes("unavailable%")
  );
  check(
    "soil moisture unavailable uses neutral colour",
    unavailableCard.dataset.zone === "unavailable" &&
      (unavailableCard.getAttribute("style") || "").includes("hsla(0, 0%, 50%, 0.2)"),
    unavailableCard.getAttribute("style")
  );
  unavailableEl.hass = soilHass("unknown");
  check(
    "soil moisture unknown shows state without percent",
    unavailableEl.shadowRoot.querySelector(".value").textContent === "unknown" &&
      !unavailableEl.shadowRoot.textContent.includes("unknown%")
  );
  unavailableEl.hass = { states: {} };
  check(
    "soil moisture missing entity shows unavailable",
    unavailableEl.shadowRoot.querySelector(".value").textContent === "unavailable"
  );

  const bufferZeroEl = makeSoilCard(
    { ...soilConfig, buffer: 0 },
    soilHass("45")
  );
  check(
    "soil moisture buffer 0 keeps safe zone green",
    bufferZeroEl.shadowRoot
      .querySelector("ha-card")
      .getAttribute("style")
      .includes("hsla(120, 100%, 40%, 0.2)")
  );
  const stringNumberEl = makeSoilCard(
    { ...soilConfig, min: "20", max: "80", buffer: "10" },
    soilHass("15")
  );
  check(
    "soil moisture accepts numeric strings",
    stringNumberEl.shadowRoot.querySelector("ha-card").dataset.zone === "low" &&
      stringNumberEl.shadowRoot
        .querySelector("ha-card")
        .getAttribute("style")
        .includes("hsla(26.3, 100%, 50%, 0.2)"),
    stringNumberEl.shadowRoot.querySelector("ha-card").getAttribute("style")
  );

  check(
    "soil moisture requires entity",
    throws(() => document.createElement("hass-cards-soil-moisture-card").setConfig({}))
  );
  check(
    "soil moisture rejects invalid range",
    throws(() =>
      document.createElement("hass-cards-soil-moisture-card").setConfig({
        entity: "sensor.shed_garden_soil_moisture",
        min: 60,
        max: 30,
      })
    )
  );
  check(
    "soil moisture rejects max above 100",
    throws(() =>
      document.createElement("hass-cards-soil-moisture-card").setConfig({
        entity: "sensor.shed_garden_soil_moisture",
        max: 101,
      })
    )
  );
  check(
    "soil moisture rejects overlapping buffer",
    throws(() =>
      document.createElement("hass-cards-soil-moisture-card").setConfig({
        entity: "sensor.shed_garden_soil_moisture",
        min: 30,
        max: 60,
        buffer: 20,
      })
    )
  );
  check(
    "soil moisture rejects non-numeric min",
    throws(() =>
      document.createElement("hass-cards-soil-moisture-card").setConfig({
        entity: "sensor.shed_garden_soil_moisture",
        min: "abc",
      })
    )
  );

  console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((err) => {
  console.error("HARNESS ERROR", err);
  process.exit(2);
});
