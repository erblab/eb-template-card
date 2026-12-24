// eb-template-card v1.7.2 — a dependency-free template card and badge for Home Assistant
// https://github.com/erblab/eb-template-card · MIT License
// Usage: type: custom:eb-template-card (card) · type: custom:eb-template-badge (view badge)
//
// CARD
// Templatable (Jinja) options: icon, color, primary, secondary, background, picture, icon_animation, card_animation,
//   primary_color, secondary_color, icon_background_color, border_color
//   Template variables: entity (the entity id), config (the card configuration), stats (see statistics)
// Long-term statistics (optional): statistics: { <name>: { entity | statistic_id, period, stat_type, offset } }
//   period: day | week | month | year (calendar period, default day), stat_type: change (default) | max | min | mean,
//   offset: e.g. -1 = the previous period; "<name>: sensor.x" is short for a daily change.
//   Fetched on load, every 5 minutes and on reconnect; in templates {{ stats.<name> }} (a number, none if no data).
// Entity-based display:
//   name, primary_info / secondary_info: name | state | last-changed | last-updated | none | <attribute>
//   (no text by default; a primary/secondary template wins over *_info)
// Appearance:
//   vertical (default true) or layout: vertical | horizontal
//   icon_size (px; default 40 vertical, 24 horizontal), icon_background (default false),
//   icon_type: icon | entity-picture | none, picture (image URL or template; wins over the icon),
//   badge_icon / badge_color (templatable small badge on the icon, e.g. a person's home state),
//   icon_color (legacy name of color), transparent (no background, border, shadow),
//   primary_font_size / secondary_font_size (px), multiline_secondary (secondary line may wrap)
//   primary_color / secondary_color (text color; default: theme), primary_bold / primary_italic,
//   secondary_bold / secondary_italic, text_align: left | center | right,
//   icon_background_color (circle color; implies icon_background), icon_shape: circle | rounded | square,
//   border_color (card border), border_radius (px; 0 = square corners, empty = theme)
//   decimal_comma: shows decimal numbers in the texts with a comma (22.5 -> 22,5)
// Actions: tap_action, hold_action, double_tap_action, icon_tap_action:
//   navigate | more-info | toggle | perform-action (call-service) | url | none; confirmation supported
//   (toggle on a lock: unlock if locked, otherwise lock)
// Animations: spin, shake, pulse, glow, breathe, blink (empty or "none" = off)
//
// BADGE (templated view badge)
// Templatable: icon, color, label, content, picture, animation (whole badge), icon_animation,
//   label_color, content_color, background, border_color; statistics as on the card
// Text style: label_bold / label_italic, content_bold / content_italic; decimal_comma as on the card
// icon_shape (for a picture): circle | rounded | square
// Entity-based: name, label_info / content_info (as *_info above; default: no label, content = state)
// icon_type: icon | entity-picture | none; actions: tap_action, hold_action, double_tap_action
// Without a color, the icon follows the entity's state color, like the built-in entity badge.
//
// Colors: HA color name, #hex (#RRGGBBAA for transparency), rgb()/rgba(), hsl(), var(--x); templates too.
// Visual editor: follows the Home Assistant language. Own labels in English and Hungarian; for other
//   languages the common fields use Home Assistant's own translations, the rest falls back to English.
// Visibility: the built-in Home Assistant "visibility" option works on both.
const ANIMS = {
  spin: "eb-spin 2s linear infinite",
  shake: "eb-shake 0.6s ease-in-out infinite",
  pulse: "eb-pulse 1.5s ease-in-out infinite",
  glow: "eb-glow 2s ease-in-out infinite",
  breathe: "eb-breathe 3s ease-in-out infinite",
  blink: "eb-blink 1s ease-in-out infinite",
};
const KEYFRAMES = `
  @keyframes eb-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  @keyframes eb-shake { 0%,100% { transform: rotate(0deg); } 25% { transform: rotate(-10deg); } 75% { transform: rotate(10deg); } }
  @keyframes eb-pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.15); } }
  @keyframes eb-glow { 0%,100% { filter: drop-shadow(0 0 0 currentColor); } 50% { filter: drop-shadow(0 0 8px currentColor); } }
  @keyframes eb-breathe { 0%,100% { opacity: 0.6; } 50% { opacity: 1; } }
  @keyframes eb-blink { 0%,100% { opacity: 1; } 50% { opacity: 0.2; } }`;
// Domains whose state has its own color in the Home Assistant themes; the rest is simply active or inactive
const STATE_COLORED = new Set(("alarm_control_panel alert automation binary_sensor calendar camera climate cover device_tracker fan group "
  + "humidifier input_boolean lawn_mower light lock media_player person plant remote schedule script siren sun switch timer timer_list "
  + "update vacuum valve water_heater weather").split(" "));
// Domains whose state is only the time of the last event: active even if "unknown"
const EVENT_DOMAINS = new Set("ai_task button conversation event image infrared input_button notify radio_frequency scene stt tag tts wake_word datetime".split(" "));
// Inactive states besides off / unknown / unavailable, and domains with a fixed list of active states
const INACTIVE = { alarm_control_panel: ["disarmed"], alert: ["idle"], cover: ["closed"], device_tracker: ["not_home"], person: ["not_home"],
  lawn_mower: ["docked", "paused", "idle"], lock: ["locked"], media_player: ["standby"], timer_list: ["0"],
  vacuum: ["idle", "docked", "paused"], valve: ["closed"] };
const ACTIVE = { camera: ["streaming", "recording"], group: ["on", "home", "open", "locked", "problem"], plant: ["problem"], timer: ["active"] };
function stateActive(domain, state) {
  if (EVENT_DOMAINS.has(domain)) return state !== "unavailable";
  if (state === "unavailable" || state === "unknown" || (state === "off" && domain !== "alert")) return false;
  return ACTIVE[domain] ? ACTIVE[domain].includes(state) : !(INACTIVE[domain] || []).includes(state);
}
// "Heat/Cool" -> heat_cool, as in the theme variable names
const slug = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "unknown";
const CSS_COLOR = /^(#|rgb|hsl|var\()/;
// statistics: { <name>: "<statistic id>" | { entity | statistic_id, period, stat_type, offset } }
function statItems(c) {
  const s = c && c.statistics;
  if (!s || typeof s !== "object" || Array.isArray(s)) return [];
  return Object.entries(s).map(([name, v]) => {
    const o = typeof v === "string" ? { entity: v } : v || {};
    return { name, id: o.statistic_id || o.entity || c.entity, period: o.period || "day",
      type: o.stat_type || "change", offset: Number(o.offset) || 0 };
  }).filter((it) => it.id);
}

// Parts of hass, besides the entity's state, that names, states and icons depend on (language, registries, formatters)
const HASS_KEYS = ["locale", "language", "localize", "config", "entities", "devices", "areas", "floors", "formatEntityState", "formatEntityName"];
// Text of a template result. Home Assistant turns results that look like a Python literal into data:
// None -> null, "21.5, 22" -> [21.5, 22]
function resultText(r) {
  if (r === null || r === undefined) return "";
  if (Array.isArray(r)) return r.map((x) => (x === null ? "None" : resultText(x))).join(", ");
  return typeof r === "object" ? JSON.stringify(r) : String(r).trim();
}

// Shared by the card and the badge: template subscriptions, colors, entity texts, pictures, actions
class EbBase extends HTMLElement {
  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    if (!this._built) this._build(); // renders, too
    else if (this._affects(old, hass)) this._render();
    if (!this._unsubs && this.isConnected) this._subscribe();
  }
  // Home Assistant hands over a new hass on every state change of any entity: redraw only if this card can look different
  _affects(old, hass) {
    const c = this._config || {}, id = c.entity;
    return !old || (!!id && old.states[id] !== hass.states[id]) || HASS_KEYS.some((k) => old[k] !== hass[k])
      || [c.primary_info, c.secondary_info, c.label_info, c.content_info].some((i) => i === "last-changed" || i === "last-updated"); // relative time
  }
  connectedCallback() { if (this._hass && !this._unsubs) this._subscribe(); }
  disconnectedCallback() { this._unsub(); }
  _reset() {
    this._vals = {};
    if (this._unsubs) this._unsub();
    this._built = false;
  }
  _unsub() {
    this._dropTpl();
    this._unsubs = null;
    this._stopStats();
  }
  _dropTpl() {
    (this._unsubs || []).forEach((p) => Promise.resolve(p).then((u) => u && u()).catch(() => {}));
  }
  _subscribe() {
    const c = this._config;
    if (!c) return;
    this._unsubs = [];
    if (statItems(c).length) { this._startStats(); return; } // templates wait for the first statistics fetch
    this._subscribeTpl({ config: c, entity: c.entity });
  }
  _subscribeTpl(variables) {
    const c = this._config, subs = this._unsubs;
    // Results still on their way when the subscriptions are replaced or dropped are ignored
    const set = (key, text) => { if (this._unsubs === subs) { this._vals[key] = text; this._render(); } };
    for (const key of this.constructor.TPL_KEYS) {
      const v = typeof c[key] === "number" ? String(c[key]) : c[key]; // primary: 42
      if (typeof v !== "string") continue;
      if (!v.includes("{")) { this._vals[key] = v.trim(); continue; }
      const p = this._hass.connection.subscribeMessage(
        (msg) => { if ("result" in msg) set(key, resultText(msg.result)); },
        { type: "render_template", template: v, variables, strict: false }
      ).catch((e) => { set(key, ""); console.warn(this.localName, key, e); });
      subs.push(p);
    }
    this._render(); // the fixed values
  }
  // Long-term statistics (recorder): fetched on load, every 5 minutes and on reconnect; passed to templates as `stats`
  _startStats() {
    const c = this._config, gen = (this._statsGen = (this._statsGen || 0) + 1);
    const items = statItems(c);
    const run = async () => {
      const prev = this._stats || {};
      const stats = {};
      await Promise.all(items.map(async (it) => {
        try {
          const r = await this._hass.callWS({ type: "recorder/statistic_during_period", statistic_id: it.id,
            calendar: { period: it.period, ...(it.offset ? { offset: it.offset } : {}) }, types: [it.type] });
          const n = r ? r[it.type] : null;
          stats[it.name] = typeof n === "number" && isFinite(n) ? n : null;
        } catch (e) {
          stats[it.name] = prev[it.name] ?? null; // keep the last value on a transient error
          console.warn(this.localName, "statistics", it.id, e);
        }
      }));
      if (gen !== this._statsGen || !this._unsubs) return; // stopped or reconfigured meanwhile
      const key = JSON.stringify(stats);
      if (key === this._statsKey) return;
      this._statsKey = key;
      this._stats = stats;
      this._dropTpl();
      this._unsubs = [];
      this._subscribeTpl({ config: c, entity: c.entity, stats });
    };
    this._statsRun = run;
    this._statsConn = this._hass.connection;
    this._statsConn.addEventListener("ready", run);
    this._statsTimer = setInterval(run, 5 * 60 * 1000);
    run();
  }
  _stopStats() {
    if (!this._statsTimer) return;
    clearInterval(this._statsTimer);
    if (this._statsConn) this._statsConn.removeEventListener("ready", this._statsRun);
    this._statsTimer = this._statsRun = this._statsConn = null;
    this._statsGen = (this._statsGen || 0) + 1;
    this._statsKey = this._stats = null;
  }
  _color(c) {
    if (!c) return "var(--state-icon-color, var(--paper-item-icon-color))";
    if (CSS_COLOR.test(c)) return c;
    return `var(--${c}-color, ${c})`;
  }
  _anim(name) { return ANIMS[(name || "").toLowerCase()] || "none"; }
  // Text line: content (decimal comma if asked), color, bold, italic, font size
  _text(el, text, color, bold, italic, size) {
    const t = String(this._config.decimal_comma ? decComma(text) : text);
    if (el.textContent !== t) el.textContent = t;
    el.style.color = color ? this._color(color) : "";
    el.style.fontWeight = bold ? "700" : "";
    el.style.fontStyle = italic ? "italic" : "";
    fontSize(el, size);
  }
  // Icon container corner: circle (default), rounded, square
  _shape() { return { rounded: "25%", square: "0" }[this._config.icon_shape] || "50%"; }
  // Border in the given color; at least 1px even if the theme hides card borders
  _border(color) { return color ? `max(1px, var(--ha-card-border-width, 1px)) solid ${this._color(color)}` : ""; }
  // The theme's color for the entity's state, by the rules of the built-in entity badge
  _stateColor(st) {
    if (!st) return this._color("");
    if (st.state === "unavailable") return "var(--state-unavailable-color, var(--state-icon-color))";
    const own = st.entity_id.split(".")[0], active = stateActive(own, st.state), dc = st.attributes.device_class;
    if (own === "sensor" && dc === "battery" && !isNaN(Number(st.state))) {
      const n = Number(st.state);
      return `var(--state-sensor-battery-${n >= 70 ? "high" : n >= 30 ? "medium" : "low"}-color, var(--state-icon-color))`;
    }
    // A group whose members are all of one kind is colored as that kind
    const kinds = own === "group" ? [...new Set((st.attributes.entity_id || []).map((e) => e.split(".")[0]))] : [];
    const d = kinds.length === 1 && STATE_COLORED.has(kinds[0]) ? kinds[0] : own;
    if (!STATE_COLORED.has(d)) return `var(--${active ? "primary" : "state-inactive"}-color, var(--state-icon-color))`; // e.g. sensor
    const key = active ? "active" : "inactive", state = slug(st.state);
    return [...(dc ? [`${d}-${dc}-${state}`] : []), `${d}-${state}`, `${d}-${key}`, key]
      .reduceRight((rest, n) => `var(--state-${n}-color, ${rest})`, "var(--state-icon-color)");
  }
  _info(kind, st) {
    const c = this._config, h = this._hass;
    if (!kind || kind === "none" || !st) return "";
    if (kind === "name") return c.name || (h.formatEntityName ? h.formatEntityName(st) : null) || st.attributes.friendly_name || st.entity_id;
    if (kind === "state") return h.formatEntityState ? h.formatEntityState(st) : `${st.state}${st.attributes.unit_of_measurement ? " " + st.attributes.unit_of_measurement : ""}`;
    if (kind === "last-changed" || kind === "last-updated") {
      const t = new Date(kind === "last-changed" ? st.last_changed : st.last_updated);
      const sec = Math.round((Date.now() - t.getTime()) / 1000);
      try {
        const rtf = new Intl.RelativeTimeFormat(h.locale?.language || h.language || navigator.language || "en", { numeric: "auto" });
        if (sec < 60) return rtf.format(-sec, "second");
        if (sec < 3600) return rtf.format(-Math.round(sec / 60), "minute");
        if (sec < 86400) return rtf.format(-Math.round(sec / 3600), "hour");
        return rtf.format(-Math.round(sec / 86400), "day");
      } catch (e) { return t.toLocaleString(); }
    }
    if (st.attributes[kind] !== undefined) return String(st.attributes[kind]);
    return "";
  }
  // Picture URL: the picture option (fixed or template) wins, then the entity picture with icon_type: entity-picture
  _picture(st) {
    const c = this._config;
    let url = this._vals.picture || (c.icon_type === "entity-picture" && st ? st.attributes.entity_picture : "") || "";
    if (url && url.startsWith("/") && this._hass.hassUrl) url = this._hass.hassUrl(url);
    return url;
  }
  // Tap, hold, double tap (and optionally icon tap) on the given element
  _bindActions(target, iconBox) {
    // press: the event that pressed the primary button (or touched) here, while it is still down
    let press = null, holdTimer = null, held = false, lastTap = 0, tapTimer = null, fromIcon = false;
    const cancel = () => { clearTimeout(holdTimer); press = null; };
    const down = (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      press = e;
      fromIcon = !!iconBox && iconBox.contains(e.composedPath ? e.composedPath()[0] : e.target);
      held = false;
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => { held = true; this._act("hold_action"); }, 500);
    };
    const up = (e) => {
      if (!press || e.pointerId !== press.pointerId) return;
      cancel();
      if (held) return;
      const c = this._config;
      if (fromIcon && c.icon_tap_action) { this._act("icon_tap_action"); return; }
      if (c.double_tap_action && c.double_tap_action.action !== "none") {
        const now = Date.now();
        if (now - lastTap < 250) { clearTimeout(tapTimer); lastTap = 0; this._act("double_tap_action"); return; }
        lastTap = now;
        tapTimer = setTimeout(() => this._act("tap_action"), 250);
      } else {
        this._act("tap_action");
      }
    };
    target.addEventListener("pointerdown", down);
    target.addEventListener("pointerup", up);
    for (const type of ["pointercancel", "pointerleave"]) target.addEventListener(type, (e) => { if (press && e.pointerId === press.pointerId) cancel(); });
    target.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (press && press.pointerType === "mouse") cancel(); // ctrl+click on a Mac; a long touch stays a hold
    });
  }
  _act(which) {
    const c = this._config;
    const def = which === "tap_action" ? { action: "more-info" } : which === "hold_action" ? { action: "more-info" } : { action: "none" };
    const a = c[which] || def;
    if (!a || a.action === "none") return;
    if (a.confirmation && !window.confirm(a.confirmation.text || "Are you sure?")) return;
    if (a.action === "navigate" && a.navigation_path) {
      history.pushState(null, "", a.navigation_path);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    } else if (a.action === "url" && a.url_path) {
      window.open(a.url_path, "_blank", "noopener");
    } else if (a.action === "more-info" && (a.entity || c.entity)) {
      this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: a.entity || c.entity }, bubbles: true, composed: true }));
    } else if (a.action === "toggle" && c.entity) {
      const lock = c.entity.startsWith("lock."); // locks have no toggle service: unlock if locked, lock in any other state
      const locked = lock && this._hass.states[c.entity]?.state === "locked";
      this._hass.callService(lock ? "lock" : "homeassistant", lock ? (locked ? "unlock" : "lock") : "toggle", { entity_id: c.entity });
    } else if ((a.action === "perform-action" || a.action === "call-service") && (a.perform_action || a.service)) {
      const [domain, service] = (a.perform_action || a.service).split(".");
      this._hass.callService(domain, service, a.data || a.service_data || {}, a.target);
    }
  }
}

class EbTemplateCard extends EbBase {
  static get TPL_KEYS() {
    return ["icon", "color", "primary", "secondary", "background", "picture", "badge_icon", "badge_color", "icon_animation", "card_animation",
      "primary_color", "secondary_color", "icon_background_color", "border_color"];
  }
  setConfig(config) {
    if (!config) throw new Error("Missing configuration");
    const c = { ...config };
    if (c.layout) c.vertical = c.layout === "vertical";
    if (c.vertical === undefined) c.vertical = true;
    if (c.color === undefined && c.icon_color !== undefined) c.color = c.icon_color;
    if (c.icon_size === undefined) c.icon_size = c.vertical ? 40 : 24;
    this._config = c;
    this._reset();
  }
  getGridOptions() {
    return this._config && !this._config.vertical
      ? { columns: 6, rows: 1, min_columns: 3, min_rows: 1 }
      : { columns: 3, rows: 2, min_columns: 2, min_rows: 1 };
  }
  getCardSize() { return this._config && !this._config.vertical ? 1 : 2; }
  _build() {
    this._built = true;
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host { display: block; height: 100%; }
        ha-card { height: 100%; box-sizing: border-box; cursor: pointer; user-select: none; -webkit-user-select: none; }
        ha-card.t { background: none; box-shadow: none; border: none; }
        .wrap { display: flex; height: 100%; padding: 10px; gap: 10px; box-sizing: border-box; align-items: center; }
        .wrap.v { flex-direction: column; justify-content: space-between; text-align: center; gap: 10px; padding: 13px 10px 12px; }
        .icon { display: flex; align-items: center; justify-content: center; border-radius: 50%; flex: none; }
        .icon.clip { overflow: hidden; }
        .icon[hidden], [hidden] { display: none !important; }
        .pic { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
        .iw { position: relative; display: flex; flex: none; }
        .bdg { position: absolute; top: -3px; right: -3px; width: 16px; height: 16px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
        .bdg ha-icon { --mdc-icon-size: 12px; color: var(--text-primary-color, #fff); }
        ha-icon, ha-state-icon { transform-origin: center; display: flex; }
        .txt { min-width: 0; flex: 1 1 auto; display: flex; flex-direction: column; justify-content: center; }
        .wrap.v .txt { flex: 0 0 auto; width: 100%; }
        .wrap.v.ni { justify-content: center; padding: 6px 4px; }
        .p { font-weight: 500; font-size: 14px; line-height: 20px; color: var(--primary-text-color); }
        .s { font-size: 12px; line-height: 16px; color: var(--secondary-text-color); }
        .p:empty + .s { font-size: 12.5px; font-weight: 400; color: var(--primary-text-color); }
        .p, .s { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .s.ml { white-space: pre-line; }
        .p:empty, .s:empty { display: none; }
        ${KEYFRAMES}
      </style>
      <ha-card><div class="wrap"><div class="iw"><div class="icon"><ha-icon></ha-icon><ha-state-icon hidden></ha-state-icon><img class="pic" alt="" hidden></div><div class="bdg" hidden><ha-icon></ha-icon></div></div>
      <div class="txt"><div class="p"></div><div class="s"></div></div></div></ha-card>`;
    this._bindActions(root.querySelector("ha-card"), root.querySelector(".iw"));
    this._render();
  }
  _render() {
    const root = this.shadowRoot; if (!root || !this._config || !this._hass) return;
    const c = this._config, v = this._vals;
    const st = c.entity ? this._hass.states[c.entity] : undefined;
    const size = Number(c.icon_size) || 40;
    const col = this._color(v.color);
    const card = root.querySelector("ha-card");
    card.classList.toggle("t", !!c.transparent);
    card.style.background = v.background ? (CSS_COLOR.test(v.background) ? v.background : `var(--${v.background}-color, ${v.background})`) : "";
    card.style.animation = this._anim(v.card_animation);
    card.style.border = this._border(v.border_color);
    const rad = c.border_radius === "" || c.border_radius === null || c.border_radius === undefined ? NaN : Number(c.border_radius);
    card.style.borderRadius = rad >= 0 ? `${rad}px` : "";
    root.querySelector(".wrap").classList.toggle("v", !!c.vertical);
    // Icon: picture, template/fixed icon, otherwise the entity's own (state-dependent) icon
    const box = root.querySelector(".icon");
    const ic = root.querySelector(".icon ha-icon");
    const sic = root.querySelector("ha-state-icon");
    const img = root.querySelector(".pic");
    const pic = c.icon_type === "none" ? "" : this._picture(st);
    const iconName = v.icon || "";
    const useState = !pic && !iconName && !!st;
    box.hidden = c.icon_type === "none" || (!pic && !iconName && !st);
    root.querySelector(".iw").hidden = box.hidden;
    root.querySelector(".wrap").classList.toggle("ni", box.hidden);
    // Icon badge: badge_icon, or a "?" on an unavailable entity
    const unavail = !!st && st.state === "unavailable";
    const bIcon = v.badge_icon || (unavail ? "mdi:help" : "");
    const bdg = root.querySelector(".bdg");
    bdg.hidden = !bIcon;
    if (bIcon) { bdg.querySelector("ha-icon").icon = bIcon; bdg.style.background = this._color(v.badge_icon ? (v.badge_color || "primary") : "orange"); }
    const ibc = v.icon_background_color;
    const circle = !!(c.icon_background || ibc);
    const shape = circle || pic ? Math.max(size + 12, 36) : size;
    box.style.width = box.style.height = `${shape}px`;
    box.style.background = circle && !pic ? (ibc ? this._color(ibc) : `color-mix(in srgb, ${col} 20%, transparent)`) : "none";
    // Only a background or a picture is clipped to the shape: a bare icon (and its animation) is never cut off
    box.classList.toggle("clip", circle || !!pic);
    box.style.borderRadius = img.style.borderRadius = this._shape();
    img.hidden = !pic;
    if (pic && img.getAttribute("src") !== pic) img.setAttribute("src", pic);
    ic.hidden = !!pic || useState; sic.hidden = !!pic || !useState;
    const el = useState ? sic : ic;
    if (useState) { sic.hass = this._hass; sic.stateObj = st; } else if (!pic) { ic.icon = iconName; }
    el.style.color = unavail && !v.color ? "var(--disabled-color, #bdbdbd)" : col;
    el.style.setProperty("--mdc-icon-size", `${size}px`);
    el.style.animation = this._anim(v.icon_animation);
    img.style.animation = pic ? this._anim(v.icon_animation) : "";
    // Texts
    const prim = c.primary !== undefined ? (v.primary || "") : this._info(c.primary_info, st);
    const sec = c.secondary !== undefined ? (v.secondary || "") : this._info(c.secondary_info, st);
    const p = root.querySelector(".p"), s = root.querySelector(".s");
    this._text(p, prim, v.primary_color, c.primary_bold, c.primary_italic, c.primary_font_size);
    this._text(s, sec, v.secondary_color, c.secondary_bold, c.secondary_italic, c.secondary_font_size);
    s.classList.toggle("ml", !!c.multiline_secondary);
    root.querySelector(".txt").style.textAlign = ["left", "center", "right"].includes(c.text_align) ? c.text_align : "";
  }
}
// 22.5 -> 22,5 (only plain decimal numbers: not 1.6.0, not 192.168.1.1)
function decComma(t) { return String(t).replace(/(^|[^\d.])(-?\d+)\.(\d+)(?![\d.])/g, "$1$2,$3"); }
function fontSize(el, px) {
  const n = Number(px);
  el.style.fontSize = n ? `${n}px` : "";
  el.style.lineHeight = n ? `${Math.round(n * 1.3)}px` : "";
}

// ---- Badge: same look as the built-in entity badge ----
class EbTemplateBadge extends EbBase {
  static get TPL_KEYS() {
    return ["icon", "color", "label", "content", "picture", "animation", "icon_animation", "label_color", "content_color", "background", "border_color"];
  }
  setConfig(config) {
    if (!config) throw new Error("Missing configuration");
    const c = { ...config };
    if (c.color === undefined && c.icon_color !== undefined) c.color = c.icon_color;
    this._config = c;
    this._reset();
  }
  _build() {
    this._built = true;
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host { display: inline-block; --eb-badge-size: var(--ha-badge-size, 36px); }
        [hidden] { display: none !important; }
        .b { display: flex; align-items: center; gap: 8px; box-sizing: border-box; height: var(--eb-badge-size); min-width: var(--eb-badge-size);
          padding: 0 12px; border-radius: var(--ha-badge-border-radius, calc(var(--eb-badge-size) / 2));
          background: var(--ha-card-background, var(--card-background-color, #fff));
          -webkit-backdrop-filter: var(--ha-card-backdrop-filter, none); backdrop-filter: var(--ha-card-backdrop-filter, none);
          border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color, #e0e0e0));
          box-shadow: var(--ha-card-box-shadow, none); cursor: pointer; user-select: none; -webkit-user-select: none; }
        .b.hi { padding-inline-start: 8px; }
        .b.only { padding: 0; justify-content: center; width: var(--eb-badge-size); }
        .ic { display: flex; align-items: center; justify-content: center; flex: none; }
        ha-icon, ha-state-icon { --mdc-icon-size: 18px; display: flex; transform-origin: center; }
        .pic { width: 24px; height: 24px; border-radius: 50%; object-fit: cover; }
        .info { display: flex; flex-direction: column; align-items: flex-start; padding-inline-end: 4px; min-width: 0; }
        .l { font-size: 10px; font-weight: 500; line-height: 10px; letter-spacing: 0.1px; color: var(--secondary-text-color); }
        .c { font-size: 12px; font-weight: 500; line-height: 16px; letter-spacing: 0.1px; color: var(--primary-text-color); }
        .l, .c { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .l:empty, .c:empty, .info:empty { display: none; }
        ${KEYFRAMES}
      </style>
      <div class="b"><div class="ic"><ha-icon></ha-icon><ha-state-icon hidden></ha-state-icon><img class="pic" alt="" hidden></div>
      <div class="info"><div class="l"></div><div class="c"></div></div></div>`;
    this._bindActions(root.querySelector(".b"), null);
    this._render();
  }
  _render() {
    const root = this.shadowRoot; if (!root || !this._config || !this._hass) return;
    const c = this._config, v = this._vals;
    const st = c.entity ? this._hass.states[c.entity] : undefined;
    const b = root.querySelector(".b");
    b.style.animation = this._anim(v.animation);
    b.style.background = v.background ? (CSS_COLOR.test(v.background) ? v.background : `var(--${v.background}-color, ${v.background})`) : "";
    b.style.border = this._border(v.border_color);
    const box = root.querySelector(".ic");
    const ic = root.querySelector("ha-icon");
    const sic = root.querySelector("ha-state-icon");
    const img = root.querySelector(".pic");
    const pic = c.icon_type === "none" ? "" : this._picture(st);
    const iconName = v.icon || "";
    const useState = !pic && !iconName && !!st;
    const showIcon = c.icon_type !== "none" && (!!pic || !!iconName || !!st);
    box.hidden = !showIcon;
    img.hidden = !pic;
    if (pic && img.getAttribute("src") !== pic) img.setAttribute("src", pic);
    img.style.borderRadius = this._shape();
    ic.hidden = !!pic || useState; sic.hidden = !!pic || !useState;
    const el = useState ? sic : ic;
    if (useState) { sic.hass = this._hass; sic.stateObj = st; } else if (!pic) { ic.icon = iconName; }
    el.style.color = v.color ? this._color(v.color) : this._stateColor(st);
    el.style.animation = this._anim(v.icon_animation);
    // Texts: templates win; otherwise label_info (default none) and content_info (default state)
    const label = c.label !== undefined ? (v.label || "") : this._info(c.label_info, st);
    const content = c.content !== undefined ? (v.content || "") : this._info(c.content_info || "state", st);
    this._text(root.querySelector(".l"), label, v.label_color, c.label_bold, c.label_italic);
    this._text(root.querySelector(".c"), content, v.content_color, c.content_bold, c.content_italic);
    const hasText = !!(label || content);
    b.classList.toggle("hi", showIcon && hasText);
    b.classList.toggle("only", showIcon && !hasText);
  }
}

// ---- Visual editors (ha-form). Template fields are plain text boxes; the YAML view still covers everything. ----
const isTpl = (v) => typeof v === "string" && v.includes("{");
const I18N = {
  en: {
    entity: "Entity", name: "Name", icon: "Icon", color: "Color",
    primary_info: "Primary line (from entity)", secondary_info: "Secondary line (from entity)",
    primary: "Primary line template", secondary: "Secondary line template", multiline_secondary: "Secondary line may wrap",
    layout: "Layout", icon_size: "Icon size (px)", icon_background: "Colored icon background", icon_type: "Icon type",
    picture: "Picture (URL or template)", badge_icon: "Icon badge", badge_color: "Icon badge color",
    h_badge_icon: "Small badge on the icon, e.g. {{ 'mdi:home' if is_state(entity, 'home') else '' }}",
    primary_font_size: "Primary font size (px)", secondary_font_size: "Secondary font size (px)",
    transparent: "Transparent (no border or background)", background: "Background (template or color)",
    icon_animation: "Icon animation", card_animation: "Card animation", animation: "Badge animation",
    label: "Label template", content: "Content template", label_info: "Label (from entity)", content_info: "Content (from entity)",
    tap_action: "Tap action", hold_action: "Hold action", double_tap_action: "Double tap action", icon_tap_action: "Icon tap action",
    h_icon: "mdi:… or a Jinja template ({{ … }}); empty = the entity's own icon",
    h_color: "HA color name, #hex, rgba() or a Jinja template",
    h_primary: "If set, this wins over “Primary line (from entity)”",
    h_secondary: "If set, this wins over “Secondary line (from entity)”",
    h_label: "If set, this wins over “Label (from entity)”",
    h_content: "If set, this wins over “Content (from entity)”; default content: the state",
    h_picture: "Image URL or template; shown instead of the icon",
    h_background: "e.g. rgba(229, 57, 53, 0.25), a color name or a template; empty = theme background",
    h_icon_animation: "Pick one, or a template returning spin / shake / pulse / glow / breathe / blink",
    h_card_animation: "Pick one, or a template",
    h_animation: "Pick one, or a template (e.g. blink while the door is open)",
    s_texts: "Texts", s_actions: "Actions",
    o_none: "None", o_name: "Name", o_state: "State", o_last_changed: "Last changed", o_last_updated: "Last updated",
    o_vertical: "Vertical", o_horizontal: "Horizontal", o_icon: "Icon", o_entity_picture: "Entity picture", o_hidden: "No icon",
    s_stats: "Statistics", statistics: "Long-term statistics (YAML)",
    h_statistics: "e.g. today: { entity: sensor.energy, period: day } → {{ stats.today }} in templates; period: day / week / month / year, stat_type: change / max / min / mean",
    primary_color: "Primary text color", secondary_color: "Secondary text color",
    primary_bold: "Primary line bold", primary_italic: "Primary line italic",
    secondary_bold: "Secondary line bold", secondary_italic: "Secondary line italic",
    label_color: "Label color", content_color: "Content color",
    label_bold: "Label bold", label_italic: "Label italic", content_bold: "Content bold", content_italic: "Content italic",
    text_align: "Text alignment", o_default: "Default", o_left: "Left", o_center: "Center", o_right: "Right",
    decimal_comma: "Decimal comma (22.5 → 22,5)",
    h_decimal_comma: "A template that returns only a number is turned into a number by Home Assistant (4.20 → 4.2); for fixed decimals format it in the template, e.g. {{ '%.2f' | format(x) | replace('.', ',') }}",
    icon_background_color: "Icon background color", border_color: "Border color",
    h_icon_background_color: "Empty = the icon color, faded; a color turns the icon background on",
    h_border_color: "Empty = theme border; e.g. red, #ff000080, or a template",
    h_primary_color: "Empty = theme color; HA color name, #hex (#RRGGBBAA = with transparency), rgba() or a template",
    h_secondary_color: "Empty = theme color; HA color name, #hex (#RRGGBBAA = with transparency), rgba() or a template",
    h_label_color: "Empty = theme color; HA color name, #hex, rgba() or a template",
    h_content_color: "Empty = theme color; HA color name, #hex, rgba() or a template",
    icon_shape: "Icon shape", o_circle: "Circle", o_rounded: "Rounded square", o_square: "Square",
    border_radius: "Corner radius (px)", h_border_radius: "0 = square corners; empty = theme",
    s_style: "Text style", s_icon: "Icon", s_card: "Card", s_badge: "Badge", s_anim: "Animation",
  },
  hu: {
    entity: "Entitás", name: "Név", icon: "Ikon", color: "Szín",
    primary_info: "Első sor (entitásból)", secondary_info: "Második sor (entitásból)",
    primary: "Első sor sablon", secondary: "Második sor sablon", multiline_secondary: "A második sor tördelhető",
    layout: "Elrendezés", icon_size: "Ikonméret (px)", icon_background: "Színes ikonháttér", icon_type: "Ikon típusa",
    picture: "Kép (URL vagy sablon)", badge_icon: "Ikonjelvény", badge_color: "Ikonjelvény színe",
    h_badge_icon: "Kis jelvény az ikonon, pl. {{ 'mdi:home' if is_state(entity, 'home') else '' }}",
    primary_font_size: "Első sor betűmérete (px)", secondary_font_size: "Második sor betűmérete (px)",
    transparent: "Átlátszó (keret és háttér nélkül)", background: "Háttér (sablon vagy szín)",
    icon_animation: "Ikonanimáció", card_animation: "Kártyaanimáció", animation: "Jelvényanimáció",
    label: "Címke sablon", content: "Tartalom sablon", label_info: "Címke (entitásból)", content_info: "Tartalom (entitásból)",
    tap_action: "Koppintás", hold_action: "Hosszú nyomás", double_tap_action: "Dupla koppintás", icon_tap_action: "Koppintás az ikonra",
    h_icon: "mdi:… vagy Jinja-sablon ({{ … }}); üresen az entitás saját ikonja",
    h_color: "HA-színnév, #hex, rgba() vagy Jinja-sablon",
    h_primary: "Ha kitöltöd, ez az erősebb az „Első sor (entitásból)” beállításnál",
    h_secondary: "Ha kitöltöd, ez az erősebb a „Második sor (entitásból)” beállításnál",
    h_label: "Ha kitöltöd, ez az erősebb a „Címke (entitásból)” beállításnál",
    h_content: "Ha kitöltöd, ez az erősebb a „Tartalom (entitásból)” beállításnál; alapból az állapot",
    h_picture: "Kép URL-je vagy sablon; az ikon helyén jelenik meg",
    h_background: "Pl. rgba(229, 57, 53, 0.25), színnév vagy sablon; üresen a téma háttere",
    h_icon_animation: "Választható, vagy sablon, ami spin / shake / pulse / glow / breathe / blink értéket ad",
    h_card_animation: "Választható, vagy sablon",
    h_animation: "Választható, vagy sablon (pl. villogás, amíg nyitva van)",
    s_texts: "Szövegek", s_actions: "Műveletek",
    o_none: "Nincs", o_name: "Név", o_state: "Állapot", o_last_changed: "Utolsó változás", o_last_updated: "Utolsó frissítés",
    o_vertical: "Álló", o_horizontal: "Fekvő", o_icon: "Ikon", o_entity_picture: "Az entitás képe", o_hidden: "Ikon nélkül",
    s_stats: "Statisztika", statistics: "Hosszú távú statisztika (YAML)",
    h_statistics: "Pl. ma: { entity: sensor.energia, period: day } → a sablonokban {{ stats.ma }}; period: day / week / month / year, stat_type: change / max / min / mean",
    primary_color: "Első sor színe", secondary_color: "Második sor színe",
    primary_bold: "Első sor félkövér", primary_italic: "Első sor dőlt",
    secondary_bold: "Második sor félkövér", secondary_italic: "Második sor dőlt",
    label_color: "Címke színe", content_color: "Tartalom színe",
    label_bold: "Címke félkövér", label_italic: "Címke dőlt", content_bold: "Tartalom félkövér", content_italic: "Tartalom dőlt",
    text_align: "Szöveg igazítása", o_default: "Alapértelmezett", o_left: "Balra", o_center: "Középre", o_right: "Jobbra",
    decimal_comma: "Tizedesvessző (22.5 → 22,5)",
    h_decimal_comma: "A csak számot adó sablont a Home Assistant számmá alakítja (4.20 → 4.2); fix tizedesjegyhez a sablonban formázd, pl. {{ '%.2f' | format(x) | replace('.', ',') }}",
    icon_background_color: "Ikonháttér színe", border_color: "Keret színe",
    h_icon_background_color: "Üresen az ikon színe halványítva; színt választva az ikonháttér bekapcsol",
    h_border_color: "Üresen a téma kerete; pl. red, #ff000080 vagy sablon",
    h_primary_color: "Üresen a téma színe; HA-színnév, #hex (#RRGGBBAA = átlátszósággal), rgba() vagy sablon",
    h_secondary_color: "Üresen a téma színe; HA-színnév, #hex (#RRGGBBAA = átlátszósággal), rgba() vagy sablon",
    h_label_color: "Üresen a téma színe; HA-színnév, #hex, rgba() vagy sablon",
    h_content_color: "Üresen a téma színe; HA-színnév, #hex, rgba() vagy sablon",
    icon_shape: "Ikon alakja", o_circle: "Kör", o_rounded: "Lekerekített négyzet", o_square: "Négyzet",
    border_radius: "Sarok lekerekítése (px)", h_border_radius: "0 = szögletes sarkok; üresen a téma értéke",
    s_style: "Szövegstílus", s_icon: "Ikon", s_card: "Kártya", s_badge: "Jelvény", s_anim: "Animáció",
  },
};
// The Home Assistant language code, e.g. "hu", "de", "pt-BR"
const haLang = (hass) => String((hass && (hass.locale?.language || hass.language)) || localStorage.getItem("selectedLanguage")?.replace(/"/g, "") || navigator.language || "en");
const lang = (hass) => { const l = haLang(hass).toLowerCase().split("-")[0]; return I18N[l] ? l : "en"; };
// Common fields: Home Assistant's own translation is used for languages this card has no table for
const HA_KEYS = {
  entity: "ui.panel.lovelace.editor.card.generic.entity", name: "ui.panel.lovelace.editor.card.generic.name",
  icon: "ui.panel.lovelace.editor.card.generic.icon", color: "ui.panel.lovelace.editor.card.tile.color",
  tap_action: "ui.panel.lovelace.editor.card.generic.tap_action", hold_action: "ui.panel.lovelace.editor.card.generic.hold_action",
  double_tap_action: "ui.panel.lovelace.editor.card.generic.double_tap_action", icon_tap_action: "ui.panel.lovelace.editor.card.generic.icon_tap_action",
  s_actions: "ui.panel.lovelace.editor.card.generic.interactions",
};
const tr = (hass, key) => {
  const own = I18N[haLang(hass).toLowerCase().split("-")[0]];
  if (own && own[key] !== undefined) return own[key];
  const ha = HA_KEYS[key] && hass && hass.localize ? hass.localize(HA_KEYS[key]) : "";
  return ha || I18N.en[key] || key;
};
const ACTIONS = ["more-info", "toggle", "navigate", "url", "perform-action", "none"];
// Shared schema pieces
const fields = (d, hass) => {
  const t = (k) => tr(hass, k);
  const INFO_OPTS = ["none", "name", "state", "last-changed", "last-updated"].map((v) => ({ value: v, label: t("o_" + v.replace("-", "_")) }));
  const ANIM_OPTS = [{ value: "", label: t("o_none") }, ...Object.keys(ANIMS).map((a) => ({ value: a, label: a }))];
  return {
    t, INFO_OPTS,
    tplOr: (name, sel) => (isTpl(d[name]) ? { name, selector: { text: { multiline: true } } } : { name, selector: sel }),
    anim: (name) => (isTpl(d[name]) ? { name, selector: { text: { multiline: true } } }
      : { name, selector: { select: { mode: "dropdown", custom_value: true, options: ANIM_OPTS } } }),
    act: (name, def) => ({ name, selector: { ui_action: { actions: ACTIONS, default_action: def } } }),
    iconType: { name: "icon_type", selector: { select: { mode: "dropdown", options: [
      { value: "icon", label: t("o_icon") }, { value: "entity-picture", label: t("o_entity_picture") }, { value: "none", label: t("o_hidden") }] } } },
    px: (name, min, max) => ({ name, selector: { number: { min, max, step: 1, mode: "box", unit_of_measurement: "px" } } }),
    bool: (name) => ({ name, selector: { boolean: {} } }),
    shape: { name: "icon_shape", selector: { select: { mode: "dropdown", options: ["circle", "rounded", "square"].map((v) => ({ value: v, label: t("o_" + v) })) } } },
    // Section names get a suffix, so they never collide with a field name (e.g. "icon") in labels or helpers
    sec: (name, icon, schema) => ({ name: name + "_section", type: "expandable", flatten: true, title: t("s_" + name), icon, schema }),
    col: (name) => (isTpl(d[name]) ? { name, selector: { text: { multiline: true } } } : { name, selector: { ui_color: {} } }),
    stats: { name: "stats", type: "expandable", flatten: true, title: t("s_stats"), icon: "mdi:chart-line", schema: [
      { name: "statistics", selector: { object: {} } }] },
  };
};
function cardSchema(d, hass) {
  const f = fields(d, hass);
  return [
    { name: "entity", selector: { entity: {} } },
    { name: "", type: "grid", schema: [
      { ...f.tplOr("icon", { icon: {} }), context: { icon_entity: "entity" } },
      f.tplOr("color", { ui_color: {} }),
    ] },
    { name: "name", selector: { text: {} } },
    f.sec("texts", "mdi:text-short", [
      { name: "", type: "grid", schema: [
        { name: "primary_info", selector: { select: { mode: "dropdown", options: f.INFO_OPTS } } },
        { name: "secondary_info", selector: { select: { mode: "dropdown", options: f.INFO_OPTS } } },
      ] },
      { name: "primary", selector: { text: { multiline: true } } },
      { name: "secondary", selector: { text: { multiline: true } } },
      f.bool("multiline_secondary"),
    ]),
    f.sec("style", "mdi:format-text", [
      { name: "", type: "grid", schema: [f.px("primary_font_size", 8, 48), f.col("primary_color")] },
      f.bool("primary_bold"), f.bool("primary_italic"),
      { name: "", type: "grid", schema: [f.px("secondary_font_size", 8, 48), f.col("secondary_color")] },
      f.bool("secondary_bold"), f.bool("secondary_italic"),
      { name: "text_align", selector: { select: { mode: "dropdown", options: ["", "left", "center", "right"].map((v) => ({ value: v, label: f.t("o_" + (v || "default")) })) } } },
      f.bool("decimal_comma"),
    ]),
    f.sec("icon", "mdi:emoticon-outline", [
      f.iconType,
      { name: "", type: "grid", schema: [f.px("icon_size", 12, 96), f.shape] },
      { name: "picture", selector: { text: { multiline: isTpl(d.picture) } } },
      f.bool("icon_background"),
      f.col("icon_background_color"),
      { name: "", type: "grid", schema: [f.tplOr("badge_icon", { icon: {} }), f.tplOr("badge_color", { ui_color: {} })] },
    ]),
    f.sec("card", "mdi:card-outline", [
      { name: "layout", selector: { select: { mode: "dropdown", options: [
        { value: "vertical", label: f.t("o_vertical") }, { value: "horizontal", label: f.t("o_horizontal") }] } } },
      f.bool("transparent"),
      { name: "background", selector: { text: { multiline: isTpl(d.background) } } },
      { name: "", type: "grid", schema: [f.col("border_color"), f.px("border_radius", 0, 64)] },
    ]),
    f.sec("anim", "mdi:animation-play-outline", [
      { name: "", type: "grid", schema: [f.anim("icon_animation"), f.anim("card_animation")] },
    ]),
    f.sec("actions", "mdi:gesture-tap", [
      f.act("tap_action", "more-info"), f.act("hold_action", "more-info"),
      f.act("double_tap_action", "none"), f.act("icon_tap_action", "none"),
    ]),
    f.stats,
  ];
}
function badgeSchema(d, hass) {
  const f = fields(d, hass);
  return [
    { name: "entity", selector: { entity: {} } },
    { name: "", type: "grid", schema: [
      { ...f.tplOr("icon", { icon: {} }), context: { icon_entity: "entity" } },
      f.tplOr("color", { ui_color: {} }),
    ] },
    { name: "name", selector: { text: {} } },
    f.sec("texts", "mdi:text-short", [
      { name: "", type: "grid", schema: [
        { name: "label_info", selector: { select: { mode: "dropdown", options: f.INFO_OPTS } } },
        { name: "content_info", selector: { select: { mode: "dropdown", options: f.INFO_OPTS } } },
      ] },
      { name: "label", selector: { text: { multiline: true } } },
      { name: "content", selector: { text: { multiline: true } } },
    ]),
    f.sec("style", "mdi:format-text", [
      f.col("label_color"), f.bool("label_bold"), f.bool("label_italic"),
      f.col("content_color"), f.bool("content_bold"), f.bool("content_italic"),
      f.bool("decimal_comma"),
    ]),
    f.sec("icon", "mdi:emoticon-outline", [
      f.iconType,
      { name: "picture", selector: { text: { multiline: isTpl(d.picture) } } },
      f.shape,
    ]),
    f.sec("badge", "mdi:card-outline", [
      { name: "background", selector: { text: { multiline: isTpl(d.background) } } },
      f.col("border_color"),
    ]),
    f.sec("anim", "mdi:animation-play-outline", [
      { name: "", type: "grid", schema: [f.anim("animation"), f.anim("icon_animation")] },
    ]),
    f.sec("actions", "mdi:gesture-tap", [
      f.act("tap_action", "more-info"), f.act("hold_action", "more-info"), f.act("double_tap_action", "none"),
    ]),
    f.stats,
  ];
}
// Form fields <-> config keys (layout <-> vertical, color <-> icon_color; icon_type "icon" = key absent)
function cfgToForm(c) {
  const d = { ...c };
  if (d.color === undefined && c.icon_color !== undefined) d.color = c.icon_color;
  d.icon_type = c.icon_type || "icon";
  d.icon_shape = c.icon_shape || "circle";
  return d;
}
class EbEditorBase extends HTMLElement {
  setConfig(config) { this._config = { ...config }; this._draw(); }
  set hass(hass) { this._hass = hass; if (this._form) this._form.hass = hass; }
  _toForm(c) { return cfgToForm(c); }
  _draw() {
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => tr(this._hass, s.name);
      this._form.computeHelper = (s) => I18N[lang(this._hass)]["h_" + s.name] ?? I18N.en["h_" + s.name];
      this._form.addEventListener("value-changed", (e) => this._changed(e));
      this.appendChild(this._form);
    }
    const d = this._toForm(this._config);
    this._form.hass = this._hass;
    this._form.data = d;
    const sc = this._schema(d, this._hass), key = JSON.stringify(sc);
    if (key !== this._schemaKey) { this._schemaKey = key; this._form.schema = sc; } // do not re-render while typing
  }
  _changed(ev) {
    ev.stopPropagation();
    const old = this._toForm(this._config), nd = ev.detail.value || {};
    const c = { ...this._config };
    const empty = (v) => v === undefined || v === null || v === "";
    const keys = new Set([...Object.keys(old), ...Object.keys(nd)]);
    for (const k of keys) {
      if (JSON.stringify(old[k]) === JSON.stringify(nd[k])) continue; // write back only the fields actually changed
      const v = nd[k];
      if (k === "layout") { delete c.vertical; c.layout = v || "vertical"; continue; }
      if (k === "icon_type") { if (v && v !== "icon") c.icon_type = v; else delete c.icon_type; continue; }
      if (k === "icon_shape") { if (v && v !== "circle") c.icon_shape = v; else delete c.icon_shape; continue; }
      if (k === "color") delete c.icon_color;
      if (empty(v) || v === false || (k === "statistics" && (typeof v !== "object" || !Object.keys(v).length)) || (k.endsWith("_info") && v === "none" && c[k] === undefined)) delete c[k];
      else c[k] = v;
    }
    for (const k of ["icon_size", "primary_font_size", "secondary_font_size"]) if (c[k] !== undefined && !Number(c[k])) delete c[k];
    this._config = c;
    this._draw();
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: c }, bubbles: true, composed: true }));
  }
}
class EbTemplateCardEditor extends EbEditorBase {
  _toForm(c) { const d = cfgToForm(c); d.layout = c.layout || (c.vertical === false ? "horizontal" : "vertical"); return d; }
  _schema(d, hass) { return cardSchema(d, hass); }
}
class EbTemplateBadgeEditor extends EbEditorBase {
  _schema(d, hass) { return badgeSchema(d, hass); }
}
if (!customElements.get("eb-template-card-editor")) customElements.define("eb-template-card-editor", EbTemplateCardEditor);
if (!customElements.get("eb-template-badge-editor")) customElements.define("eb-template-badge-editor", EbTemplateBadgeEditor);
// ha-form and its selectors (entity, icon, action) are lazy-loaded: the built-in tile editor pulls them in.
async function preloadEditor() {
  if (customElements.get("ha-form") && customElements.get("hui-action-editor")) return;
  try {
    const helpers = await window.loadCardHelpers();
    const tile = await helpers.createCardElement({ type: "tile", entity: "sun.sun" });
    if (tile && tile.constructor.getConfigElement) await tile.constructor.getConfigElement();
  } catch (e) { console.warn("eb-template-card: editor preload", e); }
}
const firstSensor = (hass) => Object.keys(hass.states).find((e) => e.startsWith("sensor.")) || "";
EbTemplateCard.getConfigElement = async function () { await preloadEditor(); return document.createElement("eb-template-card-editor"); };
EbTemplateCard.getStubConfig = (hass) => ({ entity: firstSensor(hass), layout: "horizontal", icon_background: true, primary_info: "name", secondary_info: "state" });
EbTemplateBadge.getConfigElement = async function () { await preloadEditor(); return document.createElement("eb-template-badge-editor"); };
EbTemplateBadge.getStubConfig = (hass) => ({ entity: firstSensor(hass), label_info: "name" });
if (!customElements.get("eb-template-card")) customElements.define("eb-template-card", EbTemplateCard);
if (!customElements.get("eb-template-badge")) customElements.define("eb-template-badge", EbTemplateBadge);
const HU = lang() === "hu";
window.customCards = window.customCards || [];
window.customCards.push({ type: "eb-template-card", name: "EB template card", preview: true, description: HU ? "Ikon, szín, szöveg, háttér és animáció Jinja-sablonból vagy az entitás állapotából" : "Icon, color, text, background and animation from Jinja templates or entity state" });
window.customBadges = window.customBadges || [];
window.customBadges.push({ type: "eb-template-badge", name: "EB template badge", preview: true, description: HU ? "Jelvény sablonos ikonnal, színnel, címkével, tartalommal és animációval" : "Badge with templated icon, color, label, content and animation" });
