// Tests for eb-template-card. Run: node test/run.mjs, or open test/index.html through "node test/run.mjs --serve".
import "../eb-template-card.js";
import { FakeHA, entity } from "./fake-hass.js";

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const stage = document.getElementById("stage");
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
function eq(actual, expected, what = "value") {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${what}: expected ${e}, got ${a}`);
}
// Home Assistant's order: create, setConfig, hass, then attach
function mount(ha, config, type = "eb-template-card") {
  const el = document.createElement(type);
  el.setConfig({ type: `custom:${type}`, ...config });
  el.hass = ha.hass;
  stage.append(el);
  el.acts = [];
  el._act = (which) => el.acts.push(which);
  return el;
}
const badge = (ha, config) => mount(ha, config, "eb-template-badge");
const $ = (el, sel) => el.shadowRoot.querySelector(sel);
const texts = (el) => [$(el, ".p").textContent, $(el, ".s").textContent];
const lamp = () => entity("light.lamp", "on", { friendly_name: "Lamp" });

// ---- 1. Only a real primary press starts an action ----
const pointer = (target, type, init = {}) => target.dispatchEvent(new PointerEvent(type, {
  bubbles: true, composed: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, ...init }));
const surface = (el) => $(el, "ha-card") || $(el, ".b");
const press = (el, init, target = surface(el)) => { pointer(target, "pointerdown", init); pointer(target, "pointerup", init); };

for (const [kind, make] of [["card", mount], ["badge", badge]]) {
  test(`actions (${kind}): a left click is a tap`, () => {
    const el = make(new FakeHA(lamp()), { entity: "light.lamp" });
    press(el);
    eq(el.acts, ["tap_action"], "actions");
  });
  test(`actions (${kind}): right and middle buttons do nothing, not even when held`, async () => {
    const el = make(new FakeHA(lamp()), { entity: "light.lamp" });
    press(el, { button: 2 });
    press(el, { button: 1 });
    pointer(surface(el), "pointerdown", { button: 2 });
    await wait(600);
    pointer(surface(el), "pointerup", { button: 2 });
    eq(el.acts, [], "actions");
  });
  test(`actions (${kind}): releasing a button pressed elsewhere does nothing`, () => {
    const el = make(new FakeHA(lamp()), { entity: "light.lamp" });
    pointer(surface(el), "pointerup");
    eq(el.acts, [], "actions");
  });
}
test("actions: a press that left the card is forgotten", () => {
  const el = mount(new FakeHA(lamp()), { entity: "light.lamp" });
  pointer(surface(el), "pointerdown");
  pointer(surface(el), "pointerleave");
  pointer(surface(el), "pointerup"); // a later press elsewhere, released here
  eq(el.acts, [], "actions");
});
test("actions: a cancelled touch (scrolling) is not a tap", () => {
  const el = mount(new FakeHA(lamp()), { entity: "light.lamp" });
  pointer(surface(el), "pointerdown", { pointerType: "touch" });
  pointer(surface(el), "pointercancel", { pointerType: "touch" });
  pointer(surface(el), "pointerup", { pointerType: "touch" });
  eq(el.acts, [], "actions");
});
test("actions: ctrl+click on a Mac (context menu) is not a tap", () => {
  const el = mount(new FakeHA(lamp()), { entity: "light.lamp" });
  for (const Menu of [PointerEvent, MouseEvent]) { // not every browser tells the pointer type here
    pointer(surface(el), "pointerdown", { ctrlKey: true });
    surface(el).dispatchEvent(new Menu("contextmenu", { bubbles: true, composed: true, cancelable: true, ctrlKey: true, pointerType: "mouse" }));
    pointer(surface(el), "pointerup", { ctrlKey: true });
  }
  eq(el.acts, [], "actions");
});
test("actions: a second finger does not start another action", () => {
  const el = mount(new FakeHA(lamp()), { entity: "light.lamp" });
  const first = { pointerType: "touch", pointerId: 5 }, second = { pointerType: "touch", pointerId: 6, isPrimary: false };
  pointer(surface(el), "pointerdown", first);
  press(el, second);
  pointer(surface(el), "pointerup", first);
  eq(el.acts, ["tap_action"], "actions");
});
test("actions: long touch is a hold, also when the browser opens a context menu meanwhile", async () => {
  const el = mount(new FakeHA(lamp()), { entity: "light.lamp" });
  pointer(surface(el), "pointerdown", { pointerType: "touch" });
  await wait(300);
  pointer(surface(el), "contextmenu", { pointerType: "touch" });
  await wait(300);
  pointer(surface(el), "pointerup", { pointerType: "touch" });
  eq(el.acts, ["hold_action"], "actions");
});
test("actions: double tap and icon tap still work", async () => {
  const el = mount(new FakeHA(lamp()), { entity: "light.lamp", double_tap_action: { action: "toggle" }, icon_tap_action: { action: "toggle" } });
  press(el); press(el);
  await wait(300);
  press(el);
  await wait(300);
  press(el, {}, $(el, ".icon"));
  eq(el.acts, ["double_tap_action", "tap_action", "icon_tap_action"], "actions");
});

// ---- 2. Template results that Home Assistant turned into something other than text ----
const TPL = "{{ x }}";
async function rendered(result, config = {}) {
  const ha = new FakeHA(lamp());
  const el = mount(ha, { entity: "light.lamp", primary: TPL, ...config });
  ha.emit(TPL, result);
  return el;
}
test("results: None is empty, not \"null\"", async () => {
  eq(texts(await rendered(null))[0], "", "primary");
});
test("results: None as icon leaves the entity's own icon", async () => {
  const el = await rendered(null, { primary: undefined, icon: TPL });
  eq([$(el, "ha-state-icon").hidden, $(el, ".icon ha-icon").hidden], [false, true], "hidden [state icon, icon]");
});
test("results: a list (e.g. two numbers with a comma) keeps its spaces", async () => {
  eq(texts(await rendered([21.5, 22]))[0], "21.5, 22", "primary");
  eq(texts(await rendered([21.5, 22], { decimal_comma: true }))[0], "21,5, 22", "decimal comma");
  eq(texts(await rendered([21.5, null]))[0], "21.5, None", "with None");
});
test("results: a dictionary is readable", async () => {
  eq(texts(await rendered({ a: 1 }))[0], '{"a":1}', "primary");
});
test("results: text, numbers, zero and booleans are unchanged", async () => {
  for (const [r, s] of [[" warm ", "warm"], [22.5, "22.5"], [0, "0"], [true, "true"], ["", ""]]) eq(texts(await rendered(r))[0], s, "primary");
});

// ---- 3. Late results of a replaced configuration ----
test("editing: a late result of the old template does not overwrite the new fixed text", () => {
  const ha = new FakeHA(lamp());
  const el = mount(ha, { entity: "light.lamp", primary: TPL });
  ha.emit(TPL, "old");
  const late = ha.subs[0].cb;
  el.setConfig({ entity: "light.lamp", primary: "new" });
  el.hass = ha.update();
  late({ result: "old again" });
  eq(texts(el)[0], "new", "primary");
  el.hass = ha.setState(entity("light.lamp", "off"));
  eq(texts(el)[0], "new", "primary after the next update");
});
test("editing: a late result does not overwrite the new template's result", () => {
  const ha = new FakeHA(lamp());
  const el = mount(ha, { entity: "light.lamp", primary: TPL });
  const late = ha.subs[0].cb;
  el.setConfig({ entity: "light.lamp", primary: "{{ y }}" });
  el.hass = ha.update();
  ha.emit("{{ y }}", "new");
  late({ result: "old" });
  eq(texts(el)[0], "new", "primary");
});
test("editing: a late error of the old template does not clear the new text", async () => {
  const ha = new FakeHA(lamp());
  ha.failing.add("{{ bad }}");
  const el = mount(ha, { entity: "light.lamp", primary: "{{ bad }}" });
  el.setConfig({ entity: "light.lamp", primary: "new" });
  el.hass = ha.update();
  await wait();
  el.hass = ha.setState(entity("light.lamp", "off"));
  eq(texts(el)[0], "new", "primary");
});

test("editing: a late result based on older statistics is ignored", async () => {
  const ha = new FakeHA(lamp());
  ha.statistics["sensor.e"] = 1;
  const el = mount(ha, { entity: "light.lamp", statistics: { today: "sensor.e" }, primary: "{{ stats.today }}" });
  await wait();
  const late = ha.subs[0].cb;
  ha.statistics["sensor.e"] = 2;
  await el._statsRun(); // the 5-minute refresh
  ha.emit("{{ stats.today }}", 2);
  late({ result: 1 });
  eq(texts(el)[0], "2", "primary");
});

// ---- 4. Badge: the default color follows the built-in entity badge ----
const THEME = {
  "--primary-color": "rgb(1, 1, 1)", "--state-inactive-color": "rgb(2, 2, 2)", "--state-active-color": "rgb(3, 3, 3)",
  "--state-unavailable-color": "rgb(4, 4, 4)", "--state-sensor-battery-high-color": "rgb(5, 5, 5)",
  "--state-sensor-battery-medium-color": "rgb(6, 6, 6)", "--state-sensor-battery-low-color": "rgb(7, 7, 7)",
  "--state-binary_sensor-door-on-color": "rgb(8, 8, 8)", "--state-light-active-color": "rgb(9, 9, 9)",
  "--state-climate-heat_cool-color": "rgb(10, 10, 10)",
};
const NAMES = Object.fromEntries(Object.entries(THEME).map(([k, v]) => [v, k.slice(2, -6)]));
const badgeColor = (st) => {
  const el = badge(new FakeHA(st), { entity: st.entity_id });
  for (const [k, v] of Object.entries(THEME)) el.style.setProperty(k, v);
  el.style.color = "rgb(99, 99, 99)"; // inherited when the color is invalid
  const c = getComputedStyle($(el, "ha-state-icon")).color;
  return NAMES[c] || c;
};
for (const [what, st, expected] of [
  ["sensor, whole number", entity("sensor.a", "21"), "primary"],
  ["sensor, decimal number", entity("sensor.a", "21.5"), "primary"],
  ["sensor, timestamp", entity("sensor.a", "2026-12-24T10:00:00+00:00"), "primary"],
  ["sensor, accented text", entity("sensor.a", "Süt a nap (enyhe)"), "primary"],
  ["sensor, unknown", entity("sensor.a", "unknown"), "state-inactive"],
  ["sensor, unavailable", entity("sensor.a", "unavailable"), "state-unavailable"],
  ["number input", entity("input_number.a", "3.5"), "primary"],
  ["battery, high", entity("sensor.a", "87.5", { device_class: "battery" }), "state-sensor-battery-high"],
  ["battery, medium", entity("sensor.a", "30", { device_class: "battery" }), "state-sensor-battery-medium"],
  ["battery, low", entity("sensor.a", "5", { device_class: "battery" }), "state-sensor-battery-low"],
  ["button never pressed", entity("button.a", "unknown"), "primary"],
  ["door, open", entity("binary_sensor.a", "on", { device_class: "door" }), "state-binary_sensor-door-on"],
  ["door, closed", entity("binary_sensor.a", "off", { device_class: "door" }), "state-inactive"],
  ["light, on", entity("light.a", "on"), "state-light-active"],
  ["group of lights, on", entity("group.a", "on", { entity_id: ["light.a", "light.b"] }), "state-light-active"],
  ["switch, on", entity("switch.a", "on"), "state-active"],
  ["lock, locked", entity("lock.a", "locked"), "state-inactive"],
  ["alarm, disarmed", entity("alarm_control_panel.a", "disarmed"), "state-inactive"],
  ["vacuum, docked", entity("vacuum.a", "docked"), "state-inactive"],
  ["timer, paused", entity("timer.a", "paused"), "state-inactive"],
  ["climate, heat_cool", entity("climate.a", "heat_cool"), "state-climate-heat_cool"],
]) test(`badge color: ${what} → ${expected}`, () => eq(badgeColor(st), expected, "color"));
test("badge color: a configured color wins", () => {
  const el = badge(new FakeHA(entity("sensor.a", "21.5")), { entity: "sensor.a", color: "#010203" });
  eq(getComputedStyle($(el, "ha-state-icon")).color, "rgb(1, 2, 3)", "color");
});

// ---- 5. Texts written as a number ----
test("texts: a number without quotes is shown", () => {
  eq(texts(mount(new FakeHA(), { primary: 42, secondary: 0 })), ["42", "0"], "texts");
  eq(texts(mount(new FakeHA(), { primary: 21.5, decimal_comma: true }))[0], "21,5", "decimal comma");
  eq($(badge(new FakeHA(), { content: 7 }), ".c").textContent, "7", "badge content");
});

// ---- 6. toggle ----
const toggled = (st) => {
  const ha = new FakeHA(st);
  const el = mount(ha, { entity: st.entity_id, tap_action: { action: "toggle" } });
  delete el._act;
  press(el);
  return ha.calls;
};
for (const [state, service] of [["locked", "unlock"], ["unlocked", "lock"], ["jammed", "lock"], ["unavailable", "lock"]])
  test(`toggle: a lock that is ${state} gets lock.${service}`, () =>
    eq(toggled(entity("lock.door", state)), [["lock", service, { entity_id: "lock.door" }]], "calls"));
test("toggle: other entities use homeassistant.toggle", () => {
  eq(toggled(lamp()), [["homeassistant", "toggle", { entity_id: "light.lamp" }]], "calls");
});

// ---- 8. Rendering only when something relevant changed ----
async function mutations(root, fn, what = { childList: true, attributes: true, characterData: true }) {
  let n = 0;
  const o = new MutationObserver((l) => { n += l.length; });
  o.observe(root, { subtree: true, ...what });
  await fn();
  await wait();
  o.disconnect();
  return n;
}
for (const [kind, make] of [["card", mount], ["badge", badge]])
  test(`rendering (${kind}): another entity's change does not touch the DOM`, async () => {
    const ha = new FakeHA(lamp(), entity("sensor.other", "1"));
    const el = make(ha, { entity: "light.lamp", primary_info: "name", secondary_info: "state", label_info: "name" });
    let renders = 0;
    const render = el._render;
    el._render = function () { renders++; return render.call(this); };
    const n = await mutations(el.shadowRoot, () => { for (let i = 0; i < 20; i++) el.hass = ha.setState(entity("sensor.other", String(i))); });
    eq({ mutations: n, renders }, { mutations: 0, renders: 0 });
  });
test("rendering: the entity's own change is shown", () => {
  const ha = new FakeHA(lamp());
  const el = mount(ha, { entity: "light.lamp", primary_info: "state" });
  el.hass = ha.setState(entity("light.lamp", "off"));
  eq(texts(el)[0], "off", "primary");
  el.hass = ha.update({ states: {} });
  eq(texts(el)[0], "", "primary of a removed entity");
});
test("rendering: new formatters (language, registry) are applied", () => {
  const ha = new FakeHA(lamp());
  const el = mount(ha, { entity: "light.lamp", primary_info: "state", secondary_info: "name" });
  el.hass = ha.update({ formatEntityState: () => "Be", formatEntityName: () => "Lámpa" });
  eq(texts(el), ["Be", "Lámpa"], "texts");
});
test("rendering: a language change is applied to relative times", () => {
  const ha = new FakeHA(entity("light.lamp", "on", {}, new Date(Date.now() - 3 * 3600e3).toISOString()));
  const el = mount(ha, { entity: "light.lamp", secondary_info: "last-changed" });
  eq(texts(el)[1], "3 hours ago", "English");
  el.hass = ha.update({ language: "hu", locale: { language: "hu" } });
  eq(texts(el)[1], "3 órával ezelőtt", "Hungarian");
});
test("rendering: relative times keep moving while other entities change", async () => {
  const ha = new FakeHA(entity("light.lamp", "on"), entity("sensor.other", "1"));
  const el = mount(ha, { entity: "light.lamp", secondary_info: "last-changed" });
  const now = Date.now;
  try {
    Date.now = () => now() + 5 * 60e3;
    el.hass = ha.setState(entity("sensor.other", "2"));
    eq(texts(el)[1], "5 minutes ago", "secondary");
    const n = await mutations(el.shadowRoot, () => { el.hass = ha.setState(entity("sensor.other", "3")); }, { childList: true, characterData: true });
    eq(n, 0, "text rewrites when the text stays the same");
  } finally { Date.now = now; }
});
test("rendering: hass may arrive before the configuration", () => {
  const ha = new FakeHA(lamp());
  const el = document.createElement("eb-template-card");
  el.hass = ha.hass;
  el.hass = ha.update();
  el.setConfig({ entity: "light.lamp", primary_info: "name" });
  el.hass = ha.update();
  stage.append(el);
  eq(texts(el)[0], "Lamp", "primary");
});
test("rendering: fixed texts are there as soon as the card is attached", () => {
  const el = mount(new FakeHA(lamp()), { entity: "light.lamp", primary: "Hello", icon: "mdi:star" });
  eq([texts(el)[0], $(el, ".icon ha-icon").icon], ["Hello", "mdi:star"], "primary, icon");
});
test("rendering: fixed texts appear next to statistics", async () => {
  const ha = new FakeHA(lamp());
  ha.statistics["sensor.e"] = 3;
  const el = mount(ha, { entity: "light.lamp", statistics: { today: "sensor.e" }, primary: "{{ stats.today }}", secondary: "kWh" });
  await wait();
  eq(texts(el)[1], "kWh", "secondary");
  eq(ha.subs[0].variables.stats, { today: 3 }, "stats");
  ha.emit("{{ stats.today }}", 3);
  eq(texts(el), ["3", "kWh"], "texts");
});
test("rendering: a template refused after a reconnect clears its old text", async () => {
  const ha = new FakeHA(lamp());
  const el = mount(ha, { entity: "light.lamp", primary: TPL });
  ha.emit(TPL, "old");
  el.remove();
  ha.failing.add(TPL);
  stage.append(el);
  await wait();
  eq(texts(el)[0], "", "primary");
});
test("rendering: a card moved on the page gets template updates again", async () => {
  const ha = new FakeHA(lamp());
  const el = mount(ha, { entity: "light.lamp", primary: TPL });
  el.remove();
  stage.append(el);
  await wait();
  ha.emit(TPL, "again");
  eq(texts(el)[0], "again", "primary");
  eq(ha.subs.filter((s) => s.active).length, 1, "active subscriptions");
});
test("rendering: actions use the latest state even without a redraw", () => {
  const ha = new FakeHA(lamp());
  const el = mount(ha, { entity: "light.lamp", tap_action: { action: "toggle" } });
  delete el._act;
  const calls = [];
  el.hass = ha.update({ callService: (...a) => calls.push(a) });
  press(el);
  eq(calls.length, 1, "calls on the latest hass");
});

const warn = console.warn;
console.warn = () => {}; // refused templates are logged by the card on purpose
const results = [];
for (const t of tests) {
  let error = null;
  try { await t.fn(); } catch (e) { error = e.message || String(e); }
  stage.replaceChildren();
  results.push({ name: t.name, error });
  const li = document.createElement("li");
  li.className = error ? "fail" : "ok";
  li.textContent = error ? `${t.name}\n${error}` : t.name;
  document.getElementById("list").append(li);
}
console.warn = warn;
const failed = results.filter((r) => r.error).length;
document.getElementById("sum").textContent = `${results.length - failed} passed, ${failed} failed`;
if (new URLSearchParams(location.search).has("report")) fetch("/result", { method: "POST", body: JSON.stringify(results) });
