const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const BUNDLE_PATH = path.join(__dirname, "..", "dist", "figment-cards.js");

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
  const SoilCard = window.customElements.get("soil-moisture-card");
  check("soil moisture element registered", !!SoilCard);
  check(
    "soil moisture customCards entry",
    (window.customCards || []).some(
      (card) =>
        card.type === "soil-moisture-card" &&
        card.name === "Soil Moisture" &&
        card.preview === true
    )
  );

  const stub = SoilCard.getStubConfig();
  check(
    "soil moisture stub config",
    stub.entity === "sensor.soil_moisture" &&
      stub.name === "Garden soil" &&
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
    const el = document.createElement("soil-moisture-card");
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

  const soilStubEl = document.createElement("soil-moisture-card");
  soilStubEl.setConfig(SoilCard.getStubConfig());
  document.body.appendChild(soilStubEl);
  check(
    "soil moisture stub config renders demo preview",
    soilStubEl.shadowRoot.querySelector("ha-card")?.dataset.zone === "safe" &&
      soilStubEl.shadowRoot.querySelector(".name")?.textContent === "Garden soil" &&
      soilStubEl.shadowRoot.querySelector(".value")?.textContent === "42%",
    soilStubEl.shadowRoot.innerHTML
  );
  soilStubEl.remove();
  check(
    "soil moisture rejects invalid range",
    throws(() =>
      document.createElement("soil-moisture-card").setConfig({
        entity: "sensor.shed_garden_soil_moisture",
        min: 60,
        max: 30,
      })
    )
  );
  check(
    "soil moisture rejects max above 100",
    throws(() =>
      document.createElement("soil-moisture-card").setConfig({
        entity: "sensor.shed_garden_soil_moisture",
        max: 101,
      })
    )
  );
  check(
    "soil moisture rejects overlapping buffer",
    throws(() =>
      document.createElement("soil-moisture-card").setConfig({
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
      document.createElement("soil-moisture-card").setConfig({
        entity: "sensor.shed_garden_soil_moisture",
        min: "abc",
      })
    )
  );


  // ---- Gas price card ----
  const GasCard = window.customElements.get("gas-price-card");
  check("gas price element registered", !!GasCard);
  check(
    "gas price customCards entry",
    (window.customCards || []).some(
      (card) =>
        card.type === "gas-price-card" &&
        card.name === "Gas Price" &&
        card.description.includes("GasBuddy") &&
        card.preview === true
    )
  );

  const gasStub = GasCard.getStubConfig();
  check(
    "gas price stub config",
    gasStub.name === "Gas station" &&
      gasStub.regular === "sensor.regular_gas" &&
      gasStub.midgrade === "sensor.midgrade_gas" &&
      gasStub.premium === "sensor.premium_gas" &&
      gasStub.diesel === "" &&
      gasStub.days === 7,
    JSON.stringify(gasStub)
  );
  const gasForm = GasCard.getConfigForm();
  const gasFieldNames = gasForm.schema.map((field) => field.name);
  check(
    "gas price config form fields",
    ["name", "regular", "midgrade", "premium", "diesel", "days"].every((name) =>
      gasFieldNames.includes(name)
    ) && gasForm.schema.every((field) => field.selector !== undefined),
    JSON.stringify(gasForm.schema)
  );
  const gasDaysField = gasForm.schema.find((field) => field.name === "days");
  check(
    "gas price config form days bounds",
    gasDaysField?.selector?.number?.min === 1 &&
      gasDaysField?.selector?.number?.max === 30 &&
      gasDaysField?.selector?.number?.step === 1,
    JSON.stringify(gasDaysField)
  );

  function gasPriceState(price, unit = "USD/gallon", friendlyName = "") {
    return {
      state: String(price),
      attributes: {
        friendly_name: friendlyName,
        unit_of_measurement: unit,
      },
    };
  }

  function makeGasHass(states, historyResolver) {
    const calls = [];
    const hass = {
      states,
      locale: { language: "en-US" },
      language: "en",
      connection: {
        sendMessagePromise(message) {
          calls.push(message);
          if (historyResolver) {
            return Promise.resolve(historyResolver(message));
          }
          return Promise.resolve({});
        },
      },
    };
    return { hass, calls };
  }

  function makeGasCard(config, hass) {
    const el = document.createElement("gas-price-card");
    el.setConfig(config);
    document.body.appendChild(el);
    if (hass) {
      el.hass = hass;
    }
    return el;
  }

  const gasStates = {
    "sensor.station_regular": gasPriceState(3.49, "USD/gallon", "Shell Regular Gas"),
    "sensor.station_midgrade": gasPriceState(3.79, "USD/gallon", "Shell Mid-grade Gas"),
    "sensor.station_premium": gasPriceState(4.19, "USD/gallon", "Shell Premium Gas"),
    "sensor.station_diesel": gasPriceState(4.59, "USD/gallon", "Shell Diesel"),
  };
  const gasConfig = {
    name: "Shell Main St",
    regular: "sensor.station_regular",
    premium: "sensor.station_premium",
    days: 7,
  };
  const gasHistory = {
    "sensor.station_regular": [
      { s: "3.69", t: 1000 },
      { s: "3.29", t: 2000 },
      { s: "unavailable", t: 3000 },
      { s: "", t: 3100 },
    ],
    "sensor.station_premium": [{ state: "4.49", last_updated: 2000 }],
  };
  const firstGasHass = makeGasHass(gasStates, () => gasHistory);
  const gasEl = makeGasCard(gasConfig, firstGasHass.hass);
  await tick();
  check("gas price shadow root exists", !!gasEl.shadowRoot);
  check("gas price card renders ha-card", !!gasEl.shadowRoot.querySelector("ha-card"));
  check(
    "gas price configured station name rendered",
    gasEl.shadowRoot.querySelector(".name").textContent === "Shell Main St"
  );
  check(
    "gas price only configured fuel rows rendered",
    gasEl.shadowRoot.querySelectorAll(".row").length === 2 &&
      Array.from(gasEl.shadowRoot.querySelectorAll(".grade")).map((node) => node.textContent).join(",") ===
        "Regular,Premium" &&
      !gasEl.shadowRoot.textContent.includes("Diesel"),
    gasEl.shadowRoot.textContent
  );
  const gasRows = gasEl.shadowRoot.querySelectorAll(".row");
  check(
    "gas price current and lowest prices rendered",
    gasRows[0].querySelector(".current").textContent === "$3.49" &&
      gasRows[0].querySelector(".low-value").textContent === "$3.29" &&
      gasRows[0].querySelector(".low-label").textContent === "7-day low" &&
      gasRows[1].querySelector(".current").textContent === "$4.19" &&
      gasRows[1].querySelector(".low-value").textContent === "$4.19",
    gasRows[0].textContent + " / " + gasRows[1].textContent
  );
  const gasRequest = firstGasHass.calls[0];
  check(
    "gas price history request payload",
    firstGasHass.calls.length === 1 &&
      gasRequest?.type === "history/history_during_period" &&
      JSON.stringify(gasRequest?.entity_ids) ===
        JSON.stringify(["sensor.station_regular", "sensor.station_premium"]) &&
      gasRequest?.include_start_time_state === true &&
      gasRequest?.significant_changes_only === false &&
      gasRequest?.no_attributes === true &&
      Math.abs(
        new Date(gasRequest.end_time).getTime() -
          new Date(gasRequest.start_time).getTime() -
          7 * 24 * 60 * 60 * 1000
      ) < 5000,
    JSON.stringify(gasRequest)
  );
  const gasGrid = gasEl.getGridOptions();
  check(
    "gas price grid options numeric",
    gasEl.getCardSize() === 3 &&
      gasGrid.columns === 12 &&
      gasGrid.rows === 3 &&
      gasGrid.min_rows === 3,
    JSON.stringify(gasGrid)
  );
  const fullGasEl = makeGasCard({
    name: "All Grades",
    regular: "sensor.station_regular",
    midgrade: "sensor.station_midgrade",
    premium: "sensor.station_premium",
    diesel: "sensor.station_diesel",
  });
  fullGasEl.hass = firstGasHass.hass;
  const fullGasGrid = fullGasEl.getGridOptions();
  check(
    "gas price grid rows follow configured fuel count",
    fullGasEl.getCardSize() === 5 &&
      fullGasGrid.rows === 5 &&
      fullGasGrid.min_rows === 5,
    JSON.stringify(fullGasGrid)
  );
  check(
    "gas price renders mid-grade in grade order",
    Array.from(fullGasEl.shadowRoot.querySelectorAll(".grade"))
      .map((node) => node.textContent)
      .join(",") === "Regular,Mid-grade,Premium,Diesel" &&
      fullGasEl.shadowRoot.querySelector(".row[data-fuel='midgrade'] .current")
        .textContent === "$3.79",
    fullGasEl.shadowRoot.textContent
  );
  check(
    "gas price grades use distinct fuel accents",
    gasEl.shadowRoot.querySelector('.row[data-fuel="regular"]') &&
      gasEl.shadowRoot.querySelector('.row[data-fuel="premium"]') &&
      gasEl.shadowRoot.querySelector("style").textContent.includes("--fuel-color: #34d399") &&
      gasEl.shadowRoot.querySelector("style").textContent.includes("--fuel-color: #c084fc") &&
      gasEl.shadowRoot.querySelector("style").textContent.includes("--fuel-color: #fbbf24") &&
      gasEl.shadowRoot.querySelector("style").textContent.includes("--fuel-color: #60a5fa")
  );
  check(
    "gas price card fills its grid cell height",
    gasEl.shadowRoot.querySelector("style").textContent.includes("height: 100%")
  );
  check(
    "gas price inline svg icon rendered",
    !!gasEl.shadowRoot.querySelector("svg.icon") &&
      gasEl.shadowRoot.querySelector("svg.icon").getAttribute("stroke") === "currentColor"
  );

  const customDaysHass = makeGasHass(
    { "sensor.station_diesel": gasStates["sensor.station_diesel"] },
    () => ({
      "sensor.station_diesel": [
        { s: "4.79", t: 1000 },
        { s: "4.39", t: 2000 },
      ],
    })
  );
  const dieselEl = makeGasCard(
    { diesel: "sensor.station_diesel", days: "14" },
    customDaysHass.hass
  );
  await tick();
  const dieselRows = dieselEl.shadowRoot.querySelectorAll(".row");
  check(
    "gas price diesel only with custom window and name fallback",
    dieselRows.length === 1 &&
      dieselRows[0].querySelector(".grade").textContent === "Diesel" &&
      dieselRows[0].querySelector(".low-label").textContent === "14-day low" &&
      dieselRows[0].querySelector(".current").textContent === "$4.59" &&
      dieselRows[0].querySelector(".low-value").textContent === "$4.39" &&
      dieselEl.shadowRoot.querySelector(".name").textContent === "Shell Diesel",
    dieselEl.shadowRoot.textContent
  );
  check(
    "gas price single fuel uses compact grid rows",
    dieselEl.getCardSize() === 2 &&
      dieselEl.getGridOptions().rows === 2 &&
      dieselEl.getGridOptions().min_rows === 2,
    JSON.stringify(dieselEl.getGridOptions())
  );
  const customDaysRequest = customDaysHass.calls[0];
  check(
    "gas price custom days request window",
    Math.abs(
      new Date(customDaysRequest.end_time).getTime() -
        new Date(customDaysRequest.start_time).getTime() -
        14 * 24 * 60 * 60 * 1000
    ) < 5000 &&
      JSON.stringify(customDaysRequest.entity_ids) === JSON.stringify(["sensor.station_diesel"]),
    JSON.stringify(customDaysRequest)
  );

  let resolvePendingHistory;
  const pendingStates = { "sensor.station_regular": gasStates["sensor.station_regular"] };
  const pendingCalls = [];
  const pendingHass = {
    states: pendingStates,
    locale: { language: "en-US" },
    connection: {
      sendMessagePromise(message) {
        pendingCalls.push(message);
        return new Promise((resolve) => {
          resolvePendingHistory = resolve;
        });
      },
    },
  };
  const pendingEl = makeGasCard(
    { regular: "sensor.station_regular" },
    pendingHass
  );
  check(
    "gas price uses current price before history resolves",
    pendingEl.shadowRoot.querySelector(".low-value").textContent === "$3.49"
  );
  resolvePendingHistory({
    "sensor.station_regular": [
      { s: "3.19", t: 1000 },
      { s: "3.59", t: 2000 },
    ],
  });
  await tick();
  check(
    "gas price updates lowest price after history resolves",
    pendingEl.shadowRoot.querySelector(".low-value").textContent === "$3.19"
  );

  const unavailableHass = makeGasHass(
    { "sensor.station_regular": gasPriceState("unavailable") },
    () => ({
      "sensor.station_regular": [{ s: "3.11", t: 1000 }],
    })
  );
  const gasUnavailableEl = makeGasCard(
    { regular: "sensor.station_regular" },
    unavailableHass.hass
  );
  await tick();
  check(
    "gas price unavailable current still shows history low",
    gasUnavailableEl.shadowRoot.querySelector(".current").textContent === "—" &&
      gasUnavailableEl.shadowRoot.querySelector(".low-value").textContent === "$3.11",
    gasUnavailableEl.shadowRoot.textContent
  );

  const euroHass = makeGasHass({
    "sensor.station_regular": gasPriceState(1.899, "EUR/liter", "Euro Regular"),
  });
  const euroEl = makeGasCard({ regular: "sensor.station_regular" }, euroHass.hass);
  await tick();
  check(
    "gas price formats currency with two decimals from unit of measurement",
    euroEl.shadowRoot.querySelector(".current").textContent.includes("€") &&
      euroEl.shadowRoot.querySelector(".current").textContent.includes("1.90") &&
      !euroEl.shadowRoot.querySelector(".current").textContent.includes("1.899"),
    euroEl.shadowRoot.querySelector(".current").textContent
  );

  check(
    "gas price rejects invalid config object",
    throws(() => document.createElement("gas-price-card").setConfig(null))
  );
  const gasStubEl = document.createElement("gas-price-card");
  gasStubEl.setConfig(GasCard.getStubConfig());
  document.body.appendChild(gasStubEl);
  await tick();
  check(
    "gas price stub config renders demo preview",
    gasStubEl.shadowRoot.querySelector(".name")?.textContent === "Gas station" &&
      gasStubEl.shadowRoot.querySelector('[data-fuel="regular"] .current')?.textContent ===
        "$3.29" &&
      gasStubEl.shadowRoot.querySelector('[data-fuel="regular"] .low-value')?.textContent ===
        "$3.09" &&
      !gasStubEl.shadowRoot.querySelector(".placeholder"),
    gasStubEl.shadowRoot.textContent
  );
  gasStubEl.remove();
  check(
    "gas price rejects invalid days",
    throws(() =>
      document.createElement("gas-price-card").setConfig({
        regular: "sensor.station_regular",
        days: 0,
      })
    ) &&
      throws(() =>
        document.createElement("gas-price-card").setConfig({
          regular: "sensor.station_regular",
          days: 31,
        })
      ) &&
      throws(() =>
        document.createElement("gas-price-card").setConfig({
          regular: "sensor.station_regular",
          days: 7.5,
        })
      ) &&
      throws(() =>
        document.createElement("gas-price-card").setConfig({
          regular: "sensor.station_regular",
          days: "abc",
        })
      )
  );
  check(
    "gas price rejects non-string entity",
    throws(() =>
      document.createElement("gas-price-card").setConfig({
        regular: 42,
      })
    )
  );

  // ---- Proxmox status card ----
  const ProxmoxCard = window.customElements.get("proxmox-status-card");
  check("proxmox status element registered", !!ProxmoxCard);
  check(
    "proxmox status customCards entry",
    (window.customCards || []).some(
      (card) =>
        card.type === "proxmox-status-card" &&
        card.name === "Proxmox Status" &&
        card.description.includes("Proxmox") &&
        card.description.includes("virtual machine") &&
        card.preview === true
    )
  );

  const proxStub = ProxmoxCard.getStubConfig();
  check(
    "proxmox status stub config",
    Array.isArray(proxStub.nodes) && proxStub.nodes.length === 0,
    JSON.stringify(proxStub)
  );

  const proxForm = ProxmoxCard.getConfigForm();
  const proxNodesField = proxForm.schema.find((field) => field.name === "nodes");
  const proxNodeObject = proxNodesField?.selector?.object;
  const proxNodeFields = proxNodeObject?.fields || {};
  const proxVmObject = proxNodeFields.vms?.selector?.object;
  const proxVmFields = proxVmObject?.fields || {};
  check(
    "proxmox status config form nested node and VM lists",
    proxForm.schema.length === 1 &&
      proxNodesField?.required === true &&
      proxNodeObject?.multiple === true &&
      proxNodeFields.entity?.required === true &&
      JSON.stringify(proxNodeFields.entity?.selector?.entity?.domain) ===
        JSON.stringify(["sensor", "binary_sensor"]) &&
      proxNodeFields.name?.selector?.text !== undefined &&
      proxVmObject?.multiple === true &&
      proxVmFields.entity?.required === true &&
      JSON.stringify(proxVmFields.entity?.selector?.entity?.domain) ===
        JSON.stringify(["sensor", "binary_sensor"]) &&
      proxVmFields.name?.selector?.text !== undefined,
    JSON.stringify(proxNodesField)
  );

  check(
    "proxmox status requires at least one node entity",
    throws(() => document.createElement("proxmox-status-card").setConfig({})) &&
      throws(() => document.createElement("proxmox-status-card").setConfig(null)) &&
      throws(() => document.createElement("proxmox-status-card").setConfig([])) &&
      throws(() =>
        document.createElement("proxmox-status-card").setConfig({ nodes: [] })
      ) &&
      throws(() =>
        document.createElement("proxmox-status-card").setConfig({
          nodes: "binary_sensor.pve1_status",
        })
      ) &&
      throws(() =>
        document.createElement("proxmox-status-card").setConfig({ nodes: [null] })
      ) &&
      throws(() =>
        document.createElement("proxmox-status-card").setConfig({
          nodes: [{ entity: "  " }],
        })
      ) &&
      throws(() =>
        document.createElement("proxmox-status-card").setConfig({
          nodes: [{ entity: 42 }],
        })
      )
  );
  check(
    "proxmox status validates nested VM entries",
    throws(() =>
      document.createElement("proxmox-status-card").setConfig({
        nodes: [{ entity: "binary_sensor.pve1_status", vms: "nope" }],
      })
    ) &&
      throws(() =>
        document.createElement("proxmox-status-card").setConfig({
          nodes: [{ entity: "binary_sensor.pve1_status", vms: [null] }],
        })
      ) &&
      throws(() =>
        document.createElement("proxmox-status-card").setConfig({
          nodes: [{ entity: "binary_sensor.pve1_status", vms: [{}] }],
        })
      ) &&
      throws(() =>
        document.createElement("proxmox-status-card").setConfig({
          nodes: [
            {
              entity: "binary_sensor.pve1_status",
              vms: [{ entity: " " }],
            },
          ],
        })
      )
  );

  function proxState(state, friendlyName = "") {
    return {
      state,
      attributes: friendlyName ? { friendly_name: friendlyName } : {},
    };
  }

  const proxStates = {
    "binary_sensor.pve1_status": proxState("on", "pve1 Status"),
    "binary_sensor.pve2_status": proxState("off", "pve2 Status"),
    "sensor.pve3_status": proxState("unknown", "pve3 Status"),
    "sensor.pve4_status": proxState("online"),
    "binary_sensor.vm_home_status": proxState("on", "Home Assistant Status"),
    "sensor.vm_db_status": proxState("suspended", "Database Status"),
    "binary_sensor.vm_media_status": proxState("off", "Media Server Status"),
    "sensor.vm_build_status": proxState("paused", "Build Agent Status"),
    "sensor.vm_stopped_status": proxState("stopped", "Stopped VM Status"),
    "sensor.vm_running_status": proxState("running", "Running VM Status"),
    "sensor.vm_error_status": proxState("io-error", "Error VM Status"),
  };

  function makeProxmoxCard(config, states) {
    const el = document.createElement("proxmox-status-card");
    el.setConfig(config);
    document.body.appendChild(el);
    if (states) {
      el.hass = { states };
    }
    return el;
  }

  const proxConfig = {
    nodes: [
      {
        entity: "binary_sensor.pve1_status",
        name: "Node One",
        vms: [
          { entity: "binary_sensor.vm_home_status", name: "Home Assistant" },
          { entity: "sensor.vm_db_status" },
          { entity: "binary_sensor.vm_missing_status", name: "Missing VM" },
          { entity: "sensor.vm_stopped_status" },
          { entity: "sensor.vm_running_status" },
          { entity: "sensor.vm_error_status" },
        ],
      },
      {
        entity: "binary_sensor.pve2_status",
        vms: [{ entity: "binary_sensor.vm_media_status" }],
      },
      {
        entity: "sensor.pve3_status",
      },
      {
        entity: "sensor.pve4_status",
      },
      {
        entity: "binary_sensor.pve5_missing_status",
      },
    ],
  };
  const proxEl = makeProxmoxCard(proxConfig, proxStates);
  let proxRoot = proxEl.shadowRoot;
  check("proxmox status shadow root exists", !!proxRoot);
  check(
    "proxmox status renders ha-card with Proxmox header",
    !!proxRoot.querySelector("ha-card") &&
      proxRoot.querySelector(".title").textContent === "Proxmox" &&
      !!proxRoot.querySelector(".badge svg.icon")
  );
  check(
    "proxmox status header counts online nodes and running VMs",
    proxRoot.querySelector(".summary").textContent === "2/5 nodes · 2/7 VMs" &&
      proxRoot.querySelector(".summary").getAttribute("aria-label") ===
        "2 of 5 nodes online, 2 of 7 VMs running",
    proxRoot.querySelector(".summary").textContent
  );
  const proxNodes = proxRoot.querySelectorAll(".node");
  check(
    "proxmox status renders each configured node",
    proxNodes.length === 5,
    String(proxNodes.length)
  );
  check(
    "proxmox status node online and name override",
    proxNodes[0].dataset.status === "online" &&
      proxNodes[0].dataset.tone === "up" &&
      proxNodes[0].querySelector(".node-name").textContent === "Node One" &&
      proxNodes[0].querySelector(".status-label").textContent === "Online",
    proxNodes[0].innerHTML
  );
  check(
    "proxmox status node offline and friendly name fallback",
    proxNodes[1].dataset.status === "offline" &&
      proxNodes[1].dataset.tone === "down" &&
      proxNodes[1].querySelector(".node-name").textContent === "pve2 Status" &&
      proxNodes[1].querySelector(".status-label").textContent === "Offline",
    proxNodes[1].innerHTML
  );
  check(
    "proxmox status node unknown state",
    proxNodes[2].dataset.status === "unknown" &&
      proxNodes[2].dataset.tone === "unknown" &&
      proxNodes[2].querySelector(".node-name").textContent === "pve3 Status" &&
      proxNodes[2].querySelector(".status-label").textContent === "Unknown" &&
      !proxNodes[2].querySelector(".vms"),
    proxNodes[2].innerHTML
  );
  check(
    "proxmox status node sensor online and entity id fallback",
    proxNodes[3].dataset.status === "online" &&
      proxNodes[3].dataset.tone === "up" &&
      proxNodes[3].querySelector(".node-name").textContent === "sensor.pve4_status" &&
      proxNodes[3].querySelector(".status-label").textContent === "Online",
    proxNodes[3].innerHTML
  );
  check(
    "proxmox status missing node shows unavailable",
    proxNodes[4].dataset.status === "unavailable" &&
      proxNodes[4].dataset.tone === "unknown" &&
      proxNodes[4].querySelector(".node-name").textContent ===
        "binary_sensor.pve5_missing_status" &&
      proxNodes[4].querySelector(".status-label").textContent === "Unavailable",
    proxNodes[4].innerHTML
  );

  const nodeOneVms = proxNodes[0].querySelectorAll(".vm");
  const nodeTwoVms = proxNodes[1].querySelectorAll(".vm");
  check(
    "proxmox status renders VMs nested inside their node",
    nodeOneVms.length === 6 && nodeTwoVms.length === 1,
    `${nodeOneVms.length} / ${nodeTwoVms.length}`
  );
  check(
    "proxmox status running VM via binary sensor and configured name",
    nodeOneVms[0].dataset.status === "running" &&
      nodeOneVms[0].dataset.tone === "up" &&
      nodeOneVms[0].querySelector(".vm-name").textContent === "Home Assistant" &&
      nodeOneVms[0].querySelector(".status-label").textContent === "Running",
    nodeOneVms[0].innerHTML
  );
  check(
    "proxmox status suspended VM sensor state",
    nodeOneVms[1].dataset.status === "suspended" &&
      nodeOneVms[1].dataset.tone === "idle" &&
      nodeOneVms[1].querySelector(".vm-name").textContent === "Database Status" &&
      nodeOneVms[1].querySelector(".status-label").textContent === "Suspended",
    nodeOneVms[1].innerHTML
  );
  check(
    "proxmox status missing VM shows unavailable",
    nodeOneVms[2].dataset.status === "unavailable" &&
      nodeOneVms[2].dataset.tone === "unknown" &&
      nodeOneVms[2].querySelector(".vm-name").textContent === "Missing VM" &&
      nodeOneVms[2].querySelector(".status-label").textContent === "Unavailable",
    nodeOneVms[2].innerHTML
  );
  check(
    "proxmox status stopped VM sensor state",
    nodeOneVms[3].dataset.status === "stopped" &&
      nodeOneVms[3].dataset.tone === "down" &&
      nodeOneVms[3].querySelector(".vm-name").textContent === "Stopped VM Status" &&
      nodeOneVms[3].querySelector(".status-label").textContent === "Stopped",
    nodeOneVms[3].innerHTML
  );
  check(
    "proxmox status running VM sensor state",
    nodeOneVms[4].dataset.status === "running" &&
      nodeOneVms[4].dataset.tone === "up" &&
      nodeOneVms[4].querySelector(".status-label").textContent === "Running",
    nodeOneVms[4].innerHTML
  );
  check(
    "proxmox status other VM run state is shown as text",
    nodeOneVms[5].dataset.status === "io-error" &&
      nodeOneVms[5].dataset.tone === "idle" &&
      nodeOneVms[5].querySelector(".status-label").textContent === "Io Error",
    nodeOneVms[5].innerHTML
  );
  check(
    "proxmox status off VM binary sensor shows not running",
    nodeTwoVms[0].dataset.status === "not_running" &&
      nodeTwoVms[0].dataset.tone === "down" &&
      nodeTwoVms[0].querySelector(".vm-name").textContent === "Media Server Status" &&
      nodeTwoVms[0].querySelector(".status-label").textContent === "Not running",
    nodeTwoVms[0].innerHTML
  );

  check(
    "proxmox status uses inline currentColor SVG icons",
    proxRoot.querySelector(".badge svg.icon").getAttribute("stroke") === "currentColor" &&
      proxRoot.querySelector(".node-icon svg.icon").getAttribute("stroke") === "currentColor" &&
      proxRoot.querySelector("svg.vm-icon").getAttribute("stroke") === "currentColor"
  );
  check(
    "proxmox status card fills its grid cell height",
    proxRoot.querySelector("style").textContent.includes("height: 100%") &&
      proxRoot.querySelector("style").textContent.includes("display: flex")
  );
  const proxGrid = proxEl.getGridOptions();
  check(
    "proxmox status grid rows follow node and VM counts",
    proxEl.getCardSize() === 13 &&
      proxGrid.columns === 12 &&
      proxGrid.rows === 13 &&
      proxGrid.min_rows === 13,
    JSON.stringify(proxGrid)
  );

  const proxUpdatedStates = {
    ...proxStates,
    "binary_sensor.pve2_status": proxState("on", "pve2 Status"),
    "sensor.pve3_status": proxState("offline", "pve3 Status"),
    "sensor.vm_db_status": proxState("running", "Database Status"),
    "binary_sensor.vm_media_status": proxState("on", "Media Server Status"),
    "sensor.vm_stopped_status": proxState("off", "Stopped VM Status"),
  };
  proxEl.hass = { states: proxUpdatedStates };
  proxRoot = proxEl.shadowRoot;
  const updatedNodes = proxRoot.querySelectorAll(".node");
  check(
    "proxmox status hass updates refresh statuses and summary",
    proxRoot.querySelector(".summary").textContent === "3/5 nodes · 4/7 VMs" &&
      updatedNodes[1].dataset.status === "online" &&
      updatedNodes[1].dataset.tone === "up" &&
      updatedNodes[1].querySelector(".status-label").textContent === "Online" &&
      updatedNodes[2].dataset.status === "offline" &&
      updatedNodes[2].dataset.tone === "down" &&
      updatedNodes[2].querySelector(".status-label").textContent === "Offline" &&
      updatedNodes[0].querySelectorAll(".vm")[1].querySelector(".status-label").textContent ===
        "Running" &&
      updatedNodes[0].querySelectorAll(".vm")[3].querySelector(".status-label").textContent ===
        "Not running" &&
      updatedNodes[1].querySelector(".vm .status-label").textContent === "Running",
    proxRoot.querySelector(".summary").textContent
  );

  const emptyVmsEl = makeProxmoxCard({
    nodes: [{ entity: "binary_sensor.pve1_status", name: "Single" }],
  });
  emptyVmsEl.hass = { states: proxStates };
  const emptyVmsRoot = emptyVmsEl.shadowRoot;
  check(
    "proxmox status node without VMs renders compact card without summary VM count",
    emptyVmsRoot.querySelectorAll(".node").length === 1 &&
      !emptyVmsRoot.querySelector(".vms") &&
      emptyVmsRoot.querySelector(".summary").textContent === "1/1 node" &&
      emptyVmsRoot.querySelector(".summary").getAttribute("aria-label") ===
        "1 of 1 node online" &&
      emptyVmsEl.getCardSize() === 2 &&
      emptyVmsEl.getGridOptions().rows === 2 &&
      emptyVmsEl.getGridOptions().min_rows === 2,
    emptyVmsRoot.querySelector(".summary").textContent
  );

  const escapingEl = makeProxmoxCard({
    nodes: [
      {
        entity: "binary_sensor.pve1_status",
        name: "<b>Node & Co</b>",
        vms: [{ entity: "sensor.vm_error_status", name: "\"Quoted\" VM" }],
      },
    ],
  });
  escapingEl.hass = {
    states: {
      "binary_sensor.pve1_status": proxState("on"),
      "sensor.vm_error_status": proxState("<img src=x onerror=alert(1)>"),
    },
  };
  const escapingRoot = escapingEl.shadowRoot;
  check(
    "proxmox status escapes configured and state text",
    escapingRoot.querySelector(".node-name").textContent === "<b>Node & Co</b>" &&
      escapingRoot.querySelector(".vm-name").textContent === '"Quoted" VM' &&
      !escapingRoot.querySelector(".node-name b") &&
      !escapingRoot.querySelector("img") &&
      escapingRoot.querySelector(".vm .status-label").textContent.length > 0,
    escapingRoot.innerHTML
  );
  escapingEl.hass = { states: {} };
  check(
    "proxmox status missing state falls back to configured name",
    escapingEl.shadowRoot.querySelector(".node-name").textContent ===
      "<b>Node & Co</b>" &&
      escapingEl.shadowRoot.querySelector(".vm-name").textContent === '"Quoted" VM' &&
      escapingEl.shadowRoot.querySelector(".node .status-label").textContent ===
        "Unavailable"
  );

  // ---- Teamtracker card ----

  // ---- Climate card ----
  const ClimateCard = window.customElements.get("climate-card");
  check("climate element registered", !!ClimateCard);
  check(
    "climate customCards entry",
    (window.customCards || []).some(
      (card) =>
        card.type === "climate-card" &&
        card.name === "Area Climate Card" &&
        card.description.toLowerCase().includes("area") &&
        card.preview === true
    )
  );

  const climateStub = ClimateCard.getStubConfig();
  check(
    "climate stub config",
    climateStub.area === "" &&
      climateStub.name === "" &&
      climateStub.primary === "temperature",
    JSON.stringify(climateStub)
  );
  const climateForm = ClimateCard.getConfigForm();
  const climateFieldNames = climateForm.schema.map((field) => field.name);
  check(
    "climate config form fields",
    ["area", "name", "primary"].every((name) => climateFieldNames.includes(name)) &&
      climateForm.schema.every((field) => field.selector !== undefined),
    JSON.stringify(climateForm.schema)
  );
  check(
    "climate config form uses area selector",
    climateForm.schema.find((field) => field.name === "area").required === true &&
      climateForm.schema.find((field) => field.name === "area").selector?.area !== undefined &&
      climateForm.schema.find((field) => field.name === "primary").required === true,
    JSON.stringify(climateForm.schema)
  );
  check(
    "climate config form primary options",
    JSON.stringify(
      climateForm.schema.find((field) => field.name === "primary").selector.select.options
    ) ===
      JSON.stringify([
        { value: "temperature", label: "Temperature" },
        { value: "humidity", label: "Humidity" },
      ])
  );

  function makeClimateHass({ areas = {}, states = {} } = {}) {
    return { areas, states };
  }

  function makeClimateCard(config, hass) {
    const el = document.createElement("climate-card");
    el.setConfig(config);
    document.body.appendChild(el);
    if (hass) {
      el.hass = hass;
    }
    return el;
  }

  const climateConfig = {
    area: "living_room",
    name: "Living Room",
    primary: "temperature",
  };
  const climateHass = makeClimateHass({
    areas: {
      living_room: {
        area_id: "living_room",
        name: "Living Room",
        icon: "mdi:sofa",
        temperature_entity_id: "sensor.living_room_temperature",
        humidity_entity_id: "sensor.living_room_humidity",
      },
    },
    states: {
      "sensor.living_room_temperature": {
        state: "72",
        attributes: { friendly_name: "Living Room Temperature", unit_of_measurement: "°F" },
      },
      "sensor.living_room_humidity": {
        state: "45",
        attributes: { friendly_name: "Living Room Humidity", unit_of_measurement: "%" },
      },
    },
  });
  const climateEl = makeClimateCard(climateConfig, climateHass);
  await tick();
  check("climate shadow root exists", !!climateEl.shadowRoot);
  check("climate renders ha-card", !!climateEl.shadowRoot.querySelector("ha-card"));
  check(
    "climate name rendered",
    climateEl.shadowRoot.querySelector(".name").textContent === "Living Room"
  );
  check(
    "climate uses area icon as large background watermark",
    climateEl.shadowRoot.querySelector(".area-icon ha-icon")?.getAttribute("icon") === "mdi:sofa" &&
      !climateEl.shadowRoot.querySelector(".icon-badge")
  );
  const climateMetrics = climateEl.shadowRoot.querySelectorAll(".metric");
  check("climate renders two metrics", climateMetrics.length === 2, String(climateMetrics.length));
  check(
    "climate primary is temperature by default config",
    climateMetrics[0].dataset.metric === "temperature" &&
      climateMetrics[0].classList.contains("metric-primary") &&
      climateMetrics[1].dataset.metric === "humidity" &&
      climateMetrics[1].classList.contains("metric-secondary"),
    climateEl.shadowRoot.innerHTML
  );
  check(
    "climate values and units rendered",
    climateMetrics[0].querySelector(".metric-value").textContent === "72°F" &&
      climateMetrics[0].querySelector(".unit").textContent === "°F" &&
      climateMetrics[1].querySelector(".metric-value").textContent === "45%" &&
      climateMetrics[1].querySelector(".unit").textContent === "%",
    climateEl.shadowRoot.innerHTML
  );
  check(
    "climate metrics use icon before value instead of label title",
    !climateEl.shadowRoot.querySelector(".metric-label") &&
      climateMetrics[0].firstElementChild.classList.contains("metric-icon") &&
      climateMetrics[1].firstElementChild.classList.contains("metric-icon") &&
      climateMetrics[0].getAttribute("aria-label") === "Temperature 72 °F" &&
      climateMetrics[1].getAttribute("aria-label") === "Humidity 45 %" &&
      climateEl.shadowRoot.querySelectorAll(".metric-divider").length === 1,
    climateEl.shadowRoot.innerHTML
  );
  const climateFontStyle = document.getElementById("figment-climate-card-fonts");
  check(
    "climate uses tall condensed typography and embedded fonts",
    climateEl.shadowRoot.querySelector("style").textContent.includes("Barlow Condensed") &&
      climateFontStyle?.textContent.includes("@font-face") &&
      climateFontStyle.textContent.includes("font-weight: 200") &&
      climateFontStyle.textContent.includes("font-weight: 500") &&
      climateFontStyle.textContent.includes("data:font/woff2;base64,"),
    "missing condensed font styles"
  );

  let climateMoreInfo = null;
  const climateInfoListener = (event) => {
    climateMoreInfo = event.detail;
  };
  climateEl.addEventListener("hass-more-info", climateInfoListener);
  climateMetrics[0].querySelector(".metric-icon").dispatchEvent(
    new window.MouseEvent("click", { bubbles: true, composed: true })
  );
  check(
    "climate tap on temperature opens temperature more-info",
    climateMetrics[0].tagName === "BUTTON" &&
      climateMetrics[0].getAttribute("type") === "button" &&
      climateMoreInfo?.entityId === "sensor.living_room_temperature",
    JSON.stringify(climateMoreInfo)
  );
  climateMoreInfo = null;
  climateMetrics[1].querySelector(".metric-value").dispatchEvent(
    new window.MouseEvent("click", { bubbles: true, composed: true })
  );
  check(
    "climate tap on humidity opens humidity more-info",
    climateMoreInfo?.entityId === "sensor.living_room_humidity",
    JSON.stringify(climateMoreInfo)
  );
  climateMoreInfo = null;
  climateEl.shadowRoot.querySelector(".name").dispatchEvent(
    new window.MouseEvent("click", { bubbles: true, composed: true })
  );
  check(
    "climate tap outside metrics does not open more-info",
    climateMoreInfo === null,
    JSON.stringify(climateMoreInfo)
  );
  climateEl.removeEventListener("hass-more-info", climateInfoListener);
  check(
    "climate card size",
    climateEl.getCardSize() === 2 && JSON.stringify(climateEl.getGridOptions()) ===
      JSON.stringify({ columns: 12, min_columns: 2, rows: 2, min_rows: 1 }),
    JSON.stringify(climateEl.getGridOptions())
  );
  check(
    "climate card fills its grid cell height",
    climateEl.shadowRoot.querySelector("style").textContent.includes("height: 100%")
  );
  const climateCss = climateEl.shadowRoot.querySelector("style").textContent;
  check(
    "climate metric typography stays fixed down to the narrow breakpoint",
    /\.metric-primary\s+\.metric-value\s*\{[^}]*font-size:\s*5\.2rem/.test(climateCss) &&
      /\.metric-secondary\s+\.metric-value\s*\{[^}]*font-size:\s*3rem/.test(climateCss) &&
      /:host\(\[data-height="medium"\]\)\s+\.metric-primary\s+\.metric-value\s*\{[^}]*font-size:\s*3\.5rem/.test(
        climateCss
      ) &&
      /:host\(\[data-height="medium"\]\)\s+\.metric-secondary\s+\.metric-value\s*\{[^}]*font-size:\s*2rem/.test(
        climateCss
      ) &&
      /:host\(\[data-height="short"\]\)\s+\.metric-primary\s+\.metric-value\s*\{[^}]*font-size:\s*2\.25rem/.test(
        climateCss
      ) &&
      !climateCss.includes("clamp(1.05rem, 16.5cqw, 5.2rem)") &&
      !climateCss.includes("clamp(0.8rem, 9cqw, 3rem)"),
    "missing fixed metric sizes"
  );

  const apostropheEl = makeClimateCard(
    { ...climateConfig, name: "Children's Bedroom" },
    climateHass
  );
  const apostropheName = apostropheEl.shadowRoot.querySelector(".name");
  const apostropheWords = [...apostropheName.querySelectorAll(".word")];
  check(
    "climate keeps apostrophe words intact",
    apostropheName.textContent === "Children's Bedroom" &&
      apostropheWords.length === 2 &&
      apostropheWords.map((word) => word.textContent).join(" ") === "Children's Bedroom" &&
      !climateCss.includes("overflow-wrap: anywhere") &&
      /\.name\s+\.word\s*\{[^}]*white-space:\s*nowrap/.test(climateCss),
    apostropheEl.shadowRoot.innerHTML
  );

  const originalGetComputedStyle = window.getComputedStyle;
  const fitEl = makeClimateCard(
    { ...climateConfig, name: "Children's Bedroom" },
    climateHass
  );
  const fitName = fitEl.shadowRoot.querySelector(".name");
  const fitWords = [...fitName.querySelectorAll(".word")];
  const scaledWidth = (baseWidth) => () => {
    const scale = parseFloat(fitName.style.getPropertyValue("--name-scale")) || 1;
    return { width: baseWidth * scale };
  };
  fitWords[0].getBoundingClientRect = scaledWidth(120);
  fitWords[1].getBoundingClientRect = scaledWidth(80);
  window.getComputedStyle = (target, pseudo) => {
    if (target === fitName) {
      return { maxWidth: "100px" };
    }
    return originalGetComputedStyle.call(window, target, pseudo);
  };
  fitEl._fitName();
  check(
    "climate shrinks an overlong word to fit instead of splitting it",
    Math.abs(parseFloat(fitName.style.getPropertyValue("--name-scale")) - 100 / 120) < 0.02,
    fitName.style.getPropertyValue("--name-scale")
  );
  fitWords[0].getBoundingClientRect = scaledWidth(90);
  fitEl._fitName();
  check(
    "climate leaves fitting names at full size",
    fitName.style.getPropertyValue("--name-scale") === "",
    fitName.style.getPropertyValue("--name-scale")
  );
  fitWords[0].getBoundingClientRect = scaledWidth(120);
  fitEl.dataset.height = "short";
  fitEl._fitName();
  check(
    "climate short layout resets name scaling",
    fitName.style.getPropertyValue("--name-scale") === "",
    fitName.style.getPropertyValue("--name-scale")
  );
  window.getComputedStyle = originalGetComputedStyle;
  fitEl.remove();
  apostropheEl.remove();

  const originalResizeObserver = window.ResizeObserver;
  let climateResizeCallback = null;
  let climateResizeDisconnected = false;
  window.ResizeObserver = class {
    constructor(callback) {
      climateResizeCallback = callback;
    }
    observe() {}
    disconnect() {
      climateResizeDisconnected = true;
    }
  };
  const responsiveEl = makeClimateCard(climateConfig, climateHass);
  check(
    "climate observes its rendered height",
    typeof climateResizeCallback === "function"
  );
  climateResizeCallback([{ contentRect: { height: 56 } }]);
  check(
    "climate one-row height switches metrics side by side",
    responsiveEl.dataset.height === "short" &&
      responsiveEl.shadowRoot.querySelector("style").textContent.includes(
        ':host([data-height="short"]) .metrics'
      ),
    responsiveEl.dataset.height
  );
  climateResizeCallback([{ contentRect: { height: 120 } }]);
  check(
    "climate two-row height uses medium layout",
    responsiveEl.dataset.height === "medium",
    responsiveEl.dataset.height
  );
  climateResizeCallback([{ contentRect: { height: 184 } }]);
  check(
    "climate three-row height uses default layout",
    responsiveEl.dataset.height === "tall",
    responsiveEl.dataset.height
  );
  responsiveEl.remove();
  check("climate disconnects its height observer", climateResizeDisconnected === true);
  window.ResizeObserver = originalResizeObserver;

  const humidityPrimaryEl = makeClimateCard(
    { ...climateConfig, primary: "humidity", name: "Bathroom" },
    makeClimateHass({
      areas: {
        living_room: {
          area_id: "living_room",
          name: "Living Room",
          temperature_entity_id: "sensor.living_room_temperature",
          humidity_entity_id: "sensor.living_room_humidity",
        },
      },
      states: {
        "sensor.living_room_temperature": {
          state: "68.4",
          attributes: { friendly_name: "Bathroom Temperature", unit_of_measurement: "°F" },
        },
        "sensor.living_room_humidity": {
          state: "61",
          attributes: { friendly_name: "Bathroom Humidity", unit_of_measurement: "%" },
        },
      },
    })
  );
  const humidityMetrics = humidityPrimaryEl.shadowRoot.querySelectorAll(".metric");
  check(
    "climate humidity can be primary",
    humidityPrimaryEl.shadowRoot.querySelector(".name").textContent === "Bathroom" &&
      humidityMetrics[0].dataset.metric === "humidity" &&
      humidityMetrics[0].classList.contains("metric-primary") &&
      humidityMetrics[0].querySelector(".metric-value").textContent === "61%" &&
      humidityMetrics[1].dataset.metric === "temperature" &&
      humidityMetrics[1].querySelector(".metric-value").textContent === "68.4°F",
    humidityPrimaryEl.shadowRoot.innerHTML
  );

  const areaNameEl = makeClimateCard(
    { area: "office", primary: "temperature" },
    makeClimateHass({
      areas: {
        office: {
          area_id: "office",
          name: "Office",
          temperature_entity_id: "sensor.office_temperature",
          humidity_entity_id: "sensor.office_humidity",
        },
      },
      states: {
        "sensor.office_temperature": { state: "21", attributes: { unit_of_measurement: "°C" } },
        "sensor.office_humidity": { state: "39", attributes: { unit_of_measurement: "%" } },
      },
    })
  );
  check(
    "climate name falls back to area name",
    areaNameEl.shadowRoot.querySelector(".name").textContent === "Office"
  );
  areaNameEl.hass = makeClimateHass({
    areas: { office: { area_id: "office", name: "", temperature_entity_id: "sensor.office_temperature", humidity_entity_id: null } },
    states: { "sensor.office_temperature": { state: "21", attributes: { unit_of_measurement: "°C" } } },
  });
  check(
    "climate name falls back to area id",
    areaNameEl.shadowRoot.querySelector(".name").textContent === "office"
  );
  check(
    "climate falls back to room svg icon when area has no icon",
    !!areaNameEl.shadowRoot.querySelector(".area-icon svg.icon") &&
      !areaNameEl.shadowRoot.querySelector(".area-icon ha-icon")
  );

  const decimalEl = makeClimateCard(
    { area: "kitchen", primary: "temperature" },
    makeClimateHass({
      areas: {
        kitchen: {
          area_id: "kitchen",
          name: "Kitchen",
          temperature_entity_id: "sensor.kitchen_temperature",
          humidity_entity_id: "sensor.kitchen_humidity",
        },
      },
      states: {
        "sensor.kitchen_temperature": {
          state: "72.46",
          attributes: { unit_of_measurement: "°F" },
        },
        "sensor.kitchen_humidity": {
          state: "45.00",
          attributes: { unit_of_measurement: "%" },
        },
      },
    })
  );
  const decimalMetrics = decimalEl.shadowRoot.querySelectorAll(".metric");
  check(
    "climate rounds stats to at most one decimal",
    decimalMetrics[0].querySelector(".metric-value").textContent === "72.5°F" &&
      decimalMetrics[0].getAttribute("aria-label") === "Temperature 72.5 °F" &&
      decimalMetrics[1].querySelector(".metric-value").textContent === "45%" &&
      decimalMetrics[1].getAttribute("aria-label") === "Humidity 45 %",
    decimalEl.shadowRoot.innerHTML
  );

  const onlyTempEl = makeClimateCard(
    { area: "garage", primary: "humidity" },
    makeClimateHass({
      areas: {
        garage: {
          area_id: "garage",
          name: "Garage",
          temperature_entity_id: "sensor.garage_temperature",
          humidity_entity_id: null,
        },
      },
      states: {
        "sensor.garage_temperature": { state: "55", attributes: { unit_of_measurement: "°F" } },
      },
    })
  );
  const onlyTempMetrics = onlyTempEl.shadowRoot.querySelectorAll(".metric");
  check(
    "climate shows only configured temperature metric",
    onlyTempMetrics.length === 1 &&
      onlyTempMetrics[0].dataset.metric === "temperature" &&
      onlyTempMetrics[0].classList.contains("metric-primary") &&
      onlyTempEl.shadowRoot.querySelector(".metrics").classList.contains("single") &&
      onlyTempEl.shadowRoot.querySelectorAll(".metric-divider").length === 0,
    onlyTempEl.shadowRoot.innerHTML
  );

  const onlyHumidityEl = makeClimateCard(
    { area: "bath", primary: "temperature" },
    makeClimateHass({
      areas: {
        bath: {
          area_id: "bath",
          name: "Bath",
          temperature_entity_id: null,
          humidity_entity_id: "sensor.bath_humidity",
        },
      },
      states: {
        "sensor.bath_humidity": { state: "61", attributes: { unit_of_measurement: "%" } },
      },
    })
  );
  const onlyHumidityMetrics = onlyHumidityEl.shadowRoot.querySelectorAll(".metric");
  check(
    "climate shows only configured humidity metric",
    onlyHumidityMetrics.length === 1 &&
      onlyHumidityMetrics[0].dataset.metric === "humidity" &&
      onlyHumidityMetrics[0].classList.contains("metric-primary"),
    onlyHumidityEl.shadowRoot.innerHTML
  );

  const noSensorsEl = makeClimateCard(
    { area: "closet", primary: "temperature" },
    makeClimateHass({
      areas: { closet: { area_id: "closet", name: "Closet" } },
      states: {},
    })
  );
  check(
    "climate shows empty message when no area sensors are set",
    noSensorsEl.shadowRoot.querySelectorAll(".metric").length === 0 &&
      noSensorsEl.shadowRoot.querySelector(".empty").textContent === "No area temperature or humidity sensor set",
    noSensorsEl.shadowRoot.innerHTML
  );

  const climateUnavailableEl = makeClimateCard(
    climateConfig,
    makeClimateHass({
      areas: {
        living_room: {
          area_id: "living_room",
          name: "Living Room",
          temperature_entity_id: "sensor.living_room_temperature",
          humidity_entity_id: "sensor.living_room_humidity",
        },
      },
      states: {
        "sensor.living_room_temperature": { state: "unavailable", attributes: { unit_of_measurement: "°F" } },
        "sensor.living_room_humidity": { state: "unknown", attributes: { unit_of_measurement: "%" } },
      },
    })
  );
  const climateUnavailableMetrics = climateUnavailableEl.shadowRoot.querySelectorAll(".metric");
  check(
    "climate unavailable states shown without units",
    climateUnavailableMetrics[0].classList.contains("unavailable") &&
      climateUnavailableMetrics[0].querySelector(".metric-value").textContent === "unavailable" &&
      climateUnavailableMetrics[1].classList.contains("unavailable") &&
      climateUnavailableMetrics[1].querySelector(".metric-value").textContent === "unknown",
    climateUnavailableEl.shadowRoot.innerHTML
  );

  check(
    "climate requires area",
    throws(() => document.createElement("climate-card").setConfig({})) &&
      throws(() => document.createElement("climate-card").setConfig({ area: "" }))
  );
  check(
    "climate rejects invalid primary",
    throws(() =>
      document.createElement("climate-card").setConfig({
        area: "living_room",
        primary: "pressure",
      })
    )
  );

  const TeamCard = window.customElements.get("teamtracker-card");
  check("teamtracker element registered", !!TeamCard);
  check(
    "teamtracker customCards entry",
    (window.customCards || []).some(
      (card) =>
        card.type === "teamtracker-card" &&
        card.name === "Team Tracker" &&
        card.description.includes("ha-teamtracker") &&
        card.preview === true
    )
  );

  const teamStub = TeamCard.getStubConfig();
  check(
    "teamtracker stub config",
    teamStub.entity === "sensor.team_tracker",
    JSON.stringify(teamStub)
  );
  const teamForm = TeamCard.getConfigForm();
  const teamFieldNames = teamForm.schema.map((field) => field.name);
  const expectedTeamFields = [
    "entity",
    "card_title",
    "home_side",
    "show_league",
    "show_rank",
    "show_timeouts",
    "outline",
    "outline_color",
    "team_url",
    "opponent_url",
    "bottom_url",
    "debug",
  ];
  check(
    "teamtracker config form fields",
    expectedTeamFields.every((name) => teamFieldNames.includes(name)) &&
      teamForm.schema.find((field) => field.name === "entity").required === true,
    JSON.stringify(teamFieldNames)
  );
  check(
    "teamtracker config form fields have selectors",
    teamForm.schema.every((field) => field.selector !== undefined),
    JSON.stringify(teamForm.schema)
  );
  const homeSideField = teamForm.schema.find((field) => field.name === "home_side");
  check(
    "teamtracker home_side select options",
    JSON.stringify(homeSideField?.selector?.select?.options?.map((option) => option.value)) ===
      JSON.stringify(["", "left", "right"]),
    JSON.stringify(homeSideField)
  );
  check(
    "teamtracker broad boolean and text selectors",
    teamForm.schema.find((field) => field.name === "show_league").selector.boolean !== undefined &&
      teamForm.schema.find((field) => field.name === "debug").selector.boolean !== undefined &&
      teamForm.schema.find((field) => field.name === "outline_color").selector.text !== undefined
  );
  check(
    "teamtracker rejects invalid config object",
    throws(() => document.createElement("teamtracker-card").setConfig(null))
  );
  const teamStubEl = document.createElement("teamtracker-card");
  teamStubEl.setConfig(TeamCard.getStubConfig());
  document.body.appendChild(teamStubEl);
  await teamStubEl.updateComplete;
  check(
    "teamtracker stub config renders demo preview",
    teamStubEl.shadowRoot.textContent.includes("Home") &&
      teamStubEl.shadowRoot.textContent.includes("Away") &&
      teamStubEl.shadowRoot.textContent.includes("21") &&
      teamStubEl.shadowRoot.textContent.includes("17"),
    teamStubEl.shadowRoot.textContent
  );
  teamStubEl.remove();

  function trackerAttrs(overrides = {}) {
    return {
      sport: "football",
      league: "NFL",
      league_logo: "https://a.espncdn.com/i/teamlogos/leagues/500/nfl.png",
      team_id: "1",
      team_name: "Home Team",
      team_abbr: "HOME",
      team_logo: "https://a.espncdn.com/i/teamlogos/nfl/500/home.png",
      team_score: "0",
      team_colors: ["#111111", "#222222"],
      team_rank: "#1",
      team_record: "10-2",
      team_winner: false,
      team_homeaway: "home",
      team_url: "https://example.com/home",
      opponent_id: "2",
      opponent_name: "Away Team",
      opponent_abbr: "AWAY",
      opponent_logo: "https://a.espncdn.com/i/teamlogos/nfl/500/away.png",
      opponent_score: "0",
      opponent_colors: ["#333333", "#444444"],
      opponent_rank: "#2",
      opponent_record: "8-4",
      opponent_winner: false,
      opponent_homeaway: "away",
      opponent_url: "https://example.com/away",
      clock: "3:00",
      date: "2030-05-01T18:00:00Z",
      kickoff_in: "in 2 days",
      venue: "Test Stadium",
      location: "Test City",
      odds: "HOME -3.5",
      overunder: 47.5,
      tv_network: "TEST",
      possession: null,
      team_win_probability: 0.62,
      opponent_win_probability: 0.38,
      team_timeouts: 2,
      opponent_timeouts: 1,
      down_distance_text: "1st & 10",
      last_play: "Home runs for a touchdown",
      event_name: "Test Bowl",
      series_summary: "Home leads series 1-0",
      last_update: "2026-12-23T17:05:09Z",
      api_message: "",
      event_url: "https://example.com/event",
      ...overrides,
    };
  }

  function trackerState(state, overrides = {}) {
    return {
      state,
      attributes: trackerAttrs(overrides),
    };
  }

  function trackerHass(stateObj, entity = "sensor.team_tracker", overrides = {}) {
    const {
      states: extraStates,
      locale: localeOverrides,
      config: configOverrides,
      themes: themeOverrides,
      ...rest
    } = overrides;
    const states = { ...(extraStates || {}) };
    if (stateObj) {
      states[entity] = stateObj;
    }
    return {
      states,
      locale: { time_format: "24", time_zone: "server", ...(localeOverrides || {}) },
      config: { time_zone: "UTC", ...(configOverrides || {}) },
      themes: { darkMode: true, ...(themeOverrides || {}) },
      language: "en",
      ...rest,
    };
  }

  async function settleTracker(el) {
    if (el.updateComplete) {
      await el.updateComplete;
    }
    await tick();
  }

  async function makeTrackerCard(config, stateObj, overrides = {}, entity = "sensor.team_tracker") {
    const el = document.createElement("teamtracker-card");
    el.setConfig(config);
    document.body.appendChild(el);
    el.hass = trackerHass(stateObj, entity, overrides);
    await settleTracker(el);
    return el;
  }

  const trackerConfig = { entity: "sensor.team_tracker" };
  const preCard = await makeTrackerCard(
    { ...trackerConfig, show_league: true },
    trackerState("PRE")
  );
  let preRoot = preCard.shadowRoot;
  check("teamtracker PRE renders ha-card", !!preRoot.querySelector("ha-card"));
  check(
    "teamtracker PRE league title and team info",
    preRoot.querySelector(".title").textContent === "NFL" &&
      preRoot.querySelector(".left-clickable .name").textContent.includes("Home Team") &&
      preRoot.querySelector(".right-clickable .name").textContent.includes("Away Team") &&
      preRoot.querySelector(".left-clickable .record").textContent === "10-2" &&
      preRoot.querySelector(".right-clickable .record").textContent === "8-4",
    preRoot.textContent
  );
  check(
    "teamtracker PRE ranks rendered",
    preRoot.querySelector(".left-clickable .rank").textContent === "#1" &&
      preRoot.querySelector(".right-clickable .rank").textContent === "#2"
  );
  check(
    "teamtracker PRE logos mapped to /local",
    preRoot.querySelector(".left-clickable img.logo").getAttribute("src") ===
      "/local/teamlogos/nfl/500/home.png" &&
      preRoot.querySelector(".right-clickable img.logo").getAttribute("src") ===
      "/local/teamlogos/nfl/500/away.png" &&
      preRoot.querySelector("img.team-bg").getAttribute("src") ===
        "/local/teamlogos/nfl/500/home.png" &&
      preRoot.querySelector("img.opponent-bg").getAttribute("src") ===
        "/local/teamlogos/nfl/500/away.png",
    preRoot.innerHTML
  );
  const nhlPreCard = await makeTrackerCard(
    { ...trackerConfig, show_league: true },
    trackerState("PRE", {
      sport: "hockey",
      league: "NHL",
      league_logo: "https://a.espncdn.com/i/teamlogos/leagues/500/nhl.png",
      team_logo: "https://a.espncdn.com/i/teamlogos/nhl/500/tor.png",
      opponent_logo: "https://a.espncdn.com/i/teamlogos/nhl/500/mtl.png",
    })
  );
  const nhlPreRoot = nhlPreCard.shadowRoot;
  const nhlTeamLogoSrc = nhlPreRoot.querySelector(".left-clickable img.logo").getAttribute("src");
  const nhlOpponentLogoSrc = nhlPreRoot.querySelector(".right-clickable img.logo").getAttribute("src");
  check(
    "teamtracker PRE bundles NHL team logos",
    nhlTeamLogoSrc.startsWith("data:image/png;base64,") &&
      nhlOpponentLogoSrc.startsWith("data:image/png;base64,") &&
      nhlTeamLogoSrc !== nhlOpponentLogoSrc &&
      nhlPreRoot.querySelector("img.team-bg").getAttribute("src") === nhlTeamLogoSrc &&
      nhlPreRoot.querySelector("img.opponent-bg").getAttribute("src") === nhlOpponentLogoSrc,
    `${nhlTeamLogoSrc.slice(0, 40)} / ${nhlOpponentLogoSrc.slice(0, 40)}`
  );
  const nflPreCard = await makeTrackerCard(
    { ...trackerConfig, show_league: true },
    trackerState("PRE", {
      team_logo: "https://a.espncdn.com/i/teamlogos/nfl/500/ari.png",
      opponent_logo: "https://a.espncdn.com/i/teamlogos/nfl/500/sea.png",
    })
  );
  const nflPreRoot = nflPreCard.shadowRoot;
  const nflTeamLogoSrc = nflPreRoot.querySelector(".left-clickable img.logo").getAttribute("src");
  const nflOpponentLogoSrc = nflPreRoot.querySelector(".right-clickable img.logo").getAttribute("src");
  check(
    "teamtracker PRE bundles NFL team logos",
    nflTeamLogoSrc.startsWith("data:image/png;base64,") &&
      nflOpponentLogoSrc.startsWith("data:image/png;base64,") &&
      nflTeamLogoSrc !== nflOpponentLogoSrc &&
      nflPreRoot.querySelector("img.team-bg").getAttribute("src") === nflTeamLogoSrc &&
      nflPreRoot.querySelector("img.opponent-bg").getAttribute("src") === nflOpponentLogoSrc,
    `${nflTeamLogoSrc.slice(0, 40)} / ${nflOpponentLogoSrc.slice(0, 40)}`
  );
  check(
    "teamtracker PRE links and game rows",
    preRoot.querySelector(".left-clickable").getAttribute("href") === "https://example.com/home" &&
      preRoot.querySelector(".right-clickable").getAttribute("href") === "https://example.com/away" &&
      preRoot.querySelector(".bottom-clickable").getAttribute("href") === "https://example.com/event" &&
      preRoot.querySelector(".date").textContent.includes("Kickoff in 2 days") &&
      preRoot.querySelector(".odds").textContent === "HOME -3.5" &&
      preRoot.querySelector(".venue").textContent === "Test Stadium" &&
      preRoot.querySelector(".overunder").textContent.trim() === "O/U: 47.5" &&
      preRoot.querySelector(".location").textContent === "Test City" &&
      preRoot.querySelector(".network").textContent === "TEST" &&
      preRoot.querySelector(".gamedate").textContent === "May 01" &&
      preRoot.querySelector(".gametime").textContent === "18:00" &&
      preRoot.querySelector(".pre-series-info").textContent === "Home leads series 1-0",
    preRoot.textContent
  );
  check(
    "teamtracker PRE series summary visible",
    preRoot.querySelector(".pre-series-info").getAttribute("style").includes("--series-summary-display:block")
  );
  check(
    "teamtracker PRE grid rows fit visible content",
    preCard.getCardSize() === 7 &&
      preCard.getGridOptions().columns === 12 &&
      preCard.getGridOptions().rows === 5 &&
      preCard.getGridOptions().min_rows === 1 &&
      preCard.getGridOptions().max_rows === undefined &&
      TeamCard.styles.cssText.includes("height: 100%"),
    JSON.stringify(preCard.getGridOptions())
  );
  check(
    "teamtracker styles support compact 1-row layout",
    TeamCard.styles.cssText.includes(".compact") &&
      TeamCard.styles.cssText.includes(".card.compact .title") &&
      TeamCard.styles.cssText.includes(".card.compact .record"),
    "missing compact styles"
  );

  let lastAction = null;
  const actionListener = (event) => {
    lastAction = event.detail;
  };
  preCard.addEventListener("hass-action", actionListener);
  preRoot.querySelector("ha-card").dispatchEvent(
    new window.MouseEvent("dblclick", { bubbles: true, composed: true })
  );
  check(
    "teamtracker double click emits more-info action",
    lastAction?.action === "double_tap" &&
      lastAction?.config?.entity === "sensor.team_tracker" &&
      lastAction?.config?.double_tap_action?.action === "more-info",
    JSON.stringify(lastAction)
  );
  preCard.removeEventListener("hass-action", actionListener);

  const swappedCard = await makeTrackerCard(
    { ...trackerConfig, home_side: "right", show_rank: false },
    trackerState("PRE")
  );
  const swappedRoot = swappedCard.shadowRoot;
  check(
    "teamtracker home_side right swaps teams",
    swappedRoot.querySelector(".left-clickable .name").textContent.includes("Away Team") &&
      swappedRoot.querySelector(".right-clickable .name").textContent.includes("Home Team")
  );
  check(
    "teamtracker show_rank false hides ranks",
    swappedRoot.querySelector(".left-clickable .rank").getAttribute("style").includes("--rank-display:none") &&
      swappedRoot.querySelector(".right-clickable .rank").getAttribute("style").includes("--rank-display:none")
  );

  const urlCard = await makeTrackerCard(
    {
      ...trackerConfig,
      card_title: "My Match",
      team_url: "more-info",
      opponent_url: "https://example.com/override",
      bottom_url: "more-info",
    },
    trackerState("PRE")
  );
  const urlRoot = urlCard.shadowRoot;
  check(
    "teamtracker card_title overrides league title",
    urlRoot.querySelector(".title").textContent === "My Match"
  );
  check(
    "teamtracker url overrides and more-info disable links",
    urlRoot.querySelector(".left-clickable").classList.contains("disabled") &&
      urlRoot.querySelector(".left-clickable").getAttribute("href") === "#" &&
      urlRoot.querySelector(".right-clickable").getAttribute("href") ===
        "https://example.com/override" &&
      urlRoot.querySelector(".bottom-clickable").classList.contains("disabled"),
    urlRoot.innerHTML
  );

  const inCard = await makeTrackerCard(
    {
      ...trackerConfig,
      card_title: "Game Day",
      outline: true,
      outline_color: "#ffe500",
    },
    trackerState("IN", {
      team_score: "21",
      opponent_score: "14",
      clock: "Q2 05:30",
      possession: "1",
      team_timeouts: 2,
      opponent_timeouts: 1,
      team_win_probability: 0.65,
      opponent_win_probability: 0.35,
    })
  );
  const inRoot = inCard.shadowRoot;
  const inScores = inRoot.querySelectorAll(".score");
  check(
    "teamtracker IN scores and clock",
    inScores.length === 2 &&
      inScores[0].textContent === "21" &&
      inScores[1].textContent === "14" &&
      inRoot.querySelector(".play-clock").textContent === "Q2 05:30",
    inRoot.textContent
  );
  check(
    "teamtracker IN play detail rows",
    inRoot.querySelector(".in-row1 .down-distance").textContent === "1st & 10" &&
      inRoot.querySelector(".in-row2 .network").textContent === "TEST" &&
      inRoot.querySelector(".last-play p").textContent === "Home runs for a touchdown" &&
      inRoot.querySelector(".last-play").getAttribute("style").includes("--last-play-speed:18s"),
    inRoot.textContent
  );
  const leftBar = inRoot.querySelector(".bar-left");
  const rightBar = inRoot.querySelector(".bar-right");
  check(
    "teamtracker IN win probability bars and outline",
    leftBar.getAttribute("style").includes("--bar-length:65%") &&
      leftBar.getAttribute("style").includes("--bar-color:#111111") &&
      leftBar.getAttribute("style").includes("--bar-border:1px") &&
      leftBar.getAttribute("style").includes("--bar-border-color:#ffe500") &&
      rightBar.getAttribute("style").includes("--bar-length:35%") &&
      rightBar.getAttribute("style").includes("--bar-color:#444444") &&
      inRoot.querySelector(".bar1-label").textContent === "65%" &&
      inRoot.querySelector(".bar2-label").textContent === "35%",
    `${leftBar.getAttribute("style")} / ${rightBar.getAttribute("style")}`
  );
  const possessionDots = inRoot.querySelectorAll(".possession");
  check(
    "teamtracker IN possession markers",
    possessionDots.length === 2 &&
      possessionDots[0].getAttribute("style").includes("--possession-opacity:1") &&
      possessionDots[1].getAttribute("style").includes("--possession-opacity:0"),
    `${possessionDots[0]?.getAttribute("style")} / ${possessionDots[1]?.getAttribute("style")}`
  );
  const timeouts = inRoot.querySelectorAll(".timeout");
  check(
    "teamtracker IN timeouts",
    timeouts.length === 6 &&
      timeouts[0].getAttribute("style").includes("--timeout-opacity:1") &&
      timeouts[1].getAttribute("style").includes("--timeout-opacity:1") &&
      timeouts[2].getAttribute("style").includes("--timeout-opacity:0.2") &&
      timeouts[3].getAttribute("style").includes("--timeout-opacity:1") &&
      timeouts[4].getAttribute("style").includes("--timeout-opacity:0.2") &&
      timeouts[0].getAttribute("style").includes("--timeout-border:1px") &&
      timeouts[0].getAttribute("style").includes("--timeout-border-color:#ffe500") &&
      inRoot.querySelector(".timeouts-wrapper").getAttribute("style").includes("--timeouts-display:inline"),
    inRoot.innerHTML
  );
  check("teamtracker IN grid rows", inCard.getCardSize() === 10 && inCard.getGridOptions().rows === 7);

  const noTimeoutsCard = await makeTrackerCard(
    { ...trackerConfig, show_timeouts: false },
    trackerState("IN", { team_score: "7", opponent_score: "0" })
  );
  check(
    "teamtracker show_timeouts false hides timeouts",
    noTimeoutsCard.shadowRoot
      .querySelector(".timeouts-wrapper")
      .getAttribute("style")
      .includes("--timeouts-display:none")
  );

  const baseballCard = await makeTrackerCard(
    trackerConfig,
    trackerState("IN", {
      sport: "baseball",
      team_score: "3",
      opponent_score: "2",
      balls: 3,
      strikes: 2,
      outs: 1,
      on_first: true,
      on_second: false,
      on_third: true,
      down_distance_text: "",
      tv_network: "",
    })
  );
  const baseballRoot = baseballCard.shadowRoot;
  const baseRows = baseballRoot.querySelectorAll(".bases");
  check(
    "teamtracker baseball stats and bases",
    baseballRoot.querySelector(".down-distance").textContent === "Balls 3" &&
      baseballRoot.querySelector(".in-row2 .network").textContent === "Strikes 2" &&
      baseballRoot.querySelector(".outs").textContent === "1 Outs" &&
      baseballRoot.querySelector(".outs").getAttribute("style").includes("--outs-display:inherit") &&
      baseRows.length === 2 &&
      baseRows[0].getAttribute("style").includes("--bases-display:inherit") &&
      baseRows[0].querySelector(".on-base").getAttribute("style").includes("--on-base-opacity:0.2") &&
      baseRows[1].querySelectorAll(".on-base")[0].getAttribute("style").includes("--on-base-opacity:1") &&
      baseRows[1].querySelectorAll(".on-base")[1].getAttribute("style").includes("--on-base-opacity:1") &&
      baseballRoot.querySelector(".timeouts-wrapper").getAttribute("style").includes("--timeouts-display:none"),
    baseballRoot.innerHTML
  );
  check(
    "teamtracker baseball IN grid rows include base rows",
    baseballCard.getGridOptions().rows === 8,
    JSON.stringify(baseballCard.getGridOptions())
  );

  const postCard = await makeTrackerCard(
    { ...trackerConfig, show_league: true },
    trackerState("POST", {
      date: "2026-04-21T18:00:00Z",
      clock: "Final",
      team_score: "24",
      opponent_score: "17",
      team_winner: true,
    })
  );
  const postRoot = postCard.shadowRoot;
  const postScores = postRoot.querySelectorAll(".score");
  check(
    "teamtracker POST score and winner opacity",
    postScores.length === 2 &&
      postScores[0].textContent === "24" &&
      postScores[1].textContent === "17" &&
      postScores[0].getAttribute("style").includes("--score_opacity:1") &&
      postScores[1].getAttribute("style").includes("--score_opacity:0.6"),
    `${postScores[0]?.getAttribute("style")} / ${postScores[1]?.getAttribute("style")}`
  );
  check(
    "teamtracker POST final and series summary",
    postRoot.querySelector(".post-row1").textContent === "Final - Apr 21" &&
      postRoot.querySelector(".post-series-info").textContent === "Home leads series 1-0" &&
      postRoot.querySelector(".post-series-info").getAttribute("style").includes("--series-summary-display:block") &&
      postCard.getGridOptions().rows === 4,
    JSON.stringify(postCard.getGridOptions())
  );

  const byeCard = await makeTrackerCard(trackerConfig, trackerState("BYE"));
  const byeRoot = byeCard.shadowRoot;
  check(
    "teamtracker BYE renders tracked team and bye label",
    byeRoot.querySelector(".team .name").textContent === "Home Team" &&
      byeRoot.querySelector(".bye").textContent === "BYE" &&
      byeRoot.querySelector("img.logo").getAttribute("src") === "/local/teamlogos/nfl/500/home.png" &&
      byeRoot.querySelector("img.team-bg").getAttribute("src") === "/local/teamlogos/nfl/500/home.png",
    byeRoot.innerHTML
  );

  const notFoundCard = await makeTrackerCard(
    { ...trackerConfig, show_league: true },
    trackerState("NOT_FOUND", {
      api_message: "",
      team_abbr: "HOME",
    })
  );
  const notFoundRoot = notFoundCard.shadowRoot;
  check(
    "teamtracker NOT_FOUND renders league and team",
    notFoundRoot.querySelector(".title").textContent === "NFL" &&
      notFoundRoot.querySelector(".notFoundLeague").textContent === "NFL" &&
      notFoundRoot.querySelector(".notFound1").textContent === "HOME" &&
      notFoundRoot.querySelector(".notFound2").textContent === "NOT_FOUND" &&
      notFoundRoot.querySelector("img.logo").getAttribute("src").startsWith("data:image/png;base64,") &&
        notFoundRoot.querySelector("img.logo").getAttribute("src") ===
          notFoundRoot.querySelector("img.team-bg").getAttribute("src"),
    notFoundRoot.innerHTML
  );
  check(
    "teamtracker BYE and NOT_FOUND grid rows use the minimum",
    byeCard.getGridOptions().rows === 3 &&
      notFoundCard.getGridOptions().rows === 3 &&
      byeCard.getGridOptions().min_rows === 1 &&
      notFoundCard.getGridOptions().min_rows === 1,
    `${JSON.stringify(byeCard.getGridOptions())} / ${JSON.stringify(notFoundCard.getGridOptions())}`
  );

  const nhlNotFoundCard = await makeTrackerCard(
    { ...trackerConfig, show_league: true },
    trackerState("NOT_FOUND", {
      sport: "hockey",
      league: "NHL",
      league_logo: "https://a.espncdn.com/i/teamlogos/leagues/500/nhl.png",
      api_message: "",
      team_abbr: "TOR",
    })
  );
  const nhlNotFoundRoot = nhlNotFoundCard.shadowRoot;
  check(
    "teamtracker NOT_FOUND bundles NHL league logo",
    nhlNotFoundRoot.querySelector("img.logo").getAttribute("src").startsWith("data:image/png;base64,") &&
      nhlNotFoundRoot.querySelector("img.logo").getAttribute("src") ===
        nhlNotFoundRoot.querySelector("img.team-bg").getAttribute("src"),
    nhlNotFoundRoot.innerHTML
  );

  const invalidCard = await makeTrackerCard(trackerConfig, trackerState("LIVE"));
  check(
    "teamtracker invalid state renders state",
    invalidCard.shadowRoot.textContent.includes("State Invalid: LIVE"),
    invalidCard.shadowRoot.textContent
  );
  const trackerUnavailableCard = await makeTrackerCard(
    trackerConfig,
    trackerState("unavailable", {})
  );
  check(
    "teamtracker unavailable state renders message",
    trackerUnavailableCard.shadowRoot.textContent.includes("Sensor unavailable: sensor.team_tracker")
  );
  const missingCard = document.createElement("teamtracker-card");
  missingCard.setConfig({ entity: "sensor.missing" });
  document.body.appendChild(missingCard);
  missingCard.hass = trackerHass(null, "sensor.missing");
  await settleTracker(missingCard);
  check(
    "teamtracker missing entity renders message",
    missingCard.shadowRoot.textContent.includes("Unknown entity: sensor.missing")
  );
  const unconfiguredCard = document.createElement("teamtracker-card");
  document.body.appendChild(unconfiguredCard);
  unconfiguredCard.hass = trackerHass(trackerState("PRE"));
  await settleTracker(unconfiguredCard);
  check(
    "teamtracker missing config renders empty card",
    !unconfiguredCard.shadowRoot.querySelector("ha-card") &&
      unconfiguredCard.shadowRoot.textContent.trim() === ""
  );

  const debugCard = await makeTrackerCard(
    { ...trackerConfig, card_title: "Match", debug: true },
    trackerState("IN", { clock: "Q1 12:00" })
  );
  check(
    "teamtracker debug title includes entity and version",
    debugCard.shadowRoot.querySelector(".title").textContent.includes("sensor.team_tracker") &&
      debugCard.shadowRoot.querySelector(".title").textContent.includes("Match") &&
      debugCard.shadowRoot.querySelector(".title").textContent.includes("v0.14.15") &&
      debugCard.shadowRoot.querySelector(".title").textContent.includes("05:05:09 PM"),
    debugCard.shadowRoot.querySelector(".title").textContent
  );

  const frCard = await makeTrackerCard(
    { ...trackerConfig, card_title: "Match" },
    trackerState("PRE", { sport: "soccer" }),
    { language: "fr" }
  );
  check(
    "teamtracker localizes start term",
    frCard.shadowRoot.querySelector(".date").textContent.includes("Coup d'envoi"),
    frCard.shadowRoot.textContent
  );

  const sportFixtures = {
    football: {},
    "australian-football": {},
    baseball: { balls: 1, strikes: 1, outs: 1, on_first: true },
    basketball: {},
    cricket: { team_score: "200 (30.1)", opponent_score: "180 (28.4)", odds: "1.5", quarter: "Innings" },
    golf: {
      team_score: "-5",
      opponent_score: "-3",
      team_total_shots: 68,
      team_shots_on_target: 12,
      opponent_total_shots: 70,
      opponent_shots_on_target: 11,
    },
    hockey: {
      team_score: "2",
      opponent_score: "1",
      team_shots_on_target: 24,
      opponent_shots_on_target: 18,
    },
    mma: { team_score: "0", opponent_score: "0" },
    racing: {
      team_score: "1",
      opponent_score: "2",
      team_total_shots: 40,
      opponent_total_shots: 40,
      quarter: "Race",
    },
    soccer: {
      team_score: "1",
      opponent_score: "0",
      team_total_shots: 10,
      opponent_total_shots: 8,
      team_shots_on_target: 4,
      opponent_shots_on_target: 2,
    },
    tennis: {
      team_score: "1",
      opponent_score: "0",
      team_sets_won: 1,
      opponent_sets_won: 0,
    },
    volleyball: {
      team_score: "25",
      opponent_score: "20",
      team_sets_won: 1,
      opponent_sets_won: 0,
    },
  };
  for (const [sport, extra] of Object.entries(sportFixtures)) {
    const card = await makeTrackerCard(
      trackerConfig,
      trackerState("IN", { sport, ...extra })
    );
    check(
      `teamtracker sport layout renders: ${sport}`,
      !!card.shadowRoot.querySelector("ha-card") &&
        card.shadowRoot.querySelectorAll(".score").length === 2,
      card.shadowRoot.textContent
    );
  }
  const golfCard = await makeTrackerCard(
    trackerConfig,
    trackerState("IN", {
      sport: "golf",
      team_score: "-5",
      opponent_score: "-3",
      team_total_shots: 68,
      team_shots_on_target: 12,
      opponent_total_shots: 70,
      opponent_shots_on_target: 11,
    })
  );
  check(
    "teamtracker golf uses event title and headshots",
    golfCard.shadowRoot.querySelector(".title").textContent === "Test Bowl" &&
      golfCard.shadowRoot.querySelector(".left-clickable img.logo").getAttribute("src") ===
        "https://a.espncdn.com/i/headshots/golf/players/full/1.png" &&
      golfCard.shadowRoot.querySelector(".bar-text").textContent === "Shots (Thru)",
    golfCard.shadowRoot.innerHTML
  );
  const cricketCard = await makeTrackerCard(
    trackerConfig,
    trackerState("IN", {
      sport: "cricket",
      team_score: "200 (30.1)",
      opponent_score: "180 (28.4)",
      odds: "1.5",
      quarter: "Innings",
    })
  );
  check(
    "teamtracker cricket splits subscores",
    cricketCard.shadowRoot.querySelectorAll(".score")[0].textContent.trim() === "200" &&
      cricketCard.shadowRoot.querySelectorAll(".score")[1].textContent.trim() === "180" &&
      cricketCard.shadowRoot.querySelector(".left-clickable .record").textContent === "(30.1)" &&
      cricketCard.shadowRoot.querySelector(".right-clickable .record").textContent === "(28.4)",
    cricketCard.shadowRoot.innerHTML
  );


  // --- Weather card ---
  const WeatherCard = window.customElements.get("weather-card");
  check("weather element registered", !!WeatherCard);
  check(
    "weather customCards entry",
    window.customCards.some(
      (card) =>
        card.type === "weather-card" &&
        card.name === "Weather" &&
        card.preview === true
    ),
    JSON.stringify(window.customCards)
  );

  const weatherStub = WeatherCard.getStubConfig();
  check(
    "weather stub config",
    weatherStub.entity === "" && weatherStub.name === "" && weatherStub.hours === 24 && weatherStub.forecast_days === 3,
    JSON.stringify(weatherStub)
  );

  const weatherForm = WeatherCard.getConfigForm();
  const weatherFieldNames = weatherForm.schema.map((field) => field.name);
  check(
    "weather config form fields",
    ["entity", "name", "hours", "forecast_days"].every((name) => weatherFieldNames.includes(name)) &&
      weatherForm.schema.find((field) => field.name === "entity").required === true &&
      weatherForm.schema.find((field) => field.name === "entity").selector?.entity?.domain === "weather",
    JSON.stringify(weatherForm.schema)
  );

  const weatherCard = document.createElement("weather-card");
  weatherCard.setConfig({ entity: "weather.home", name: "Home", hours: 24 });
  check(
    "weather grid options",
    JSON.stringify(weatherCard.getGridOptions()) ===
      JSON.stringify({ columns: 12, rows: 5, min_rows: 4 }),
    JSON.stringify(weatherCard.getGridOptions())
  );

  const subs = [];
  const weatherHass = {
    locale: { language: "en" },
    states: {
      "weather.home": {
        state: "partlycloudy",
        attributes: {
          friendly_name: "Home",
          temperature: 72,
          temperature_unit: "°F",
          humidity: 48,
          apparent_temperature: 70,
          supported_features: 3,
        },
      },
    },
    connection: {
      subscribeMessage: (callback, msg) => {
        subs.push({ callback, msg });
        return Promise.resolve(() => {});
      },
    },
  };

  weatherCard.hass = weatherHass;
  await tick();
  await tick();

  check(
    "weather subscribes to hourly and daily forecasts",
    subs.some((s) => s.msg.type === "weather/subscribe_forecast" && s.msg.forecast_type === "hourly" && s.msg.entity_id === "weather.home") &&
      subs.some((s) => s.msg.type === "weather/subscribe_forecast" && s.msg.forecast_type === "daily" && s.msg.entity_id === "weather.home"),
    JSON.stringify(subs.map((s) => s.msg))
  );

  check(
    "weather shows forecast placeholders while loading",
    weatherCard.shadowRoot.querySelectorAll(".day.day-placeholder").length === 3 &&
      !weatherCard.shadowRoot.textContent.includes("No daily forecast available") &&
      weatherCard.shadowRoot.textContent.includes("3-Day Forecast"),
    weatherCard.shadowRoot.innerHTML
  );

  check(
    "weather renders current temp and meta",
    weatherCard.shadowRoot.textContent.includes("72") &&
      weatherCard.shadowRoot.textContent.includes("Humidity") &&
      weatherCard.shadowRoot.textContent.includes("48%") &&
      weatherCard.shadowRoot.textContent.includes("Feels like") &&
      weatherCard.shadowRoot.textContent.includes("70°"),
    weatherCard.shadowRoot.textContent
  );

  const hourlySub = subs.find((s) => s.msg.forecast_type === "hourly");
  const dailySub = subs.find((s) => s.msg.forecast_type === "daily");
  const now = Date.now();
  hourlySub.callback({
    type: "hourly",
    forecast: [
      { datetime: new Date(now + 1 * 3600 * 1000).toISOString(), temperature: 58, condition: "cloudy" },
      { datetime: new Date(now + 2 * 3600 * 1000).toISOString(), temperature: 64, condition: "sunny" },
      { datetime: new Date(now + 3 * 3600 * 1000).toISOString(), temperature: 72, condition: "sunny" },
      { datetime: new Date(now + 4 * 3600 * 1000).toISOString(), temperature: 76, condition: "partlycloudy" },
    ],
  });
  dailySub.callback({
    type: "daily",
    forecast: [
      { datetime: new Date(now).toISOString(), temperature: 78, templow: 61, condition: "partlycloudy" },
      { datetime: new Date(now + 24 * 3600 * 1000).toISOString(), temperature: 82, templow: 63, condition: "sunny" },
      { datetime: new Date(now + 2 * 24 * 3600 * 1000).toISOString(), temperature: 68, templow: 55, condition: "rainy" },
    ],
  });
  await tick();

  check(
    "weather renders graph when hourly forecast arrives",
    !!weatherCard.shadowRoot.querySelector(".graph-svg path"),
    weatherCard.shadowRoot.innerHTML.slice(0, 500)
  );

  const dayRows = weatherCard.shadowRoot.querySelectorAll(".day");
  check(
    "weather renders daily forecast rows with highs and lows",
    dayRows.length === 3 &&
      weatherCard.shadowRoot.textContent.includes("Today") &&
      weatherCard.shadowRoot.textContent.includes("78°") &&
      weatherCard.shadowRoot.textContent.includes("61°") &&
      weatherCard.shadowRoot.textContent.includes("3-Day Forecast"),
    weatherCard.shadowRoot.textContent
  );

  weatherCard.setConfig({ entity: "weather.home", name: "Home", hours: 24, forecast_days: 2 });
  weatherCard.hass = weatherHass;
  dailySub.callback({
    type: "daily",
    forecast: [
      { datetime: new Date(now).toISOString(), temperature: 78, templow: 61, condition: "partlycloudy" },
      { datetime: new Date(now + 24 * 3600 * 1000).toISOString(), temperature: 82, templow: 63, condition: "sunny" },
      { datetime: new Date(now + 2 * 24 * 3600 * 1000).toISOString(), temperature: 68, templow: 55, condition: "rainy" },
    ],
  });
  await tick();
  check(
    "weather forecast_days limits displayed days",
    weatherCard.shadowRoot.querySelectorAll(".day").length === 2 &&
      weatherCard.shadowRoot.textContent.includes("2-Day Forecast"),
    weatherCard.shadowRoot.textContent
  );

  
  // --- Simple Button card ---
  const ButtonCard = window.customElements.get("simple-button-card");
  check("simple-button element registered", !!ButtonCard);
  check(
    "simple-button customCards entry",
    window.customCards.some((card) => card.type === "simple-button-card" && card.name === "Simple Button" && card.preview === true),
    JSON.stringify(window.customCards)
  );

  const buttonStub = ButtonCard.getStubConfig();
  check(
    "simple-button stub config",
    buttonStub.entity === "" &&
      buttonStub.color === "#ffb454" &&
      buttonStub.tap_action?.action === "toggle" &&
      buttonStub.hold_action?.action === "more-info" &&
      buttonStub.double_tap_action?.action === "none",
    JSON.stringify(buttonStub)
  );

  const buttonForm = ButtonCard.getConfigForm();
  const buttonFieldNames = buttonForm.schema.map((field) => field.name);
  check(
    "simple-button config form fields",
    ["entity", "name", "icon", "color", "tap_action", "hold_action", "double_tap_action"].every((name) => buttonFieldNames.includes(name)) &&
      buttonForm.schema.find((field) => field.name === "entity").required === true &&
      buttonForm.schema.find((field) => field.name === "tap_action").selector?.ui_action !== undefined,
    JSON.stringify(buttonForm.schema)
  );

  const buttonCard = document.createElement("simple-button-card");
  buttonCard.setConfig({ entity: "light.living_room", name: "Living Room", color: "#ffb454" });
  const serviceCalls = [];
  buttonCard.hass = {
    states: { "light.living_room": { state: "off", attributes: { friendly_name: "Living Room" } } },
    callService: async (domain, service, data) => { serviceCalls.push({ domain, service, data }); },
  };
  await tick();

  check(
    "simple-button renders name without state text",
    buttonCard.shadowRoot.textContent.includes("Living Room") &&
      !buttonCard.shadowRoot.textContent.includes("Off") &&
      !buttonCard.shadowRoot.textContent.includes("On"),
    buttonCard.shadowRoot.textContent
  );
  check("simple-button off state has off styling", !!buttonCard.shadowRoot.querySelector(".button.off"), buttonCard.shadowRoot.innerHTML);

  buttonCard.shadowRoot.querySelector(".button").click();
  await tick();
  check(
    "simple-button default tap toggles entity",
    serviceCalls.length === 1 &&
      serviceCalls[0].domain === "homeassistant" &&
      serviceCalls[0].service === "toggle" &&
      serviceCalls[0].data.entity_id === "light.living_room",
    JSON.stringify(serviceCalls)
  );

  buttonCard.hass = {
    states: { "light.living_room": { state: "on", attributes: { friendly_name: "Living Room" } } },
    callService: async () => {},
  };
  await tick();
  check("simple-button on state lights up", !!buttonCard.shadowRoot.querySelector(".button.on"), buttonCard.shadowRoot.innerHTML);


  // --- Routine Button card ---
  const RoutineCard = window.customElements.get("routine-button-card");
  check("routine button element registered", !!RoutineCard);
  check(
    "routine button customCards entry",
    window.customCards.some((card) => card.type === "routine-button-card" && card.name === "Routine Button" && card.preview === true),
    JSON.stringify(window.customCards)
  );

  const routineStub = RoutineCard.getStubConfig();
  check(
    "routine button stub config",
    routineStub.entity === "" && routineStub.name === "" && routineStub.color === "#7aa7ff" && routineStub.show_name === true,
    JSON.stringify(routineStub)
  );

  const routineForm = RoutineCard.getConfigForm();
  const routineFieldNames = routineForm.schema.map((field) => field.name);
  const routineEntityField = routineForm.schema.find((field) => field.name === "entity");
  check(
    "routine button config form fields",
    ["entity", "name", "icon", "color", "show_name"].every((name) => routineFieldNames.includes(name)) &&
      routineEntityField?.required === true &&
      JSON.stringify(routineEntityField?.selector?.entity?.domain) === JSON.stringify(["script", "scene"]) &&
      routineForm.schema.find((field) => field.name === "show_name")?.selector?.boolean !== undefined,
    JSON.stringify(routineForm.schema)
  );

  const routineCalls = [];
  const routineCard = document.createElement("routine-button-card");
  routineCard.setConfig({ entity: "script.good_night", name: "Good Night", icon: "", color: "#7aa7ff", show_name: true });
  routineCard.hass = {
    states: { "script.good_night": { state: "off", attributes: { friendly_name: "Good Night" } } },
    callService: async (domain, service, data) => { routineCalls.push({ domain, service, data }); },
  };
  await tick();

  check(
    "routine button renders centered name",
    !!routineCard.shadowRoot.querySelector(".button") &&
      routineCard.shadowRoot.textContent.includes("Good Night") &&
      !!routineCard.shadowRoot.querySelector(".icon-wrap"),
    routineCard.shadowRoot.innerHTML
  );

  routineCard.shadowRoot.querySelector(".button").click();
  await tick();
  check(
    "routine button tap calls turn_on",
    routineCalls.length === 1 &&
      routineCalls[0].domain === "homeassistant" &&
      routineCalls[0].service === "turn_on" &&
      routineCalls[0].data.entity_id === "script.good_night",
    JSON.stringify(routineCalls)
  );
  check(
    "routine button shows running animation",
    !!routineCard.shadowRoot.querySelector(".run-border") &&
      !!routineCard.shadowRoot.querySelector("ha-card.running"),
    routineCard.shadowRoot.innerHTML
  );

  await new Promise((r) => setTimeout(r, 2100));
  check(
    "routine button clears running animation after timeout",
    !routineCard.shadowRoot.querySelector(".run-border") &&
      !routineCard.shadowRoot.querySelector("ha-card.running"),
    routineCard.shadowRoot.innerHTML
  );

  const routineIconOnly = document.createElement("routine-button-card");
  routineIconOnly.setConfig({ entity: "scene.movie_time", name: "Movie Time", show_name: false });
  routineIconOnly.hass = {
    states: { "scene.movie_time": { state: "scening", attributes: { friendly_name: "Movie Time" } } },
    callService: async () => {},
  };
  await tick();
  check(
    "routine button hides name when show_name is false",
    !!routineIconOnly.shadowRoot.querySelector(".button") &&
      !!routineIconOnly.shadowRoot.querySelector(".icon-wrap") &&
      !routineIconOnly.shadowRoot.querySelector(".name"),
    routineIconOnly.shadowRoot.innerHTML
  );


  // --- Dimmer Button card ---
  const DimmerCard = window.customElements.get("dimmer-button-card");
  check("dimmer button element registered", !!DimmerCard);
  check(
    "dimmer button customCards entry",
    window.customCards.some((card) => card.type === "dimmer-button-card" && card.name === "Dimmer Button" && card.preview === true),
    JSON.stringify(window.customCards)
  );

  const dimmerStub = DimmerCard.getStubConfig();
  check("dimmer button stub config", dimmerStub.entity === "" && dimmerStub.name === "" && dimmerStub.icon === "", JSON.stringify(dimmerStub));

  const dimmerForm = DimmerCard.getConfigForm();
  const dimmerFieldNames = dimmerForm.schema.map((field) => field.name);
  check(
    "dimmer button config form fields",
    ["entity", "name", "icon"].every((name) => dimmerFieldNames.includes(name)) &&
      dimmerForm.schema.find((field) => field.name === "entity").required === true &&
      dimmerForm.schema.find((field) => field.name === "entity").selector?.entity?.domain === "light",
    JSON.stringify(dimmerForm.schema)
  );

  const dimmerCard = document.createElement("dimmer-button-card");
  dimmerCard.setConfig({ entity: "light.living_room", name: "Living Room" });
  const dimmerCalls = [];
  dimmerCard.hass = {
    states: {
      "light.living_room": { state: "on", attributes: { friendly_name: "Living Room", brightness: 173, rgb_color: [255, 180, 84] } },
    },
    callService: async (domain, service, data) => { dimmerCalls.push({ domain, service, data }); },
  };
  await tick();

  check(
    "dimmer button renders name",
    dimmerCard.shadowRoot.textContent.includes("Living Room") && !dimmerCard.shadowRoot.textContent.includes("On"),
    dimmerCard.shadowRoot.textContent
  );
  check("dimmer button on styling", !!dimmerCard.shadowRoot.querySelector(".button.on"), dimmerCard.shadowRoot.innerHTML);

  dimmerCard.shadowRoot.querySelector(".main").click();
  await tick();
  check(
    "dimmer button tap toggles light",
    dimmerCalls.length === 1 && dimmerCalls[0].domain === "light" && dimmerCalls[0].service === "toggle" && dimmerCalls[0].data.entity_id === "light.living_room",
    JSON.stringify(dimmerCalls)
  );

  dimmerCard.shadowRoot.querySelector(".controls-btn").click();
  await tick();
  check("dimmer button opens modal", !!dimmerCard.shadowRoot.querySelector(".modal"), dimmerCard.shadowRoot.innerHTML);

  const slider = dimmerCard.shadowRoot.querySelector(".brightness");
  slider.value = "40";
  slider.dispatchEvent(new window.Event("change", { bubbles: true }));
  await tick();
  check(
    "dimmer button brightness change calls light.turn_on",
    dimmerCalls.some((c) => c.domain === "light" && c.service === "turn_on" && c.data.entity_id === "light.living_room" && c.data.brightness_pct === 40),
    JSON.stringify(dimmerCalls)
  );

  const swatch = dimmerCard.shadowRoot.querySelector('.swatch[data-r="6"][data-g="182"][data-b="212"]');
  swatch.click();
  await tick();
  check(
    "dimmer button swatch calls light.turn_on with rgb_color",
    dimmerCalls.some((c) => c.domain === "light" && c.service === "turn_on" && JSON.stringify(c.data.rgb_color) === JSON.stringify([6, 182, 212])),
    JSON.stringify(dimmerCalls)
  );
  const dimmerSwatchLabels = [...dimmerCard.shadowRoot.querySelectorAll(".swatch")].map((el) => el.getAttribute("aria-label"));
  check(
    "dimmer button shows basic color palette",
    JSON.stringify(dimmerSwatchLabels) === JSON.stringify(["Red", "Orange", "Yellow", "Green", "Cyan", "Blue", "Purple", "Pink", "White"]),
    JSON.stringify(dimmerSwatchLabels)
  );

  // --- Server Rack card ---
  const ServerRackCard = window.customElements.get("server-rack-card");
  check("server rack element registered", !!ServerRackCard);
  check(
    "server rack customCards entry",
    window.customCards.some((card) => card.type === "server-rack-card" && card.name === "Server Rack" && card.preview === true),
    JSON.stringify(window.customCards)
  );

  const rackStub = ServerRackCard.getStubConfig();
  check(
    "server rack stub config",
    rackStub.name === "Server Rack" &&
      rackStub.temperature_entity === "sensor.server_rack_temperature" &&
      rackStub.humidity_entity === "sensor.server_rack_humidity" &&
      rackStub.fan1_entity === "switch.server_rack_fan_1" &&
      rackStub.fan2_entity === "switch.server_rack_fan_2",
    JSON.stringify(rackStub)
  );

  const rackForm = ServerRackCard.getConfigForm();
  const rackFieldNames = rackForm.schema.map((field) => field.name);
  check(
    "server rack config form fields",
    ["name", "temperature_entity", "humidity_entity", "fan1_entity", "fan1_name", "fan2_entity", "fan2_name"].every((name) => rackFieldNames.includes(name)) &&
      rackFieldNames.length === 7 &&
      rackForm.schema.find((field) => field.name === "temperature_entity").required === true &&
      rackForm.schema.find((field) => field.name === "humidity_entity").required === true &&
      rackForm.schema.find((field) => field.name === "fan1_entity").required === true &&
      rackForm.schema.find((field) => field.name === "fan2_entity").required === true,
    JSON.stringify(rackForm.schema)
  );

  check(
    "server rack requires temperature entity",
    throws(() => { const el = document.createElement("server-rack-card"); el.setConfig({ name: "Rack", humidity_entity: "sensor.h", fan1_entity: "switch.f1", fan2_entity: "switch.f2" }); })
  );
  check(
    "server rack requires fan entity",
    throws(() => { const el = document.createElement("server-rack-card"); el.setConfig({ name: "Rack", temperature_entity: "sensor.t", humidity_entity: "sensor.h", fan1_entity: "switch.f1" }); })
  );

  const rackCard = document.createElement("server-rack-card");
  rackCard.setConfig({
    name: "Server Rack",
    temperature_entity: "sensor.rack_temperature",
    humidity_entity: "sensor.rack_humidity",
    fan1_entity: "switch.rack_fan_1",
    fan2_entity: "switch.rack_fan_2",
  });
  const rackCalls = [];
  rackCard.hass = {
    states: {
      "sensor.rack_temperature": { state: "27.4", attributes: { unit_of_measurement: "°C" } },
      "sensor.rack_humidity": { state: "45", attributes: { unit_of_measurement: "%" } },
      "switch.rack_fan_1": { state: "on", attributes: { friendly_name: "Fan 1" } },
      "switch.rack_fan_2": { state: "off", attributes: { friendly_name: "Fan 2" } },
    },
    callService: async (domain, service, data) => { rackCalls.push({ domain, service, data }); },
  };
  document.body.appendChild(rackCard);
  await tick();

  check(
    "server rack renders name and sensor values",
    rackCard.shadowRoot.textContent.includes("Server Rack") &&
      rackCard.shadowRoot.textContent.includes("27.4 °C") &&
      rackCard.shadowRoot.textContent.includes("45 %"),
    rackCard.shadowRoot.textContent
  );
  const rackFanButtons = rackCard.shadowRoot.querySelectorAll(".fan-btn");
  const topFanBtn = rackCard.shadowRoot.querySelector('[data-fan-entity="switch.rack_fan_1"]');
  const bottomFanBtn = rackCard.shadowRoot.querySelector('[data-fan-entity="switch.rack_fan_2"]');
  check(
    "server rack renders arrow-only top and bottom fan buttons",
    rackFanButtons.length === 2 &&
      topFanBtn?.getAttribute("aria-label") === "Top fan" &&
      bottomFanBtn?.getAttribute("aria-label") === "Bottom fan" &&
      topFanBtn.textContent.trim() === "" &&
      bottomFanBtn.textContent.trim() === "" &&
      !!topFanBtn.querySelector(".fan-icon") &&
      !!topFanBtn.querySelector(".fan-arrow") &&
      !!bottomFanBtn.querySelector(".fan-icon") &&
      !!bottomFanBtn.querySelector(".fan-arrow") &&
      topFanBtn.querySelector(".fan-arrow").innerHTML.includes("M12 19V5") &&
      bottomFanBtn.querySelector(".fan-arrow").innerHTML.includes("M12 5v14"),
    rackCard.shadowRoot.innerHTML
  );
  check("server rack fan 1 is on", !!rackCard.shadowRoot.querySelector('[data-fan-entity="switch.rack_fan_1"].on'), rackCard.shadowRoot.innerHTML);
  check("server rack fan 2 is off", !rackCard.shadowRoot.querySelector('[data-fan-entity="switch.rack_fan_2"].on'), rackCard.shadowRoot.innerHTML);

  rackCard.shadowRoot.querySelector('[data-fan-entity="switch.rack_fan_1"]').click();
  await tick();
  check(
    "server rack fan click toggles entity",
    rackCalls.length === 1 &&
      rackCalls[0].domain === "homeassistant" &&
      rackCalls[0].service === "toggle" &&
      rackCalls[0].data.entity_id === "switch.rack_fan_1",
    JSON.stringify(rackCalls)
  );

  rackCard.shadowRoot.querySelector('[data-fan-entity="switch.rack_fan_2"]').click();
  await tick();
  check(
    "server rack second fan click toggles other entity",
    rackCalls.length === 2 &&
      rackCalls[1].domain === "homeassistant" &&
      rackCalls[1].service === "toggle" &&
      rackCalls[1].data.entity_id === "switch.rack_fan_2",
    JSON.stringify(rackCalls)
  );

  check(
    "server rack grid options",
    JSON.stringify(rackCard.getGridOptions()) === JSON.stringify({ columns: 12, rows: 1, min_rows: 1 }),
    JSON.stringify(rackCard.getGridOptions())
  );

  const rackUnavailable = document.createElement("server-rack-card");
  rackUnavailable.setConfig({
    name: "Server Rack",
    temperature_entity: "sensor.rack_temperature_missing",
    humidity_entity: "sensor.rack_humidity_missing",
    fan1_entity: "switch.rack_fan_1_missing",
    fan2_entity: "switch.rack_fan_2_missing",
  });
  rackUnavailable.hass = { states: {}, callService: async () => {} };
  document.body.appendChild(rackUnavailable);
  await tick();
  check(
    "server rack unavailable sensors show Unavailable",
    rackUnavailable.shadowRoot.textContent.includes("Unavailable"),
    rackUnavailable.shadowRoot.textContent
  );
  const unavailableFanBtn = rackUnavailable.shadowRoot.querySelector('[data-fan-entity="switch.rack_fan_1_missing"]');
  check(
    "server rack unavailable fan is disabled",
    !!unavailableFanBtn && unavailableFanBtn.disabled === true,
    rackUnavailable.shadowRoot.innerHTML
  );

  const rackNamed = document.createElement("server-rack-card");
  rackNamed.setConfig({
    name: "Server Rack",
    temperature_entity: "sensor.rack_temperature",
    humidity_entity: "sensor.rack_humidity",
    fan1_entity: "switch.rack_fan_1",
    fan1_name: "Exhaust",
    fan2_entity: "switch.rack_fan_2",
    fan2_name: "Intake",
  });
  rackNamed.hass = {
    states: {
      "sensor.rack_temperature": { state: "27.4", attributes: { unit_of_measurement: "°C" } },
      "sensor.rack_humidity": { state: "45", attributes: { unit_of_measurement: "%" } },
      "switch.rack_fan_1": { state: "on", attributes: { friendly_name: "Fan 1" } },
      "switch.rack_fan_2": { state: "off", attributes: { friendly_name: "Fan 2" } },
    },
    callService: async () => {},
  };
  document.body.appendChild(rackNamed);
  await tick();
  const namedTopFan = rackNamed.shadowRoot.querySelector('[data-fan-entity="switch.rack_fan_1"]');
  const namedBottomFan = rackNamed.shadowRoot.querySelector('[data-fan-entity="switch.rack_fan_2"]');
  check(
    "server rack fan names are accessible labels without visible titles",
    namedTopFan?.getAttribute("aria-label") === "Exhaust (Top fan)" &&
      namedBottomFan?.getAttribute("aria-label") === "Intake (Bottom fan)" &&
      namedTopFan?.getAttribute("title") === "Exhaust (Top fan)" &&
      namedBottomFan?.getAttribute("title") === "Intake (Bottom fan)" &&
      namedTopFan.textContent.trim() === "" &&
      namedBottomFan.textContent.trim() === "" &&
      !rackNamed.shadowRoot.textContent.includes("Exhaust") &&
      !rackNamed.shadowRoot.textContent.includes("Intake"),
    rackNamed.shadowRoot.innerHTML
  );


  // ---- Uptime timeline card ----
  const UptimeCard = window.customElements.get("uptime-timeline-card");
  check("uptime timeline element registered", !!UptimeCard);
  check(
    "uptime timeline customCards entry",
    (window.customCards || []).some(
      (card) =>
        card.type === "uptime-timeline-card" &&
        card.name === "Uptime Timeline" &&
        typeof card.description === "string" &&
        card.description.length > 0 &&
        card.preview === true
    )
  );

  const uptimeStub = UptimeCard.getStubConfig();
  check(
    "uptime timeline stub config",
    uptimeStub.entity === "binary_sensor.website" &&
      uptimeStub.name === "" &&
      uptimeStub.hours === 24,
    JSON.stringify(uptimeStub)
  );
  const uptimeForm = UptimeCard.getConfigForm();
  const uptimeFieldNames = uptimeForm.schema.map((field) => field.name);
  check(
    "uptime timeline config form fields",
    ["entity", "name", "hours"].every((name) => uptimeFieldNames.includes(name)) &&
      uptimeForm.schema.find((field) => field.name === "entity")?.required === true &&
      uptimeForm.schema.every((field) => field.selector !== undefined),
    JSON.stringify(uptimeForm.schema)
  );
  const uptimeHoursField = uptimeForm.schema.find((field) => field.name === "hours");
  check(
    "uptime timeline hours bounds",
    uptimeHoursField?.selector?.number?.min === 1 &&
      uptimeHoursField?.selector?.number?.max === 168 &&
      uptimeHoursField?.selector?.number?.step === 1,
    JSON.stringify(uptimeHoursField)
  );

  function makeUptimeHass(state, friendlyName = "Website", historyResolver) {
    const calls = [];
    return {
      calls,
      hass: {
        states: {
          "binary_sensor.website_http": {
            state,
            attributes: { friendly_name: friendlyName },
          },
        },
        connection: {
          sendMessagePromise(message) {
            calls.push(message);
            if (historyResolver) {
              return Promise.resolve(historyResolver(message));
            }
            return Promise.resolve({ "binary_sensor.website_http": [] });
          },
        },
      },
    };
  }

  function makeUptimeCard(config, hass) {
    const el = document.createElement("uptime-timeline-card");
    el.setConfig(config);
    document.body.appendChild(el);
    if (hass) {
      el.hass = hass;
    }
    return el;
  }

  const uptimeNow = Date.now();
  const uptimeHistory = {
    "binary_sensor.website_http": [
      { s: "on", lu: (uptimeNow - 23 * 60 * 60 * 1000) / 1000 },
      { s: "off", lu: (uptimeNow - 2 * 60 * 60 * 1000) / 1000 },
      { s: "on", lu: (uptimeNow - 1 * 60 * 60 * 1000) / 1000 },
    ],
  };
  const uptimeCtx = makeUptimeHass("on", "Website", () => uptimeHistory);
  const uptimeEl = makeUptimeCard(
    { entity: "binary_sensor.website_http", name: "Website", hours: 24 },
    uptimeCtx.hass
  );
  await tick();
  check("uptime timeline shadow root exists", !!uptimeEl.shadowRoot);
  check("uptime timeline renders ha-card", !!uptimeEl.shadowRoot.querySelector("ha-card"));
  check(
    "uptime timeline renders configured name",
    uptimeEl.shadowRoot.querySelector(".name")?.textContent === "Website",
    uptimeEl.shadowRoot.querySelector(".name")?.textContent
  );
  check(
    "uptime timeline shows online status",
    uptimeEl.shadowRoot.textContent.includes("Online"),
    uptimeEl.shadowRoot.textContent
  );
  check(
    "uptime timeline renders timeline segments",
    uptimeEl.shadowRoot.querySelectorAll(".timeline .seg").length >= 2,
    String(uptimeEl.shadowRoot.querySelectorAll(".timeline .seg").length)
  );
  check(
    "uptime timeline renders uptime percent",
    /Uptime\s+\d/.test(uptimeEl.shadowRoot.textContent),
    uptimeEl.shadowRoot.textContent
  );
  check(
    "uptime timeline requested history for entity",
    uptimeCtx.calls.some(
      (msg) =>
        msg.type === "history/history_during_period" &&
        Array.isArray(msg.entity_ids) &&
        msg.entity_ids.length === 1 &&
        msg.entity_ids[0] === "binary_sensor.website_http" &&
        msg.include_start_time_state === true &&
        msg.significant_changes_only === false &&
        msg.no_attributes === true
    ),
    JSON.stringify(uptimeCtx.calls)
  );

  // Offline state
  const offlineCtx = makeUptimeHass("off", "Website", () => ({
    "binary_sensor.website_http": [
      { s: "on", lu: (uptimeNow - 5 * 60 * 60 * 1000) / 1000 },
      { s: "off", lu: (uptimeNow - 30 * 60 * 1000) / 1000 },
    ],
  }));
  const offlineEl = makeUptimeCard(
    { entity: "binary_sensor.website_http", name: "Website", hours: 24 },
    offlineCtx.hass
  );
  await tick();
  check(
    "uptime timeline shows offline status",
    offlineEl.shadowRoot.textContent.includes("Offline") &&
      !!offlineEl.shadowRoot.querySelector(".status.down"),
    offlineEl.shadowRoot.textContent
  );

  // Unavailable state
  const uptimeUnavailableCtx = makeUptimeHass("unavailable", "Website", () => ({
    "binary_sensor.website_http": [],
  }));
  const uptimeUnavailableEl = makeUptimeCard(
    { entity: "binary_sensor.website_http", hours: 24 },
    uptimeUnavailableCtx.hass
  );
  await tick();
  check(
    "uptime timeline shows unavailable status",
    uptimeUnavailableEl.shadowRoot.textContent.includes("Unavailable") &&
      !!uptimeUnavailableEl.shadowRoot.querySelector(".status.unknown"),
    uptimeUnavailableEl.shadowRoot.textContent
  );

  // Config validation
  check(
    "uptime timeline rejects invalid config",
    throws(() => document.createElement("uptime-timeline-card").setConfig(null)) &&
      throws(() =>
        document.createElement("uptime-timeline-card").setConfig({
          entity: "binary_sensor.website_http",
          hours: 0,
        })
      ) &&
      throws(() =>
        document.createElement("uptime-timeline-card").setConfig({
          entity: "binary_sensor.website_http",
          hours: 999,
        })
      ) &&
      throws(() =>
        document.createElement("uptime-timeline-card").setConfig({
          entity: "binary_sensor.website_http",
          hours: "nope",
        })
      )
  );

  // Grid options
  const uptimeGrid = document.createElement("uptime-timeline-card");
  uptimeGrid.setConfig({ entity: "binary_sensor.website_http", hours: 24 });
  const uptimeGridOpts = uptimeGrid.getGridOptions();
  check(
    "uptime timeline grid options",
    uptimeGridOpts.columns === 12 &&
      uptimeGridOpts.rows === 2 &&
      uptimeGridOpts.min_rows === 2,
    JSON.stringify(uptimeGridOpts)
  );

  // --- Air Purifier card ---
  const AirPurifierCard = window.customElements.get("air-purifier-card");
  check("air purifier element registered", !!AirPurifierCard);
  check(
    "air purifier customCards entry",
    (window.customCards || []).some(
      (card) =>
        card.type === "air-purifier-card" &&
        card.name === "Air Purifier" &&
        card.description.toLowerCase().includes("air quality") &&
        card.preview === true
    ),
    JSON.stringify(window.customCards)
  );

  const purifierStub = AirPurifierCard.getStubConfig();
  check(
    "air purifier stub config",
    purifierStub.entity === "" &&
      purifierStub.name === "" &&
      purifierStub.air_quality_entity === "" &&
      purifierStub.filter_entity === "",
    JSON.stringify(purifierStub)
  );

  const purifierForm = AirPurifierCard.getConfigForm();
  const purifierFieldNames = purifierForm.schema.map((field) => field.name);
  check(
    "air purifier config form fields",
    ["entity", "name", "air_quality_entity", "filter_entity"].every((name) =>
      purifierFieldNames.includes(name)
    ) &&
      purifierForm.schema.every((field) => field.selector !== undefined) &&
      purifierForm.schema.find((field) => field.name === "entity").required === true &&
      purifierForm.schema.find((field) => field.name === "entity").selector?.entity?.domain === "fan" &&
      purifierForm.schema.find((field) => field.name === "air_quality_entity").selector?.entity?.domain ===
        "sensor" &&
      purifierForm.schema.find((field) => field.name === "filter_entity").selector?.entity?.domain ===
        "sensor",
    JSON.stringify(purifierForm.schema)
  );

  check(
    "air purifier config validation",
    throws(() => document.createElement("air-purifier-card").setConfig(null)) &&
      throws(() => document.createElement("air-purifier-card").setConfig({})) &&
      throws(() =>
        document.createElement("air-purifier-card").setConfig({ entity: "  " })
      ) &&
      throws(() =>
        document.createElement("air-purifier-card").setConfig({
          entity: "fan.air",
          filter_entity: 5,
        })
      ),
    "expected invalid config to throw"
  );

  function makePurifierHass({ states = {}, calls = [] } = {}) {
    return {
      states,
      calls,
      callService: async (domain, service, data) => {
        calls.push({ domain, service, data });
      },
    };
  }

  function makePurifierCard(config, hass) {
    const el = document.createElement("air-purifier-card");
    el.setConfig(config);
    document.body.appendChild(el);
    if (hass) {
      el.hass = hass;
    }
    return el;
  }

  const purifierCalls = [];
  const purifierHass = makePurifierHass({
    calls: purifierCalls,
    states: {
      "fan.living_room_purifier": {
        state: "on",
        attributes: { friendly_name: "Living Room Purifier", percentage: 50 },
      },
      "sensor.living_room_pm25": {
        state: "12.4",
        attributes: { unit_of_measurement: "µg/m³" },
      },
      "sensor.living_room_filter": {
        state: "64",
        attributes: { unit_of_measurement: "%" },
      },
    },
  });
  const purifierEl = makePurifierCard(
    {
      entity: "fan.living_room_purifier",
      air_quality_entity: "sensor.living_room_pm25",
      filter_entity: "sensor.living_room_filter",
    },
    purifierHass
  );
  await tick();
  const pRoot = purifierEl.shadowRoot;
  check("air purifier shadow root exists", !!pRoot);
  check("air purifier renders ha-card", !!pRoot.querySelector("ha-card"));
  check("air purifier on styling", !!pRoot.querySelector("ha-card.on"), pRoot.innerHTML);
  check(
    "air purifier name from friendly name",
    pRoot.querySelector(".name")?.textContent === "Living Room Purifier",
    pRoot.querySelector(".name")?.textContent
  );
  check(
    "air purifier shows formatted air quality and filter",
    pRoot.querySelector(".primary-value")?.textContent === "12.4µg/m³" &&
      pRoot.querySelector(".primary-value .unit")?.textContent === "µg/m³" &&
      pRoot.querySelector(".filter-value")?.textContent === "64%" &&
      pRoot.querySelector(".filter-label")?.textContent === "Filter",
    pRoot.innerHTML
  );
  check(
    "air purifier aria label includes formatted metrics",
    pRoot.querySelector(".main")?.getAttribute("aria-label") ===
      "Toggle Living Room Purifier, Air quality 12.4 µg/m³, Filter 64%",
    pRoot.querySelector(".main")?.getAttribute("aria-label")
  );
  check(
    "air purifier good air quality accent",
    pRoot.querySelector("ha-card").style.getPropertyValue("--accent-a") === "#4fc3f7" &&
      pRoot.querySelector("ha-card").style.getPropertyValue("--accent-b") === "#34d399",
    pRoot.querySelector("ha-card").getAttribute("style")
  );
  check(
    "air purifier has no quality chip or state text",
    !pRoot.querySelector(".quality-pill") &&
      !pRoot.textContent.includes("Good") &&
      !pRoot.textContent.includes("On") &&
      !pRoot.textContent.includes("Moderate"),
    pRoot.textContent
  );
  const purifierFontStyle = document.getElementById("figment-air-purifier-card-fonts");
  check(
    "air purifier uses condensed typography and embedded fonts",
    pRoot.querySelector("style").textContent.includes("Barlow Condensed") &&
      purifierFontStyle?.textContent.includes("@font-face") &&
      purifierFontStyle.textContent.includes("font-weight: 200") &&
      purifierFontStyle.textContent.includes("font-weight: 500") &&
      purifierFontStyle.textContent.includes("data:font/woff2;base64,"),
    "missing condensed font styles"
  );
  check(
    "air purifier card size and grid options",
    purifierEl.getCardSize() === 2 &&
      JSON.stringify(purifierEl.getGridOptions()) ===
        JSON.stringify({ columns: 12, min_columns: 2, rows: 2, min_rows: 1 }),
    JSON.stringify(purifierEl.getGridOptions())
  );
  check(
    "air purifier responsive container and height styles",
    pRoot.querySelector("style").textContent.includes("container-type: inline-size") &&
      pRoot
        .querySelector("style")
        .textContent.includes("clamp(1.05rem, 16.5cqw, 5.2rem)") &&
      pRoot.querySelector("style").textContent.includes(':host([data-height="short"]) .body') &&
      pRoot.querySelector("style").textContent.includes("@container (max-width: 230px)"),
    "missing responsive styles"
  );

  const purifierMain = pRoot.querySelector(".main");
  check(
    "air purifier whole card is a button",
    purifierMain?.tagName === "BUTTON" && purifierMain.getAttribute("type") === "button",
    purifierMain?.outerHTML
  );
  purifierMain.click();
  await tick();
  check(
    "air purifier tap toggles fan",
    purifierCalls.length === 1 &&
      purifierCalls[0].domain === "fan" &&
      purifierCalls[0].service === "toggle" &&
      purifierCalls[0].data.entity_id === "fan.living_room_purifier",
    JSON.stringify(purifierCalls)
  );

  pRoot.querySelector(".settings").click();
  await tick();
  check(
    "air purifier settings opens fan power modal",
    !!pRoot.querySelector(".modal") &&
      pRoot.querySelector(".modal")?.getAttribute("role") === "dialog" &&
      pRoot.querySelector(".modal")?.getAttribute("aria-label") === "Fan power" &&
      !pRoot.querySelector(".modal-title") &&
      !pRoot.querySelector(".modal-sub"),
    pRoot.innerHTML
  );
  const purifierMarks = [...pRoot.querySelectorAll(".mark")];
  const purifierCss = pRoot.querySelector("style").textContent;
  check(
    "air purifier slider shows prominent 0 25 50 75 100% marks without readout",
    purifierMarks.map((el) => el.textContent).join(",") === "0,25,50,75,100%" &&
      pRoot.querySelector(".mark.active")?.textContent === "50" &&
      !pRoot.querySelector(".readout") &&
      !purifierCss.includes(".readout") &&
      /\.mark\s*\{[^}]*font-size:\s*0\.86rem[^}]*font-weight:\s*700/.test(purifierCss) &&
      /\.mark\.active\s*\{[^}]*color:\s*var\(--primary-color/.test(purifierCss),
    JSON.stringify(purifierMarks.map((el) => el.textContent))
  );
  const purifierSlider = pRoot.querySelector(".fan-slider");
  check(
    "air purifier slider initialized from snapped fan percentage",
    purifierSlider?.getAttribute("step") === "25" &&
      purifierSlider?.getAttribute("aria-valuetext") === "50%" &&
      purifierSlider?.value === "50" &&
      pRoot.querySelector(".slider-fill")?.style.width === "50%" &&
      pRoot.querySelector(".slider-thumb")?.style.left === "50%",
    `${purifierSlider?.value} ${purifierSlider?.getAttribute("aria-valuetext")}`
  );
  purifierSlider.value = "60";
  purifierSlider.dispatchEvent(new window.Event("input", { bubbles: true }));
  check(
    "air purifier slider snaps down to closest setting on input without service call",
    purifierSlider.value === "50" &&
      purifierSlider.getAttribute("aria-valuetext") === "50%" &&
      pRoot.querySelector(".slider-fill")?.style.width === "50%" &&
      pRoot.querySelector(".slider-thumb")?.style.left === "50%" &&
      pRoot.querySelector(".mark.active")?.textContent === "50" &&
      purifierCalls.length === 1,
    `${purifierSlider.value} ${pRoot.querySelector(".mark.active")?.textContent}`
  );
  purifierSlider.value = "74";
  purifierSlider.dispatchEvent(new window.Event("input", { bubbles: true }));
  check(
    "air purifier slider snaps up to closest setting on input",
    purifierSlider.value === "75" &&
      purifierSlider.getAttribute("aria-valuetext") === "75%" &&
      pRoot.querySelector(".slider-fill")?.style.width === "75%" &&
      pRoot.querySelector(".slider-thumb")?.style.left === "75%" &&
      pRoot.querySelector(".mark.active")?.textContent === "75" &&
      purifierCalls.length === 1,
    `${purifierSlider.value} ${pRoot.querySelector(".mark.active")?.textContent}`
  );
  purifierSlider.dispatchEvent(new window.Event("change", { bubbles: true }));
  await tick();
  check(
    "air purifier slider change calls fan.set_percentage",
    purifierCalls.some(
      (call) =>
        call.domain === "fan" &&
        call.service === "set_percentage" &&
        call.data.entity_id === "fan.living_room_purifier" &&
        call.data.percentage === 75
    ),
    JSON.stringify(purifierCalls)
  );

  purifierEl.hass = makePurifierHass({
    calls: purifierCalls,
    states: {
      "fan.living_room_purifier": {
        state: "on",
        attributes: { friendly_name: "Living Room Purifier", percentage: 40 },
      },
      "sensor.living_room_pm25": {
        state: "38",
        attributes: { unit_of_measurement: "µg/m³" },
      },
      "sensor.living_room_filter": {
        state: "15",
        attributes: { unit_of_measurement: "%" },
      },
    },
  });
  check(
    "air purifier hass update keeps modal open and updates metrics",
    !!pRoot.querySelector(".modal") &&
      pRoot.querySelector(".primary-value")?.textContent === "38µg/m³" &&
      pRoot.querySelector(".filter-value")?.textContent === "15%" &&
      pRoot.querySelector(".metric-secondary")?.dataset.tone === "warning" &&
      pRoot.querySelector("ha-card").style.getPropertyValue("--accent-a") === "#ff9800",
    pRoot.innerHTML
  );
  check(
    "air purifier slider ignores stale hass state while change is pending",
    pRoot.querySelector(".fan-slider")?.value === "75" &&
      pRoot.querySelector(".slider-fill")?.style.width === "75%" &&
      pRoot.querySelector(".slider-thumb")?.style.left === "75%" &&
      pRoot.querySelector(".mark.active")?.textContent === "75",
    `${pRoot.querySelector(".fan-slider")?.value} ${pRoot.querySelector(".mark.active")?.textContent}`
  );

  purifierEl.hass = makePurifierHass({
    calls: purifierCalls,
    states: {
      "fan.living_room_purifier": {
        state: "on",
        attributes: { friendly_name: "Living Room Purifier", percentage: 75 },
      },
      "sensor.living_room_pm25": {
        state: "38",
        attributes: { unit_of_measurement: "µg/m³" },
      },
      "sensor.living_room_filter": {
        state: "15",
        attributes: { unit_of_measurement: "%" },
      },
    },
  });
  check(
    "air purifier slider clears pending once hass reports the requested value",
    pRoot.querySelector(".fan-slider")?.value === "75" &&
      pRoot.querySelector(".slider-fill")?.style.width === "75%" &&
      pRoot.querySelector(".mark.active")?.textContent === "75",
    `${pRoot.querySelector(".fan-slider")?.value} ${pRoot.querySelector(".mark.active")?.textContent}`
  );

  purifierEl.hass = makePurifierHass({
    calls: purifierCalls,
    states: {
      "fan.living_room_purifier": {
        state: "on",
        attributes: { friendly_name: "Living Room Purifier", percentage: 40 },
      },
      "sensor.living_room_pm25": {
        state: "38",
        attributes: { unit_of_measurement: "µg/m³" },
      },
      "sensor.living_room_filter": {
        state: "15",
        attributes: { unit_of_measurement: "%" },
      },
    },
  });
  check(
    "air purifier slider follows snapped hass percentage after pending clears",
    pRoot.querySelector(".fan-slider")?.value === "50" &&
      pRoot.querySelector(".slider-fill")?.style.width === "50%" &&
      pRoot.querySelector(".slider-thumb")?.style.left === "50%" &&
      pRoot.querySelector(".mark.active")?.textContent === "50",
    `${pRoot.querySelector(".fan-slider")?.value} ${pRoot.querySelector(".mark.active")?.textContent}`
  );

  const focusedSlider = pRoot.querySelector(".fan-slider");
  focusedSlider.focus();
  focusedSlider.value = "100";
  focusedSlider.dispatchEvent(new window.Event("input", { bubbles: true }));
  purifierEl.hass = makePurifierHass({
    calls: purifierCalls,
    states: {
      "fan.living_room_purifier": {
        state: "on",
        attributes: { friendly_name: "Living Room Purifier", percentage: 40 },
      },
      "sensor.living_room_pm25": {
        state: "38",
        attributes: { unit_of_measurement: "µg/m³" },
      },
      "sensor.living_room_filter": {
        state: "15",
        attributes: { unit_of_measurement: "%" },
      },
    },
  });
  check(
    "air purifier hass update preserves in-progress slider input while focused",
    pRoot.activeElement === focusedSlider &&
      focusedSlider.value === "100" &&
      focusedSlider.getAttribute("aria-valuetext") === "100%" &&
      pRoot.querySelector(".slider-fill")?.style.width === "100%" &&
      pRoot.querySelector(".slider-thumb")?.style.left === "100%" &&
      pRoot.querySelector(".mark.active")?.textContent === "100%",
    `${focusedSlider.value} ${pRoot.querySelector(".mark.active")?.textContent}`
  );
  focusedSlider.blur();
  purifierEl.hass = makePurifierHass({
    calls: purifierCalls,
    states: {
      "fan.living_room_purifier": {
        state: "on",
        attributes: { friendly_name: "Living Room Purifier", percentage: 40 },
      },
      "sensor.living_room_pm25": {
        state: "38",
        attributes: { unit_of_measurement: "µg/m³" },
      },
      "sensor.living_room_filter": {
        state: "15",
        attributes: { unit_of_measurement: "%" },
      },
    },
  });
  check(
    "air purifier slider syncs to snapped state again after blur",
    focusedSlider.value === "50" &&
      pRoot.querySelector(".slider-fill")?.style.width === "50%" &&
      pRoot.querySelector(".slider-thumb")?.style.left === "50%" &&
      pRoot.querySelector(".mark.active")?.textContent === "50",
    `${focusedSlider.value} ${pRoot.querySelector(".mark.active")?.textContent}`
  );

  pRoot.querySelector(".done").click();
  await tick();
  check("air purifier Done closes modal", !pRoot.querySelector(".modal"));

  pRoot.querySelector(".settings").click();
  pRoot.querySelector(".overlay").click();
  check("air purifier backdrop click closes modal", !pRoot.querySelector(".modal"));

  purifierEl.hass = makePurifierHass({
    calls: purifierCalls,
    states: {
      "fan.living_room_purifier": {
        state: "on",
        attributes: { friendly_name: "Living Room Purifier", percentage: 100 },
      },
      "sensor.living_room_pm25": {
        state: "88",
        attributes: { unit_of_measurement: "µg/m³" },
      },
      "sensor.living_room_filter": {
        state: "81",
        attributes: { unit_of_measurement: "%" },
      },
    },
  });
  check(
    "air purifier poor air quality accent",
    pRoot.querySelector("ha-card").style.getPropertyValue("--accent-a") === "#f44336" &&
      pRoot.querySelector("ha-card").style.getPropertyValue("--accent-b") === "#ff8a4c",
    pRoot.querySelector("ha-card").getAttribute("style")
  );

  purifierEl.hass = makePurifierHass({
    calls: purifierCalls,
    states: {
      "fan.living_room_purifier": {
        state: "off",
        attributes: { friendly_name: "Living Room Purifier" },
      },
      "sensor.living_room_pm25": {
        state: "88",
        attributes: { unit_of_measurement: "µg/m³" },
      },
      "sensor.living_room_filter": {
        state: "12",
        attributes: { unit_of_measurement: "%" },
      },
    },
  });
  check(
    "air purifier off state is neutral with warning filter",
    !!pRoot.querySelector("ha-card.off") &&
      !pRoot.querySelector("ha-card.on") &&
      pRoot.querySelector(".filter-value")?.textContent === "12%" &&
      pRoot.querySelector(".metric-secondary")?.dataset.tone === "warning" &&
      pRoot.querySelector(".primary-value")?.textContent === "88µg/m³",
    pRoot.innerHTML
  );
  pRoot.querySelector(".settings").click();
  check(
    "air purifier off fan slider starts at 0 when percentage missing",
    pRoot.querySelector(".fan-slider")?.value === "0" &&
      pRoot.querySelector(".slider-fill")?.style.width === "0%" &&
      pRoot.querySelector(".mark.active")?.textContent === "0",
    pRoot.querySelector(".fan-slider")?.value
  );
  pRoot.querySelector(".overlay").click();

  const purifierNoMetricsEl = makePurifierCard(
    { entity: "fan.hallway", name: "Hallway" },
    makePurifierHass({
      states: { "fan.hallway": { state: "on", attributes: { percentage: 25 } } },
    })
  );
  await tick();
  check(
    "air purifier without optional sensors hides metrics",
    !purifierNoMetricsEl.shadowRoot.querySelector(".metric-primary") &&
      !purifierNoMetricsEl.shadowRoot.querySelector(".metric-secondary") &&
      !purifierNoMetricsEl.shadowRoot.querySelector(".metrics") &&
      purifierNoMetricsEl.shadowRoot.querySelector(".name")?.textContent === "Hallway" &&
      purifierNoMetricsEl.shadowRoot.querySelector(".main")?.getAttribute("aria-label") ===
        "Toggle Hallway",
    purifierNoMetricsEl.shadowRoot.innerHTML
  );

  const purifierMissingEl = makePurifierCard(
    {
      entity: "fan.office",
      air_quality_entity: "sensor.office_pm25",
      filter_entity: "sensor.office_filter",
    },
    makePurifierHass({
      states: {
        "fan.office": { state: "on", attributes: {} },
        "sensor.office_pm25": { state: "unavailable", attributes: {} },
        "sensor.office_filter": { state: "unknown", attributes: {} },
      },
    })
  );
  await tick();
  check(
    "air purifier unavailable sensors render fallback text",
    purifierMissingEl.shadowRoot.querySelector(".name")?.textContent === "fan.office" &&
      purifierMissingEl.shadowRoot
        .querySelector(".metric-primary")
        ?.classList.contains("unavailable") &&
      purifierMissingEl.shadowRoot.querySelector(".primary-value")?.textContent ===
        "unavailable" &&
      purifierMissingEl.shadowRoot.querySelector(".filter-value")?.textContent === "unknown" &&
      !purifierMissingEl.shadowRoot.querySelector(".metrics")?.classList.contains("single"),
    purifierMissingEl.shadowRoot.innerHTML
  );

  const purifierFilterOnlyEl = makePurifierCard(
    { entity: "fan.filter_only", filter_entity: "sensor.filter_life" },
    makePurifierHass({
      states: {
        "fan.filter_only": { state: "on", attributes: { percentage: 30 } },
        "sensor.filter_life": { state: "34", attributes: { unit_of_measurement: "%" } },
      },
    })
  );
  await tick();
  check(
    "air purifier filter-only metrics use single alignment",
    !purifierFilterOnlyEl.shadowRoot.querySelector(".metric-primary") &&
      purifierFilterOnlyEl.shadowRoot.querySelector(".metric-secondary .filter-value")
        ?.textContent === "34%" &&
      purifierFilterOnlyEl.shadowRoot.querySelector(".metrics")?.classList.contains("single") &&
      !purifierFilterOnlyEl.shadowRoot.querySelector(".divider"),
    purifierFilterOnlyEl.shadowRoot.innerHTML
  );

  const purifierEscapeEl = makePurifierCard(
    {
      entity: "fan.kitchen",
      name: "<b>Kitchen</b>",
      air_quality_entity: "sensor.kitchen_air",
    },
    makePurifierHass({
      states: {
        "fan.kitchen": { state: "on", attributes: { percentage: 20 } },
        "sensor.kitchen_air": { state: "<img src=x>", attributes: {} },
      },
    })
  );
  await tick();
  check(
    "air purifier escapes configured name and sensor text",
    purifierEscapeEl.shadowRoot.querySelector(".name")?.textContent === "<b>Kitchen</b>" &&
      !purifierEscapeEl.shadowRoot.querySelector(".name b") &&
      purifierEscapeEl.shadowRoot.querySelector(".primary-value")?.textContent === "<img src=x>" &&
      !purifierEscapeEl.shadowRoot.querySelector(".primary-value img"),
    purifierEscapeEl.shadowRoot.innerHTML
  );

  const originalPurifierResizeObserver = window.ResizeObserver;
  let purifierResizeCallback = null;
  let purifierResizeDisconnected = false;
  window.ResizeObserver = class {
    constructor(callback) {
      purifierResizeCallback = callback;
    }
    observe() {}
    disconnect() {
      purifierResizeDisconnected = true;
    }
  };
  const responsivePurifierEl = makePurifierCard(
    {
      entity: "fan.living_room_purifier",
      air_quality_entity: "sensor.living_room_pm25",
      filter_entity: "sensor.living_room_filter",
    },
    purifierHass
  );
  check(
    "air purifier observes its rendered height",
    typeof purifierResizeCallback === "function"
  );
  purifierResizeCallback([{ contentRect: { height: 56 } }]);
  check(
    "air purifier one-row height switches to short layout",
    responsivePurifierEl.dataset.height === "short" &&
      responsivePurifierEl.shadowRoot
        .querySelector("style")
        .textContent.includes(':host([data-height="short"]) .body'),
    responsivePurifierEl.dataset.height
  );
  purifierResizeCallback([{ contentRect: { height: 120 } }]);
  check(
    "air purifier two-row height uses medium layout",
    responsivePurifierEl.dataset.height === "medium",
    responsivePurifierEl.dataset.height
  );
  purifierResizeCallback([{ contentRect: { height: 184 } }]);
  check(
    "air purifier tall height uses default layout",
    responsivePurifierEl.dataset.height === "tall",
    responsivePurifierEl.dataset.height
  );
  responsivePurifierEl.remove();
  check("air purifier disconnects its height observer", purifierResizeDisconnected === true);
  window.ResizeObserver = originalPurifierResizeObserver;

  // ---- Thermostat card ----
  const ThermostatCard = window.customElements.get("thermostat-card");
  check("thermostat element registered", !!ThermostatCard);
  check(
    "thermostat customCards entry",
    (window.customCards || []).some(
      (card) =>
        card.type === "thermostat-card" &&
        card.name === "Thermostat" &&
        card.description.toLowerCase().includes("climate") &&
        card.preview === true
    ),
    JSON.stringify(window.customCards)
  );

  const thermostatStub = ThermostatCard.getStubConfig();
  check(
    "thermostat stub config",
    thermostatStub.entity === "" &&
      thermostatStub.name === "" &&
      thermostatStub.aux_heat_entity === "",
    JSON.stringify(thermostatStub)
  );

  const thermostatForm = ThermostatCard.getConfigForm();
  const thermostatFieldNames = thermostatForm.schema.map((field) => field.name);
  check(
    "thermostat config form fields",
    ["entity", "name", "aux_heat_entity"].every((name) =>
      thermostatFieldNames.includes(name)
    ) &&
      thermostatForm.schema.every((field) => field.selector !== undefined) &&
      thermostatForm.schema.find((field) => field.name === "entity")?.required === true &&
      thermostatForm.schema.find((field) => field.name === "entity")?.selector?.entity
        ?.domain === "climate" &&
      JSON.stringify(
        thermostatForm.schema.find((field) => field.name === "aux_heat_entity")?.selector
          ?.entity?.domain
      ) === JSON.stringify(["switch", "binary_sensor"]),
    JSON.stringify(thermostatForm.schema)
  );

  check(
    "thermostat config validation",
    throws(() => document.createElement("thermostat-card").setConfig(null)) &&
      throws(() => document.createElement("thermostat-card").setConfig({})) &&
      throws(() =>
        document.createElement("thermostat-card").setConfig({ entity: "  " })
      ) &&
      throws(() =>
        document.createElement("thermostat-card").setConfig({
          entity: "climate.living_room",
          aux_heat_entity: 5,
        })
      ),
    "expected invalid config to throw"
  );

  const thermostatFontStyle = document.getElementById("figment-thermostat-card-fonts");
  check(
    "thermostat injects document-level Barlow Condensed font faces",
    !!thermostatFontStyle &&
      ["200", "300", "400", "500"].every((weight) =>
        thermostatFontStyle.textContent.includes(`font-weight: ${weight}`)
      ) &&
      thermostatFontStyle.textContent.includes('font-family: "Barlow Condensed"') &&
      thermostatFontStyle.textContent.includes("font-display: swap") &&
      thermostatFontStyle.textContent.includes("data:font/woff2;base64,"),
    thermostatFontStyle?.textContent.slice(0, 200)
  );

  function makeThermostatHass({
    state = "heat_cool",
    attributes = {},
    aux = "on",
    fanModes = ["auto", "on"],
    calls = [],
    config = undefined,
  } = {}) {
    const states = {
      "climate.living_room": {
        state,
        attributes: {
          friendly_name: "Living Room",
          temperature_unit: "°F",
          min_temp: 60,
          max_temp: 80,
          target_temp_step: 1,
          hvac_modes: ["off", "heat", "cool", "heat_cool"],
          current_temperature: 66.4,
          target_temp_low: 68,
          target_temp_high: 75,
          hvac_action: "heating",
          fan_modes: fanModes,
          fan_mode: "auto",
          ...attributes,
        },
      },
    };
    if (aux !== null) {
      states["binary_sensor.aux_heat"] = { state: aux, attributes: {} };
    }
    return {
      states,
      calls,
      config,
      callService: async (domain, service, data) => {
        calls.push({ domain, service, data });
      },
    };
  }

  function makeThermostatCard(config, hass) {
    const el = document.createElement("thermostat-card");
    el.setConfig(config);
    document.body.appendChild(el);
    if (hass) {
      el.hass = hass;
    }
    return el;
  }

  const thermostatCalls = [];
  const thermostatHass = makeThermostatHass({ calls: thermostatCalls });
  const thermostatEl = makeThermostatCard(
    {
      entity: " climate.living_room ",
      name: "Living Room",
      aux_heat_entity: " binary_sensor.aux_heat ",
    },
    thermostatHass
  );
  await tick();
  const thermostatRoot = thermostatEl.shadowRoot;
  const thermostatCard = thermostatRoot.querySelector("ha-card");
  check("thermostat shadow root exists", !!thermostatRoot);
  check("thermostat card size", thermostatEl.getCardSize() === 6, String(thermostatEl.getCardSize()));
  const thermostatGrid = thermostatEl.getGridOptions();
  check(
    "thermostat grid options are full-width six rows",
    thermostatGrid.columns === "full" &&
      thermostatGrid.rows === 6 &&
      thermostatGrid.min_rows === 6 &&
      thermostatGrid.max_rows === 6 &&
      thermostatGrid.min_columns === undefined &&
      thermostatGrid.max_columns === undefined,
    JSON.stringify(thermostatGrid)
  );
  check(
    "thermostat card fills its grid cell with container sizing",
    thermostatRoot.querySelector("style").textContent.includes("height: 100%") &&
      thermostatRoot.querySelector("style").textContent.includes("container-type: inline-size") &&
      thermostatRoot.querySelector("style").textContent.includes("@container (max-width: 380px)") &&
      thermostatRoot.querySelector("style").textContent.includes("--figment-thermostat-warm-color"),
    "missing container or fill styles"
  );
  check(
    "thermostat heat/cool renders card, header, status, and aux pill",
    thermostatCard?.dataset.mode === "heat-cool" &&
      thermostatCard?.dataset.status === "heating" &&
      thermostatRoot.querySelector(".title")?.textContent === "Living Room" &&
      thermostatRoot.querySelector(".pill.status")?.textContent === "Heating" &&
      thermostatRoot.querySelector(".pill.aux")?.textContent.includes("Aux heat"),
    thermostatRoot.innerHTML.slice(0, 400)
  );
  check(
    "thermostat hero shows formatted current temperature without a Current label",
    thermostatRoot.querySelector(".hero-temp")?.textContent === "66.4°F" &&
      thermostatRoot.querySelector(".hero-temp .unit")?.textContent === "°F" &&
      thermostatRoot.querySelector(".hero-temp")?.getAttribute("aria-label") ===
        "Current temperature 66.4 °F" &&
      !thermostatRoot.querySelector(".hero-label") &&
      !thermostatRoot.querySelector("style").textContent.includes(".hero-label") &&
      !thermostatRoot.querySelector(".hero-temp").textContent.includes("Current"),
    thermostatRoot.querySelector(".hero")?.innerHTML
  );
  const thermostatSetpoints = [...thermostatRoot.querySelectorAll(".setpoint")];
  check(
    "thermostat heat/cool shows selectable heat and cool targets beside the hero",
    thermostatSetpoints.length === 2 &&
      thermostatSetpoints[0].dataset.select === "low" &&
      thermostatSetpoints[1].dataset.select === "high" &&
      thermostatSetpoints[0].querySelector(".setpoint-label")?.textContent === "Heat" &&
      thermostatSetpoints[1].querySelector(".setpoint-label")?.textContent === "Cool" &&
      thermostatSetpoints[0].querySelector(".setpoint-value")?.textContent === "68°F" &&
      thermostatSetpoints[1].querySelector(".setpoint-value")?.textContent === "75°F" &&
      thermostatSetpoints[0].classList.contains("heat-target") &&
      thermostatSetpoints[0].classList.contains("heat-side") &&
      thermostatSetpoints[1].classList.contains("cool-target") &&
      thermostatSetpoints[1].classList.contains("cool-side") &&
      thermostatSetpoints[0].classList.contains("selected") &&
      thermostatSetpoints[1].classList.contains("selected") === false &&
      thermostatSetpoints[0].getAttribute("aria-pressed") === "true" &&
      thermostatSetpoints[1].getAttribute("aria-pressed") === "false" &&
      thermostatSetpoints[0].getAttribute("aria-label") === "Heat target 68 °F" &&
      thermostatSetpoints[1].getAttribute("aria-label") === "Cool target 75 °F" &&
      thermostatRoot.querySelector(".setpoint-row > .hero")?.querySelector(".hero-temp")
        ?.textContent === "66.4°F" &&
      thermostatRoot.querySelector(".slider-band")?.style.left === "40%" &&
      thermostatRoot.querySelector(".slider-band")?.style.width === "35%" &&
      thermostatRoot.querySelector(".current-dot")?.style.left === "32%" &&
      thermostatRoot.querySelector(".current-dot")?.getAttribute("title") ===
        "Current temperature 66.4°F",
    thermostatSetpoints.map((el) => el.outerHTML).join("")
  );
  const thermostatHandles = [...thermostatRoot.querySelectorAll(".slider-handle")];
  check(
    "thermostat range dots are passive visual markers",
    thermostatHandles.length === 2 &&
      thermostatHandles.every((el) => el.tagName === "SPAN" && el.getAttribute("aria-hidden") === "true") &&
      thermostatHandles.every((el) => !el.hasAttribute("role") && !el.hasAttribute("tabindex")) &&
      thermostatHandles[0].dataset.target === "low" &&
      thermostatHandles[1].dataset.target === "high" &&
      thermostatHandles[0].dataset.value === "68" &&
      thermostatHandles[1].dataset.value === "75" &&
      thermostatHandles[0].classList.contains("heat-target") &&
      thermostatHandles[1].classList.contains("cool-target") &&
      thermostatHandles[0].classList.contains("active-marker") &&
      !thermostatHandles[1].classList.contains("active-marker") &&
      !thermostatRoot.querySelector(".target-popup") &&
      !thermostatRoot.querySelector(".dot-stat"),
    thermostatHandles.map((el) => el.outerHTML).join("")
  );
  const thermostatStepButtons = [...thermostatRoot.querySelectorAll(".step-btn")];
  check(
    "thermostat bar has round minus and plus buttons for the selected target",
    thermostatStepButtons.length === 2 &&
      thermostatStepButtons[0].classList.contains("minus") &&
      thermostatStepButtons[1].classList.contains("plus") &&
      thermostatStepButtons[0].dataset.step === "-1" &&
      thermostatStepButtons[1].dataset.step === "1" &&
      thermostatStepButtons[0].getAttribute("aria-label") === "Decrease heat target" &&
      thermostatStepButtons[1].getAttribute("aria-label") === "Increase heat target" &&
      thermostatStepButtons.every((el) => el.querySelector("svg.icon") !== null) &&
      thermostatRoot.querySelector(".range-wrap")?.dataset.adjust === "heat" &&
      thermostatRoot.querySelector(".bar-control > .step-btn.minus + .bar-center + .step-btn.plus"),
    thermostatStepButtons.map((el) => el.outerHTML).join("")
  );
  const thermostatScale = [...thermostatRoot.querySelectorAll(".slider-scale span")].map(
    (el) => el.textContent
  );
  check(
    "thermostat range scale shows min and max",
    thermostatScale.join(",") === "60°,80°",
    JSON.stringify(thermostatScale)
  );
  const thermostatModeButtons = [...thermostatRoot.querySelectorAll(".mode")];
  check(
    "thermostat modes follow canonical order and mark active mode",
    thermostatModeButtons.map((el) => el.dataset.mode).join(",") ===
      "off,heat,cool,heat_cool" &&
      thermostatModeButtons.map((el) => el.querySelector("span")?.textContent).join(",") ===
        "Off,Heat,Cool,Heat/Cool" &&
      thermostatModeButtons
        .filter((el) => el.classList.contains("active"))
        .map((el) => el.dataset.mode)
        .join(",") === "heat_cool" &&
      thermostatModeButtons[3].getAttribute("aria-pressed") === "true" &&
      thermostatModeButtons[0].getAttribute("aria-pressed") === "false" &&
      thermostatModeButtons.every((el) => el.querySelector("svg.icon") !== null),
    thermostatModeButtons.map((el) => el.outerHTML).join("")
  );
  const thermostatFanButton = thermostatRoot.querySelector(".fan-btn");
  check(
    "thermostat shows optional fan control with current mode",
    thermostatFanButton?.getAttribute("aria-label") === "Fan mode: Auto" &&
      thermostatFanButton?.querySelector("span")?.textContent === "Auto" &&
      !thermostatFanButton?.classList.contains("fan-on"),
    thermostatFanButton?.outerHTML
  );

  thermostatRoot.querySelector('.mode[data-mode="cool"]').click();
  await tick();
  check(
    "thermostat mode button calls climate.set_hvac_mode",
    thermostatCalls.length === 1 &&
      thermostatCalls[0].domain === "climate" &&
      thermostatCalls[0].service === "set_hvac_mode" &&
      thermostatCalls[0].data.entity_id === "climate.living_room" &&
      thermostatCalls[0].data.hvac_mode === "cool",
    JSON.stringify(thermostatCalls)
  );
  thermostatRoot.querySelector('.mode[data-mode="heat_cool"]').click();
  await tick();
  check(
    "thermostat active mode button does not call a service",
    thermostatCalls.length === 1,
    JSON.stringify(thermostatCalls)
  );

  thermostatEl.hass = makeThermostatHass({
    state: "cool",
    attributes: {
      current_temperature: 76.4,
      temperature: 72,
      hvac_action: "cooling",
      fan_mode: "auto",
    },
    aux: "off",
    calls: thermostatCalls,
  });
  let currentThermostatRoot = thermostatEl.shadowRoot;
  check(
    "thermostat cool mode renders a single selected cool target on the right",
    currentThermostatRoot.querySelector("ha-card")?.dataset.mode === "cool" &&
      currentThermostatRoot.querySelector("ha-card")?.dataset.status === "cooling" &&
      currentThermostatRoot.querySelector(".hero-temp")?.textContent === "76.4°F" &&
      currentThermostatRoot.querySelector(".pill.status")?.textContent === "Cooling" &&
      !currentThermostatRoot.querySelector(".pill.aux") &&
      currentThermostatRoot.querySelectorAll(".slider-handle").length === 1 &&
      currentThermostatRoot.querySelector(".slider-handle")?.dataset.target === "single" &&
      currentThermostatRoot.querySelector(".slider-handle")?.classList.contains("cool-target") &&
      currentThermostatRoot.querySelector(".slider-handle")?.classList.contains("active-marker") &&
      currentThermostatRoot.querySelectorAll(".setpoint").length === 1 &&
      currentThermostatRoot.querySelector(".setpoint")?.dataset.select === "single" &&
      currentThermostatRoot.querySelector(".setpoint")?.classList.contains("cool-side") &&
      currentThermostatRoot.querySelector(".setpoint")?.classList.contains("cool-target") &&
      currentThermostatRoot.querySelector(".setpoint")?.classList.contains("selected") &&
      currentThermostatRoot.querySelector(".setpoint")?.getAttribute("aria-label") ===
        "Cool target 72 °F" &&
      currentThermostatRoot.querySelector(".setpoint-value")?.textContent === "72°F" &&
      currentThermostatRoot.querySelector(".setpoint-row > .setpoint-spacer") !== null &&
      !currentThermostatRoot.querySelector(".slider-band") &&
      currentThermostatRoot.querySelector('.mode.active')?.dataset.mode === "cool" &&
      currentThermostatRoot.querySelector(".range-wrap")?.dataset.adjust === "cool" &&
      currentThermostatRoot.querySelector(".step-btn.minus")?.getAttribute("aria-label") ===
        "Decrease cool target" &&
      currentThermostatRoot.querySelector(".step-btn.plus")?.getAttribute("aria-label") ===
        "Increase cool target",
    currentThermostatRoot.innerHTML.slice(0, 500)
  );

  const singleHandle = currentThermostatRoot.querySelector(".slider-handle");
  const singlePlus = currentThermostatRoot.querySelector(".step-btn.plus");
  singlePlus.click();
  await tick();
  check(
    "thermostat step button adjusts a single target and calls set_temperature",
    thermostatCalls.length === 2 &&
      thermostatCalls[1].domain === "climate" &&
      thermostatCalls[1].service === "set_temperature" &&
      thermostatCalls[1].data.entity_id === "climate.living_room" &&
      thermostatCalls[1].data.temperature === 73 &&
      thermostatCalls[1].data.target_temp_low === undefined &&
      thermostatCalls[1].data.target_temp_high === undefined &&
      singleHandle.dataset.value === "73" &&
      singleHandle.style.left === "65%" &&
      currentThermostatRoot.querySelector(".setpoint-value")?.textContent === "73°F" &&
      currentThermostatRoot.querySelector(".setpoint")?.getAttribute("aria-label") ===
        "Cool target 73 °F" &&
      currentThermostatRoot.querySelector(".range-wrap")?.getAttribute("aria-label") ===
        "Cool target 73 °F. Scale 60 to 80 °F",
    JSON.stringify(thermostatCalls[1])
  );
  singlePlus.dispatchEvent(
    new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })
  );
  await tick();
  check(
    "thermostat step button keyboard adjusts the selected target",
    thermostatCalls.length === 3 &&
      thermostatCalls[2].service === "set_temperature" &&
      thermostatCalls[2].data.temperature === 74 &&
      singleHandle.dataset.value === "74" &&
      currentThermostatRoot.querySelector(".setpoint-value")?.textContent === "74°F" &&
      currentThermostatRoot.querySelector(".setpoint")?.getAttribute("aria-label") ===
        "Cool target 74 °F",
    JSON.stringify(thermostatCalls[2])
  );

  const fanCalls = [];
  const fanEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({ calls: fanCalls })
  );
  await tick();
  fanEl.shadowRoot.querySelector(".fan-btn").click();
  await tick();
  check(
    "thermostat fan button cycles to next fan mode",
    fanCalls.length === 1 &&
      fanCalls[0].domain === "climate" &&
      fanCalls[0].service === "set_fan_mode" &&
      fanCalls[0].data.entity_id === "climate.living_room" &&
      fanCalls[0].data.fan_mode === "on",
    JSON.stringify(fanCalls)
  );
  fanEl.hass = makeThermostatHass({
    attributes: { fan_mode: "on", hvac_action: "idle", current_temperature: 71.6 },
    calls: fanCalls,
  });
  check(
    "thermostat fan-on state styles the fan button",
    fanEl.shadowRoot.querySelector(".fan-btn")?.classList.contains("fan-on") &&
      fanEl.shadowRoot.querySelector(".fan-btn")?.getAttribute("aria-label") ===
        "Fan mode: On" &&
      fanEl.shadowRoot.querySelector(".pill.status")?.textContent === "Idle",
    fanEl.shadowRoot.querySelector(".fan-btn")?.outerHTML
  );
  fanEl.shadowRoot.querySelector(".fan-btn").click();
  await tick();
  check(
    "thermostat fan button wraps back to first fan mode",
    fanCalls.length === 2 && fanCalls[1].data.fan_mode === "auto",
    JSON.stringify(fanCalls)
  );

  const noFanEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({ fanModes: [], aux: "off" })
  );
  await tick();
  check(
    "thermostat hides fan control when fan_modes is empty",
    !noFanEl.shadowRoot.querySelector(".fan-btn") &&
      !noFanEl.shadowRoot.querySelector(".pill.aux"),
    noFanEl.shadowRoot.innerHTML.slice(0, 300)
  );

  const heatEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({
      state: "heat",
      attributes: {
        current_temperature: 66.4,
        temperature: 70,
        hvac_action: "heating",
        fan_mode: "on",
      },
      aux: "off",
    })
  );
  await tick();
  check(
    "thermostat heat mode renders a single selected warm target and fan on",
    heatEl.shadowRoot.querySelector(".hero-temp")?.textContent === "66.4°F" &&
      heatEl.shadowRoot.querySelector(".slider-handle")?.dataset.target === "single" &&
      heatEl.shadowRoot.querySelector(".slider-handle")?.classList.contains("heat-target") &&
      heatEl.shadowRoot.querySelector(".slider-handle")?.classList.contains("active-marker") &&
      heatEl.shadowRoot.querySelector(".setpoint")?.dataset.select === "single" &&
      heatEl.shadowRoot.querySelector(".setpoint")?.classList.contains("heat-side") &&
      heatEl.shadowRoot.querySelector(".setpoint")?.classList.contains("heat-target") &&
      heatEl.shadowRoot.querySelector(".setpoint")?.classList.contains("selected") &&
      heatEl.shadowRoot.querySelector(".setpoint")?.getAttribute("aria-label") ===
        "Heat target 70 °F" &&
      heatEl.shadowRoot.querySelector(".setpoint-value")?.textContent === "70°F" &&
      heatEl.shadowRoot.querySelector(".fan-btn")?.classList.contains("fan-on") &&
      !heatEl.shadowRoot.querySelector(".pill.aux"),
    heatEl.shadowRoot.innerHTML.slice(0, 400)
  );

  const switchAuxHass = makeThermostatHass({ aux: null });
  switchAuxHass.states["switch.aux_strip"] = { state: "on", attributes: {} };
  const switchAuxEl = makeThermostatCard(
    { entity: "climate.living_room", aux_heat_entity: "switch.aux_strip" },
    switchAuxHass
  );
  await tick();
  check(
    "thermostat aux pill supports switch entities",
    switchAuxEl.shadowRoot.querySelector(".pill.aux")?.textContent.includes("Aux heat"),
    switchAuxEl.shadowRoot.querySelector(".pills")?.outerHTML
  );

  const modeOrderEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({
      attributes: {
        hvac_modes: ["auto", "cool", "off", "heat", "eco"],
      },
    })
  );
  await tick();
  check(
    "thermostat sorts known modes and humanizes unknown modes",
    [...modeOrderEl.shadowRoot.querySelectorAll(".mode")]
      .map((el) => el.dataset.mode)
      .join(",") === "off,heat,cool,auto,eco" &&
      modeOrderEl.shadowRoot.querySelector('.mode[data-mode="eco"] span')?.textContent ===
        "Eco" &&
      modeOrderEl.shadowRoot
        .querySelector('.mode[data-mode="eco"]')
        ?.classList.contains("mode-auto"),
    [...modeOrderEl.shadowRoot.querySelectorAll(".mode")].map((el) => el.outerHTML).join("")
  );

  const rangeCalls = [];
  const rangeEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({ calls: rangeCalls })
  );
  await tick();
  const rangeRoot = rangeEl.shadowRoot;
  const heatTargetButton = rangeRoot.querySelector('.setpoint[data-select="low"]');
  const coolTargetButton = rangeRoot.querySelector('.setpoint[data-select="high"]');
  coolTargetButton.click();
  await tick();
  check(
    "thermostat selecting the cool target updates the active marker and step accent",
    rangeCalls.length === 0 &&
      coolTargetButton.classList.contains("selected") &&
      coolTargetButton.getAttribute("aria-pressed") === "true" &&
      !heatTargetButton.classList.contains("selected") &&
      heatTargetButton.getAttribute("aria-pressed") === "false" &&
      rangeRoot.querySelector('.slider-handle[data-target="high"]')?.classList.contains(
        "active-marker"
      ) &&
      !rangeRoot.querySelector('.slider-handle[data-target="low"]')?.classList.contains(
        "active-marker"
      ) &&
      rangeRoot.querySelector(".range-wrap")?.dataset.adjust === "cool" &&
      rangeRoot.querySelector(".step-btn.minus")?.getAttribute("aria-label") ===
        "Decrease cool target" &&
      rangeRoot.querySelector(".step-btn.plus")?.getAttribute("aria-label") ===
        "Increase cool target",
    rangeRoot.innerHTML.slice(0, 500)
  );
  const rangePlus = rangeRoot.querySelector(".step-btn.plus");
  rangePlus.click();
  await tick();
  check(
    "thermostat plus button adjusts the selected cool target and sends range targets",
    rangeCalls.length === 1 &&
      rangeCalls[0].domain === "climate" &&
      rangeCalls[0].service === "set_temperature" &&
      rangeCalls[0].data.entity_id === "climate.living_room" &&
      rangeCalls[0].data.target_temp_low === 68 &&
      rangeCalls[0].data.target_temp_high === 76 &&
      rangeCalls[0].data.temperature === undefined &&
      coolTargetButton.querySelector(".setpoint-value")?.textContent === "76°F" &&
      coolTargetButton.getAttribute("aria-label") === "Cool target 76 °F" &&
      rangeRoot.querySelector('.slider-handle[data-target="high"]')?.dataset.value === "76" &&
      rangeRoot.querySelector('.slider-handle[data-target="high"]')?.style.left === "80%" &&
      rangeRoot.querySelector(".slider-band")?.style.left === "40%" &&
      rangeRoot.querySelector(".slider-band")?.style.width === "40%" &&
      rangeRoot.querySelector(".range-wrap")?.getAttribute("aria-label") ===
        "Heat target 68 °F, Cool target 76 °F. Scale 60 to 80 °F",
    JSON.stringify(rangeCalls[0])
  );
  const rangeMinus = rangeRoot.querySelector(".step-btn.minus");
  rangeMinus.click();
  await tick();
  check(
    "thermostat minus button adjusts the selected cool target",
    rangeCalls.length === 2 &&
      rangeCalls[1].data.target_temp_low === 68 &&
      rangeCalls[1].data.target_temp_high === 75 &&
      rangeRoot.querySelector('.slider-handle[data-target="high"]')?.dataset.value === "75",
    JSON.stringify(rangeCalls[1])
  );
  rangeEl.hass = makeThermostatHass({
    attributes: { target_temp_low: 68, target_temp_high: 76 },
    calls: rangeCalls,
  });
  check(
    "thermostat keeps the selected target across hass updates",
    rangeEl.shadowRoot.querySelector('.setpoint[data-select="high"]')?.classList.contains(
      "selected"
    ) &&
      !rangeEl.shadowRoot
        .querySelector('.setpoint[data-select="low"]')
        ?.classList.contains("selected") &&
      rangeEl.shadowRoot.querySelector(".range-wrap")?.dataset.adjust === "cool" &&
      rangeEl.shadowRoot
        .querySelector('.slider-handle[data-target="high"]')
        ?.classList.contains("active-marker"),
    rangeEl.shadowRoot.innerHTML.slice(0, 400)
  );

  const clampCalls = [];
  const clampEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({ calls: clampCalls })
  );
  await tick();
  const clampRoot = clampEl.shadowRoot;
  const clampPlus = clampRoot.querySelector(".step-btn.plus");
  clampPlus.dispatchEvent(
    new window.KeyboardEvent("keydown", { key: "End", bubbles: true })
  );
  await tick();
  check(
    "thermostat keyboard step clamps the lower target to the upper target",
    clampCalls.length === 1 &&
      clampCalls[0].service === "set_temperature" &&
      clampCalls[0].data.target_temp_low === 75 &&
      clampCalls[0].data.target_temp_high === 75 &&
      clampRoot.querySelector('.slider-handle[data-target="low"]')?.dataset.value === "75" &&
      clampRoot.querySelector('.setpoint[data-select="low"] .setpoint-value')?.textContent ===
        "75°F",
    JSON.stringify(clampCalls[0])
  );
  clampPlus.click();
  await tick();
  check(
    "thermostat step button does not move the lower target past the upper target",
    clampCalls.length === 1 &&
      clampRoot.querySelector('.slider-handle[data-target="low"]')?.dataset.value === "75",
    JSON.stringify(clampCalls)
  );
  clampRoot.querySelector(".step-btn.minus").click();
  await tick();
  check(
    "thermostat minus button adjusts the selected heat target below the upper target",
    clampCalls.length === 2 &&
      clampCalls[1].data.target_temp_low === 74 &&
      clampCalls[1].data.target_temp_high === 75 &&
      clampRoot.querySelector('.setpoint[data-select="low"] .setpoint-value')?.textContent ===
        "74°F",
    JSON.stringify(clampCalls[1])
  );

  const autoRangeCalls = [];
  const autoRangeEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({
      state: "auto",
      attributes: {
        hvac_modes: ["off", "heat", "cool", "auto"],
        hvac_action: "heating",
      },
      calls: autoRangeCalls,
    })
  );
  await tick();
  const autoRangeRoot = autoRangeEl.shadowRoot;
  check(
    "thermostat auto mode shows both heat and cool targets when range setpoints are present",
    autoRangeRoot.querySelector('.mode.active')?.dataset.mode === "auto" &&
      autoRangeRoot.querySelectorAll(".setpoint").length === 2 &&
      autoRangeRoot.querySelector('.setpoint[data-select="low"] .setpoint-value')
        ?.textContent === "68°F" &&
      autoRangeRoot.querySelector('.setpoint[data-select="high"] .setpoint-value')
        ?.textContent === "75°F" &&
      autoRangeRoot.querySelector(".range-wrap")?.dataset.adjust === "heat" &&
      autoRangeRoot.querySelectorAll(".slider-handle").length === 2,
    autoRangeRoot.innerHTML.slice(0, 500)
  );
  autoRangeRoot.querySelector('.setpoint[data-select="high"]').click();
  autoRangeRoot.querySelector(".step-btn.plus").click();
  await tick();
  check(
    "thermostat auto range step buttons send both range targets",
    autoRangeCalls.length === 1 &&
      autoRangeCalls[0].service === "set_temperature" &&
      autoRangeCalls[0].data.target_temp_low === 68 &&
      autoRangeCalls[0].data.target_temp_high === 76 &&
      autoRangeCalls[0].data.temperature === undefined,
    JSON.stringify(autoRangeCalls[0])
  );

  const autoSingleEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({
      state: "auto",
      attributes: {
        hvac_modes: ["off", "heat", "cool", "auto"],
        target_temp_low: undefined,
        target_temp_high: undefined,
        temperature: 71,
        hvac_action: "idle",
      },
      aux: "off",
    })
  );
  await tick();
  check(
    "thermostat auto mode falls back to a single target without range setpoints",
    autoSingleEl.shadowRoot.querySelectorAll(".setpoint").length === 1 &&
      autoSingleEl.shadowRoot.querySelector(".setpoint")?.dataset.select === "single" &&
      autoSingleEl.shadowRoot.querySelector(".setpoint-value")?.textContent === "71°F" &&
      autoSingleEl.shadowRoot.querySelector('.slider-handle[data-target="single"]') !== null,
    autoSingleEl.shadowRoot.innerHTML.slice(0, 500)
  );

  const offEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({
      state: "off",
      attributes: { current_temperature: 71.6, hvac_action: "off" },
      aux: "off",
    })
  );
  await tick();
  check(
    "thermostat off mode keeps current temperature and shows System off",
    offEl.shadowRoot.querySelector("ha-card")?.dataset.mode === "off" &&
      offEl.shadowRoot.querySelector("ha-card")?.dataset.status === "off" &&
      offEl.shadowRoot.querySelector(".hero-temp")?.textContent === "71.6°F" &&
      offEl.shadowRoot.querySelector(".off-note")?.textContent.trim() === "System off" &&
      !offEl.shadowRoot.querySelector(".range-wrap") &&
      !offEl.shadowRoot.querySelector(".slider-handle") &&
      offEl.shadowRoot.querySelector('.mode.active')?.dataset.mode === "off",
    offEl.shadowRoot.innerHTML.slice(0, 400)
  );

  const missingEl = makeThermostatCard(
    { entity: "climate.missing" },
    makeThermostatHass()
  );
  await tick();
  check(
    "thermostat missing entity renders unavailable state",
    missingEl.shadowRoot.querySelector(".hero-temp")?.classList.contains("unavailable") &&
      missingEl.shadowRoot.querySelector(".hero-temp")?.textContent === "—" &&
      missingEl.shadowRoot.querySelector(".hero-temp")?.getAttribute("aria-label") ===
        "Current temperature unavailable" &&
      missingEl.shadowRoot.querySelector(".pill.status")?.textContent === "Unavailable" &&
      missingEl.shadowRoot.querySelector(".off-note")?.textContent.trim() === "Unavailable" &&
      !missingEl.shadowRoot.querySelector(".slider-handle") &&
      !missingEl.shadowRoot.querySelector(".controls"),
    missingEl.shadowRoot.innerHTML.slice(0, 400)
  );

  const thermostatUnavailableEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({ state: "unavailable", calls: [] })
  );
  await tick();
  const unavailableButtons = [
    ...thermostatUnavailableEl.shadowRoot.querySelectorAll(".mode"),
  ];
  check(
    "thermostat unavailable state disables mode buttons",
    thermostatUnavailableEl.shadowRoot.querySelector(".pill.status")?.textContent ===
      "Unavailable" &&
      unavailableButtons.length === 4 &&
      unavailableButtons.every((button) => button.disabled === true) &&
      thermostatUnavailableEl.shadowRoot.querySelector(".fan-btn")?.disabled === true &&
      thermostatUnavailableEl.shadowRoot.querySelector(".hero-temp")?.textContent === "—",
    thermostatUnavailableEl.shadowRoot.innerHTML.slice(0, 400)
  );
  thermostatUnavailableEl.shadowRoot.querySelector(".mode")?.click();
  check(
    "thermostat unavailable mode click does not call a service",
    thermostatUnavailableEl.hass.calls.length === 0,
    JSON.stringify(thermostatUnavailableEl.hass.calls)
  );

  const celsiusCalls = [];
  const celsiusEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({
      state: "heat",
      attributes: {
        temperature_unit: "°C",
        min_temp: 10,
        max_temp: 30,
        target_temp_step: 0.5,
        current_temperature: 21.5,
        temperature: 22,
        hvac_modes: ["off", "heat"],
        hvac_action: "heating",
      },
      fanModes: [],
      aux: "off",
      calls: celsiusCalls,
    })
  );
  await tick();
  const celsiusRoot = celsiusEl.shadowRoot;
  const celsiusHandle = celsiusRoot.querySelector(".slider-handle");
  check(
    "thermostat Celsius values and scale are formatted",
    celsiusRoot.querySelector(".hero-temp")?.textContent === "21.5°C" &&
      celsiusRoot.querySelector(".setpoint-value")?.textContent === "22°C" &&
      celsiusRoot.querySelector(".setpoint")?.getAttribute("aria-label") ===
        "Heat target 22 °C" &&
      celsiusHandle?.dataset.value === "22" &&
      [...celsiusRoot.querySelectorAll(".slider-scale span")]
        .map((el) => el.textContent)
        .join(",") === "10°,30°",
    celsiusRoot.innerHTML.slice(0, 400)
  );
  celsiusRoot.querySelector(".step-btn.plus").click();
  await tick();
  check(
    "thermostat target step uses target_temp_step and sends decimal value",
    celsiusCalls.length === 1 &&
      celsiusCalls[0].service === "set_temperature" &&
      celsiusCalls[0].data.temperature === 22.5 &&
      celsiusHandle.dataset.value === "22.5" &&
      celsiusRoot.querySelector(".setpoint-value")?.textContent === "22.5°C" &&
      celsiusRoot.querySelector(".range-wrap")?.getAttribute("aria-label") ===
        "Heat target 22.5 °C. Scale 10 to 30 °C",
    JSON.stringify(celsiusCalls)
  );

  const celsiusDefaultCalls = [];
  const celsiusDefaultEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({
      state: "heat",
      attributes: {
        temperature_unit: "°C",
        target_temp_step: undefined,
        min_temp: 10,
        max_temp: 30,
        current_temperature: 21.5,
        temperature: 22,
        hvac_modes: ["off", "heat"],
        hvac_action: "heating",
      },
      fanModes: [],
      aux: "off",
      calls: celsiusDefaultCalls,
    })
  );
  await tick();
  const celsiusDefaultRoot = celsiusDefaultEl.shadowRoot;
  const celsiusDefaultHandle = celsiusDefaultRoot.querySelector(".slider-handle");
  celsiusDefaultRoot.querySelector(".step-btn.plus").click();
  await tick();
  check(
    "thermostat defaults to 0.5°C steps when target_temp_step is absent",
    celsiusDefaultCalls.length === 1 &&
      celsiusDefaultCalls[0].service === "set_temperature" &&
      celsiusDefaultCalls[0].data.temperature === 22.5 &&
      celsiusDefaultHandle.dataset.value === "22.5" &&
      celsiusDefaultRoot.querySelector(".setpoint-value")?.textContent === "22.5°C",
    JSON.stringify(celsiusDefaultCalls)
  );
  celsiusDefaultRoot.querySelector(".step-btn.plus").click();
  await tick();
  check(
    "thermostat repeated Celsius steps add half a degree each time",
    celsiusDefaultCalls.length === 2 &&
      celsiusDefaultCalls[1].data.temperature === 23 &&
      celsiusDefaultCalls[1].data.target_temp_low === undefined &&
      celsiusDefaultHandle.dataset.value === "23" &&
      celsiusDefaultRoot.querySelector(".setpoint-value")?.textContent === "23°C",
    JSON.stringify(celsiusDefaultCalls)
  );

  const fahrenheitDefaultCalls = [];
  const fahrenheitDefaultEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({
      state: "heat",
      attributes: {
        temperature_unit: "°F",
        target_temp_step: undefined,
        current_temperature: 66.4,
        temperature: 68,
        hvac_modes: ["off", "heat"],
        hvac_action: "heating",
      },
      fanModes: [],
      aux: "off",
      calls: fahrenheitDefaultCalls,
    })
  );
  await tick();
  const fahrenheitDefaultHandle =
    fahrenheitDefaultEl.shadowRoot.querySelector(".slider-handle");
  fahrenheitDefaultEl.shadowRoot.querySelector(".step-btn.plus").dispatchEvent(
    new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })
  );
  await tick();
  check(
    "thermostat defaults to 1°F steps when target_temp_step is absent",
    fahrenheitDefaultCalls.length === 1 &&
      fahrenheitDefaultCalls[0].data.temperature === 69 &&
      fahrenheitDefaultHandle.dataset.value === "69",
    JSON.stringify(fahrenheitDefaultCalls)
  );

  const fallbackUnitHass = makeThermostatHass({
    attributes: { temperature_unit: undefined, current_temperature: 20.4, temperature: 21 },
    config: { unit_system: { temperature: "°C" } },
  });
  const fallbackUnitEl = makeThermostatCard(
    { entity: "climate.living_room" },
    fallbackUnitHass
  );
  await tick();
  check(
    "thermostat falls back to Home Assistant temperature unit",
    fallbackUnitEl.shadowRoot.querySelector(".hero-temp")?.textContent === "20.4°C" &&
      fallbackUnitEl.shadowRoot.querySelector(".hero-temp .unit")?.textContent === "°C",
    fallbackUnitEl.shadowRoot.querySelector(".hero-temp")?.outerHTML
  );

  const thermostatEscapeEl = makeThermostatCard(
    { entity: "climate.living_room", name: "<img src=x onerror=alert(1)>" },
    makeThermostatHass()
  );
  await tick();
  check(
    "thermostat escapes configured name",
    thermostatEscapeEl.shadowRoot.querySelector(".title")?.textContent ===
      "<img src=x onerror=alert(1)>" &&
      !thermostatEscapeEl.shadowRoot.querySelector(".title img") &&
      !thermostatEscapeEl.shadowRoot.querySelector("img"),
    thermostatEscapeEl.shadowRoot.querySelector(".title")?.outerHTML
  );

  const fallbackNameEl = makeThermostatCard(
    { entity: "climate.missing", name: "" },
    makeThermostatHass()
  );
  await tick();
  check(
    "thermostat falls back to entity ID when name is empty",
    fallbackNameEl.shadowRoot.querySelector(".title")?.textContent === "climate.missing",
    fallbackNameEl.shadowRoot.querySelector(".title")?.outerHTML
  );

  const modeChangeCalls = [];
  const modeChangeEl = makeThermostatCard(
    { entity: "climate.living_room" },
    makeThermostatHass({ calls: modeChangeCalls })
  );
  await tick();
  modeChangeEl.shadowRoot.querySelector('.setpoint[data-select="high"]').click();
  modeChangeEl.hass = makeThermostatHass({
    state: "heat",
    attributes: {
      current_temperature: 66.4,
      temperature: 70,
      hvac_action: "heating",
    },
    aux: "off",
    calls: modeChangeCalls,
  });
  check(
    "thermostat falls back to the single selected target after a mode change",
    modeChangeEl.shadowRoot.querySelector(".setpoint")?.dataset.select === "single" &&
      modeChangeEl.shadowRoot.querySelector(".setpoint")?.classList.contains("selected") &&
      modeChangeEl.shadowRoot.querySelector(".setpoint")?.classList.contains("heat-side") &&
      modeChangeEl.shadowRoot.querySelector(".range-wrap")?.dataset.adjust === "heat" &&
      modeChangeEl.shadowRoot
        .querySelector('.slider-handle[data-target="single"]')
        ?.classList.contains("active-marker") &&
      modeChangeEl.shadowRoot.querySelector(".step-btn.plus")?.getAttribute("aria-label") ===
        "Increase heat target" &&
      modeChangeCalls.length === 0,
    modeChangeEl.shadowRoot.innerHTML.slice(0, 400)
  );

  check(
    "thermostat font style is injected only once",
    document.querySelectorAll("#figment-thermostat-card-fonts").length === 1
  );

  // ---- Task list card ----
  const TaskListCard = window.customElements.get("task-list-card");
  check("task list element registered", !!TaskListCard);
  check(
    "task list customCards entry",
    (window.customCards || []).some(
      (card) =>
        card.type === "task-list-card" &&
        card.name === "Task List" &&
        card.preview === true
    )
  );
  const taskStub = TaskListCard.getStubConfig();
  check(
    "task list stub config",
    taskStub.entity === "todo.tasks" && taskStub.name === "Tasks",
    JSON.stringify(taskStub)
  );
  const taskForm = TaskListCard.getConfigForm();
  const taskFormFields = taskForm.schema.map((field) => field.name);
  const taskEntityField = taskForm.schema.find((field) => field.name === "entity");
  const taskNameField = taskForm.schema.find((field) => field.name === "name");
  check(
    "task list config form fields",
    ["entity", "name"].every((name) => taskFormFields.includes(name)) &&
      taskEntityField.required === true &&
      taskEntityField.selector?.entity?.domain === "todo" &&
      taskNameField.selector?.text !== undefined &&
      taskForm.schema.every((field) => field.selector !== undefined),
    JSON.stringify(taskForm.schema)
  );
  check(
    "task list config requires a todo entity",
    throws(() => document.createElement("task-list-card").setConfig({})) &&
      throws(() => document.createElement("task-list-card").setConfig(null)) &&
      throws(() =>
        document.createElement("task-list-card").setConfig({ entity: "sensor.tasks" })
      )
  );

  const taskDateOffset = (days) => {
    const now = new Date();
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  };
  const taskItems = [
    { uid: "uid-1", summary: "Pay water bill", status: "needs_action", due: taskDateOffset(-3) },
    { uid: "uid-2", summary: "Book dentist appointment", status: "needs_action", due: taskDateOffset(0) },
    { uid: "uid-3", summary: "Buy birthday gift for Maya", status: "needs_action", due: taskDateOffset(1) },
    { uid: "uid-4", summary: "Renew car registration", status: "needs_action", due: taskDateOffset(3), is_recurring: true },
    { uid: "uid-5", summary: "Clean out garage", status: "needs_action" },
    { uid: "uid-6", summary: "Schedule furnace service", status: "needs_action", due: taskDateOffset(7) },
    { uid: "uid-7", summary: "Pick up dry cleaning", status: "needs_action", due: taskDateOffset(9) },
    { uid: "uid-8", summary: "Return library books", status: "needs_action", due: taskDateOffset(10) },
    { uid: "uid-done", summary: "Already finished", status: "completed", due: taskDateOffset(-1) },
  ];
  const taskCalls = [];
  const taskSubs = [];
  const makeTaskListHass = ({ items = taskItems, state = "8", attributes = {} } = {}) => ({
    locale: { language: "en" },
    states: {
      "todo.tasks": {
        state,
        attributes: {
          friendly_name: "Tasks",
          supported_features: 4,
          all_todos: [{ todo_id: "uid-1", subject: "Pay water bill", is_recurring: true }],
          ...attributes,
        },
      },
    },
    connection: {
      subscribeMessage: (callback, msg) => {
        const sub = { callback, msg, items, unsubbed: false };
        taskSubs.push(sub);
        return Promise.resolve(() => {
          sub.unsubbed = true;
        });
      },
    },
    callService: async (domain, service, data, target) => {
      taskCalls.push({ domain, service, data, target });
    },
  });
  function makeTaskListCard(config, hass) {
    const el = document.createElement("task-list-card");
    el.setConfig(config);
    document.body.appendChild(el);
    if (hass) {
      el.hass = hass;
    }
    return el;
  }

  const taskEl = makeTaskListCard({ entity: "todo.tasks" }, makeTaskListHass());
  await tick();
  await tick();
  check(
    "task list subscribes to todo items",
    taskSubs.some(
      (sub) => sub.msg.type === "todo/item/subscribe" && sub.msg.entity_id === "todo.tasks"
    ),
    JSON.stringify(taskSubs.map((sub) => sub.msg))
  );
  const taskSub = taskSubs[taskSubs.length - 1];
  taskSub.callback({ items: taskItems });
  await tick();
  let taskRoot = taskEl.shadowRoot;
  check(
    "task list grid options support two-row layouts",
    JSON.stringify(taskEl.getGridOptions()) ===
      JSON.stringify({ columns: 12, rows: 4, min_rows: 2 }) &&
      taskEl.getCardSize() === 4,
    JSON.stringify(taskEl.getGridOptions())
  );
  check(
    "task list renders title divider and open count without a panel",
    taskRoot.querySelector(".name").textContent === "Tasks" &&
      !!taskRoot.querySelector(".divider") &&
      taskRoot.querySelector(".pill").textContent.includes("8 open") &&
      !taskRoot.querySelector(".panel") &&
      !taskRoot.querySelector(".badge"),
    taskRoot.innerHTML.slice(0, 400)
  );
  check(
    "task list filters completed items and shows first tasks",
    taskRoot.querySelectorAll(".task").length === 3 &&
      !taskRoot.textContent.includes("Already finished") &&
      taskRoot.querySelectorAll(".task")[0].querySelector(".summary").textContent ===
        "Pay water bill",
    taskRoot.innerHTML.slice(0, 600)
  );
  const firstDue = taskRoot.querySelectorAll(".task")[0].querySelector(".due");
  const secondDue = taskRoot.querySelectorAll(".task")[1].querySelector(".due");
  const thirdDue = taskRoot.querySelectorAll(".task")[2].querySelector(".due");
  check(
    "task list formats overdue today and tomorrow due dates",
    firstDue.classList.contains("overdue") &&
      firstDue.textContent.includes("Overdue") &&
      secondDue.classList.contains("today") &&
      secondDue.textContent.includes("Today") &&
      thirdDue.classList.contains("upcoming") &&
      thirdDue.textContent.includes("Tomorrow"),
    `${firstDue.textContent} | ${secondDue.textContent} | ${thirdDue.textContent}`
  );
  check(
    "task list shows recurring badges from item and attributes",
    taskRoot.querySelectorAll(".repeat").length === 1 &&
      taskRoot.querySelector(".repeat").getAttribute("aria-label") === "Recurring task",
    taskRoot.innerHTML.slice(0, 600)
  );
  check(
    "task list complete button is labelled with the task",
    taskRoot.querySelector("[data-complete-uid='uid-1']").getAttribute("aria-label") ===
      "Complete Pay water bill"
  );

  taskRoot.querySelector("[data-complete-uid='uid-1']").click();
  await tick();
  check(
    "task list completes a task through todo.update_item",
    taskCalls.length === 1 &&
      taskCalls[0].domain === "todo" &&
      taskCalls[0].service === "update_item" &&
      taskCalls[0].data.item === "uid-1" &&
      taskCalls[0].data.status === "completed" &&
      taskCalls[0].target.entity_id === "todo.tasks",
    JSON.stringify(taskCalls)
  );
  taskRoot = taskEl.shadowRoot;
  const undoBar = taskRoot.querySelector(".undo-bar");
  check(
    "task list replaces a completed row with an undo bar in place",
    !!undoBar &&
      taskRoot.querySelectorAll(".row")[0].contains(undoBar) &&
      undoBar.getAttribute("aria-label") === "Undo completing Pay water bill" &&
      undoBar.textContent.includes("Pay water bill") &&
      undoBar.textContent.includes("Undo") &&
      taskRoot.querySelector(".pill").textContent.includes("7 open"),
    taskRoot.innerHTML.slice(0, 700)
  );
  taskSub.callback({
    items: taskItems.map((item) =>
      item.uid === "uid-1" ? { ...item, status: "completed" } : item
    ),
  });
  await tick();
  check(
    "task list keeps the undo bar after the server confirms completion",
    !!taskEl.shadowRoot.querySelector(".undo-bar")
  );
  taskEl.shadowRoot.querySelector(".undo-bar").click();
  await tick();
  check(
    "task list undo restores the task through todo.update_item",
    taskCalls.length === 2 &&
      taskCalls[1].data.item === "uid-1" &&
      taskCalls[1].data.status === "needs_action" &&
      !taskEl.shadowRoot.querySelector(".undo-bar") &&
      taskEl.shadowRoot.querySelector("[data-complete-uid='uid-1']") !== null &&
      taskEl.shadowRoot.querySelector(".pill").textContent.includes("8 open"),
    JSON.stringify(taskCalls)
  );

  taskEl.shadowRoot.querySelector("[data-complete-uid='uid-1']").click();
  await tick();
  check("task list second completion shows undo again", !!taskEl.shadowRoot.querySelector(".undo-bar"));
  taskEl._expirePendingUndo("uid-1");
  await tick();
  check(
    "task list expired undo removes the bar and closes the list up",
    !taskEl.shadowRoot.querySelector(".undo-bar") &&
      taskEl.shadowRoot.querySelector("[data-complete-uid='uid-1']") === null &&
      taskEl.shadowRoot.querySelectorAll(".task")[0].querySelector(".summary").textContent ===
        "Book dentist appointment" &&
      taskEl.shadowRoot.querySelector(".pill").textContent.includes("7 open"),
    taskEl.shadowRoot.innerHTML.slice(0, 600)
  );

  taskEl.shadowRoot.querySelector("[data-complete-uid='uid-2']").click();
  await tick();
  const taskDisconnectedSub = taskSubs[taskSubs.length - 1];
  taskEl.remove();
  await tick();
  check(
    "task list cleans up timers and subscription on disconnect",
    taskEl._pendingUndos.length === 0 && taskDisconnectedSub.unsubbed === true
  );

  const originalTaskResizeObserver = window.ResizeObserver;
  let taskResizeCallback = null;
  let taskResizeDisconnected = false;
  window.ResizeObserver = class {
    constructor(callback) {
      taskResizeCallback = callback;
    }
    observe() {}
    disconnect() {
      taskResizeDisconnected = true;
    }
  };
  const responsiveTaskCalls = [];
  const responsiveTaskSubs = [];
  const responsiveTaskEl = makeTaskListCard(
    { entity: "todo.tasks" },
    {
      locale: { language: "en" },
      states: {
        "todo.tasks": {
          state: "8",
          attributes: { friendly_name: "Tasks", supported_features: 4 },
        },
      },
      connection: {
        subscribeMessage: (callback, msg) => {
          responsiveTaskSubs.push({ callback, msg });
          return Promise.resolve(() => {});
        },
      },
      callService: async (domain, service, data, target) => {
        responsiveTaskCalls.push({ domain, service, data, target });
      },
    }
  );
  await tick();
  responsiveTaskSubs[responsiveTaskSubs.length - 1].callback({ items: taskItems });
  await tick();
  check(
    "task list observes its rendered height",
    typeof taskResizeCallback === "function"
  );
  taskResizeCallback([{ contentRect: { height: 376 } }]);
  await tick();
  check(
    "task list shows six tasks at full height",
    responsiveTaskEl.dataset.height === "tall" &&
      responsiveTaskEl.shadowRoot.querySelectorAll(".task").length === 6 &&
      responsiveTaskEl.shadowRoot.querySelector(".more").textContent.includes("+2 more"),
    responsiveTaskEl.shadowRoot.innerHTML.slice(0, 700)
  );
  taskResizeCallback([{ contentRect: { height: 248 } }]);
  await tick();
  check(
    "task list shows three tasks at medium height",
    responsiveTaskEl.shadowRoot.querySelectorAll(".task").length === 3 &&
      responsiveTaskEl.shadowRoot.querySelector(".more").textContent.includes("+5 more")
  );
  taskResizeCallback([{ contentRect: { height: 120 } }]);
  await tick();
  check(
    "task list shows one task at short height",
    responsiveTaskEl.dataset.height === "medium" &&
      responsiveTaskEl.shadowRoot.querySelectorAll(".task").length === 1 &&
      responsiveTaskEl.shadowRoot.querySelector(".more").textContent.includes("+7 more")
  );
  responsiveTaskEl.remove();
  check("task list disconnects its height observer", taskResizeDisconnected === true);
  window.ResizeObserver = originalTaskResizeObserver;

  const wsCalls = [];
  const wsEl = makeTaskListCard(
    { entity: "todo.tasks", name: "Groceries" },
    {
      locale: { language: "en" },
      states: {
        "todo.tasks": {
          state: "1",
          attributes: { friendly_name: "Tasks", supported_features: 4 },
        },
      },
      callWS: async (message) => {
        wsCalls.push(message);
        return { items: taskItems.slice(0, 2) };
      },
      callService: async () => {},
    }
  );
  await tick();
  await tick();
  check(
    "task list falls back to todo/item/list and uses the configured name",
    wsCalls.length === 1 &&
      wsCalls[0].type === "todo/item/list" &&
      wsCalls[0].entity_id === "todo.tasks" &&
      wsEl.shadowRoot.querySelector(".name").textContent === "Groceries" &&
      wsEl.shadowRoot.querySelectorAll(".task").length === 2,
    JSON.stringify(wsCalls)
  );
  wsEl.remove();

  const doneSubs = [];
  const doneEl = makeTaskListCard(
    { entity: "todo.tasks" },
    {
      locale: { language: "en" },
      states: {
        "todo.tasks": {
          state: "0",
          attributes: { friendly_name: "Tasks", supported_features: 4 },
        },
      },
      connection: {
        subscribeMessage: (callback, msg) => {
          doneSubs.push({ callback, msg });
          return Promise.resolve(() => {});
        },
      },
      callService: async () => {},
    }
  );
  await tick();
  doneSubs[doneSubs.length - 1].callback({
    items: [{ uid: "uid-done", summary: "Already finished", status: "completed" }],
  });
  await tick();
  check(
    "task list shows the all-done state",
    doneEl.shadowRoot.querySelector("ha-card").dataset.tone === "success" &&
      doneEl.shadowRoot.querySelector(".pill").textContent.includes("All done") &&
      doneEl.shadowRoot.querySelector(".empty-title").textContent === "All caught up" &&
      doneEl.shadowRoot.querySelectorAll(".task").length === 0
  );
  doneEl.remove();

  const taskUnavailableEl = makeTaskListCard(
    { entity: "todo.tasks" },
    {
      states: {},
      connection: {
        subscribeMessage: () => Promise.resolve(() => {}),
      },
      callService: async () => {},
    }
  );
  await tick();
  check(
    "task list shows the unavailable state for a missing entity",
    taskUnavailableEl.shadowRoot.querySelector("ha-card").dataset.tone === "neutral" &&
      taskUnavailableEl.shadowRoot.querySelector(".pill").textContent.includes("Unavailable") &&
      taskUnavailableEl.shadowRoot.querySelector(".empty-title").textContent ===
        "Task list unavailable" &&
      taskUnavailableEl.shadowRoot.querySelectorAll(".task").length === 0
  );
  taskUnavailableEl.remove();

  const taskPreviewEl = makeTaskListCard({ entity: "todo.tasks", name: "Tasks" }, null);
  taskPreviewEl.preview = true;
  await tick();
  check(
    "task list preview shows demo tasks with disabled controls",
    taskPreviewEl.shadowRoot.querySelector(".pill").textContent.includes("8 open") &&
      taskPreviewEl.shadowRoot.querySelector(".summary").textContent === "Pay water bill" &&
      taskPreviewEl.shadowRoot.querySelector("[data-complete-uid='demo-1']").disabled === true
  );
  taskPreviewEl.remove();

  const evilSubs = [];
  const taskEvilEl = makeTaskListCard(
    { entity: "todo.tasks" },
    {
      states: {
        "todo.tasks": {
          state: "1",
          attributes: { friendly_name: "Tasks", supported_features: 4 },
        },
      },
      connection: {
        subscribeMessage: (callback, msg) => {
          evilSubs.push({ callback, msg });
          return Promise.resolve(() => {});
        },
      },
      callService: async () => {},
    }
  );
  await tick();
  evilSubs[evilSubs.length - 1].callback({
    items: [
      {
        uid: "uid-evil",
        summary: "<img src=x onerror=alert(1)>",
        status: "needs_action",
      },
    ],
  });
  await tick();
  check(
    "task list escapes task summaries",
    taskEvilEl.shadowRoot.querySelector(".summary").textContent ===
      "<img src=x onerror=alert(1)>" &&
      !taskEvilEl.shadowRoot.querySelector(".summary img") &&
      !taskEvilEl.shadowRoot.querySelector("img"),
    taskEvilEl.shadowRoot.querySelector(".summary")?.outerHTML
  );
  taskEvilEl.remove();

console.log(failures === 0 ? "\\nALL PASS" : `\\n${failures} FAILURE(S)`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((err) => {
  console.error("HARNESS ERROR", err);
  process.exit(2);
});
