// eb-template-card v1.4.0 — a dependency-free template card for Home Assistant (no Mushroom, no card-mod)
// https://github.com/erblab/eb-template-card · MIT License
// Usage: type: custom:eb-template-card
//
// Templatable (Jinja) options: icon, color, primary, secondary, background, icon_animation, card_animation
//   Template variables: entity (the entity id), config (the card configuration)
// Entity-based display (replaces the Mushroom entity card):
//   name, primary_info / secondary_info: name | state | last-changed | last-updated | none | <attribute>
//   (no text by default; a primary/secondary template wins over *_info)
// Appearance:
//   vertical (default true) or layout: vertical | horizontal
//   icon_size (px; default 40 vertical, 24 horizontal), icon_background (default false),
//   icon_type: icon | none, icon_color (legacy name of color), transparent (no background, border, shadow),
//   multiline_secondary (secondary line may wrap)
// Actions: tap_action, hold_action, double_tap_action, icon_tap_action:
//   navigate | more-info | toggle | perform-action (call-service) | url | none; confirmation supported
// Animations: spin, shake, pulse, glow, breathe, blink (empty or "none" = off)
// Visual editor: English or Hungarian, following the Home Assistant language.
// Visibility: the built-in Home Assistant "visibility" option works on this card.
const TPL_KEYS = ["icon", "color", "primary", "secondary", "background", "icon_animation", "card_animation"];
const ANIMS = {
  spin: "eb-spin 2s linear infinite",
  shake: "eb-shake 0.6s ease-in-out infinite",
  pulse: "eb-pulse 1.5s ease-in-out infinite",
  glow: "eb-glow 2s ease-in-out infinite",
  breathe: "eb-breathe 3s ease-in-out infinite",
  blink: "eb-blink 1s ease-in-out infinite",
};
const CSS_COLOR = /^(#|rgb|hsl|var\()/;

class EbTemplateCard extends HTMLElement {
  setConfig(config) {
    if (!config) throw new Error("Missing configuration");
    const c = { ...config };
    if (c.layout) c.vertical = c.layout === "vertical";
    if (c.vertical === undefined) c.vertical = true;
    if (c.color === undefined && c.icon_color !== undefined) c.color = c.icon_color;
    if (c.icon_size === undefined) c.icon_size = c.vertical ? 40 : 24;
    this._config = c;
    this._vals = {};
    if (this._unsubs) this._unsub();
    this._built = false;
  }
  getGridOptions() {
    return this._config && !this._config.vertical
      ? { columns: 6, rows: 1, min_columns: 3, min_rows: 1 }
      : { columns: 3, rows: 2, min_columns: 2, min_rows: 1 };
  }
  getCardSize() { return this._config && !this._config.vertical ? 1 : 2; }
  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._build();
    if (!this._unsubs && this.isConnected) this._subscribe();
    this._render();
  }
  connectedCallback() { if (this._hass && !this._unsubs) this._subscribe(); }
  disconnectedCallback() { this._unsub(); }
  _unsub() {
    (this._unsubs || []).forEach((p) => Promise.resolve(p).then((u) => u && u()).catch(() => {}));
    this._unsubs = null;
  }
  _subscribe() {
    const c = this._config;
    this._unsubs = [];
    for (const key of TPL_KEYS) {
      const v = c[key];
      if (typeof v !== "string") continue;
      if (!v.includes("{")) { this._vals[key] = v.trim(); continue; }
      const p = this._hass.connection.subscribeMessage(
        (msg) => { if ("result" in msg) { this._vals[key] = String(msg.result).trim(); this._render(); } },
        { type: "render_template", template: v, variables: { config: c, entity: c.entity }, strict: false }
      ).catch((e) => { this._vals[key] = ""; console.warn("eb-template-card", key, e); });
      this._unsubs.push(p);
    }
  }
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
        .icon[hidden], [hidden] { display: none !important; }
        ha-icon, ha-state-icon { transform-origin: center; display: flex; }
        .txt { min-width: 0; flex: 1 1 auto; display: flex; flex-direction: column; justify-content: center; }
        .wrap.v .txt { flex: 0 0 auto; width: 100%; }
        .p { font-weight: 500; font-size: 14px; line-height: 20px; color: var(--primary-text-color); }
        .s { font-size: 12px; line-height: 16px; color: var(--secondary-text-color); }
        .p:empty + .s { font-size: 12.5px; font-weight: 400; color: var(--primary-text-color); }
        .p, .s { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .s.ml { white-space: pre-line; }
        .p:empty, .s:empty { display: none; }
        @keyframes eb-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes eb-shake { 0%,100% { transform: rotate(0deg); } 25% { transform: rotate(-10deg); } 75% { transform: rotate(10deg); } }
        @keyframes eb-pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.15); } }
        @keyframes eb-glow { 0%,100% { filter: drop-shadow(0 0 0 currentColor); } 50% { filter: drop-shadow(0 0 8px currentColor); } }
        @keyframes eb-breathe { 0%,100% { opacity: 0.6; } 50% { opacity: 1; } }
        @keyframes eb-blink { 0%,100% { opacity: 1; } 50% { opacity: 0.2; } }
      </style>
      <ha-card><div class="wrap"><div class="icon"><ha-icon></ha-icon><ha-state-icon hidden></ha-state-icon></div>
      <div class="txt"><div class="p"></div><div class="s"></div></div></div></ha-card>`;
    const card = root.querySelector("ha-card");
    const iconBox = root.querySelector(".icon");
    // Tap, hold, double tap
    let holdTimer = null, held = false, lastTap = 0, tapTimer = null, fromIcon = false;
    const down = (e) => {
      fromIcon = iconBox.contains(e.composedPath ? e.composedPath()[0] : e.target);
      held = false;
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => { held = true; this._act("hold_action"); }, 500);
    };
    const up = () => {
      clearTimeout(holdTimer);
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
    card.addEventListener("pointerdown", down);
    card.addEventListener("pointerup", up);
    card.addEventListener("pointercancel", () => clearTimeout(holdTimer));
    card.addEventListener("pointerleave", () => clearTimeout(holdTimer));
    card.addEventListener("contextmenu", (e) => e.preventDefault());
    this._render();
  }
  _color(c) {
    if (!c) return "var(--state-icon-color, var(--paper-item-icon-color))";
    if (CSS_COLOR.test(c)) return c;
    return `var(--${c}-color, ${c})`;
  }
  _anim(name) { return ANIMS[(name || "").toLowerCase()] || "none"; }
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
    root.querySelector(".wrap").classList.toggle("v", !!c.vertical);
    // Icon: template/fixed icon, otherwise the entity's own (state-dependent) icon
    const box = root.querySelector(".icon");
    const ic = root.querySelector("ha-icon");
    const sic = root.querySelector("ha-state-icon");
    const iconName = v.icon || "";
    const useState = !iconName && !!st;
    box.hidden = c.icon_type === "none" || (!iconName && !st);
    const shape = c.icon_background ? Math.max(size + 12, 36) : size;
    box.style.width = box.style.height = `${shape}px`;
    box.style.background = c.icon_background ? `color-mix(in srgb, ${col} 20%, transparent)` : "none";
    ic.hidden = useState; sic.hidden = !useState;
    const el = useState ? sic : ic;
    if (useState) { sic.hass = this._hass; sic.stateObj = st; } else { ic.icon = iconName; }
    el.style.color = col;
    el.style.setProperty("--mdc-icon-size", `${size}px`);
    el.style.animation = this._anim(v.icon_animation);
    // Texts
    const prim = c.primary !== undefined ? (v.primary || "") : this._info(c.primary_info, st);
    const sec = c.secondary !== undefined ? (v.secondary || "") : this._info(c.secondary_info, st);
    root.querySelector(".p").textContent = prim;
    const s = root.querySelector(".s");
    s.textContent = sec;
    s.classList.toggle("ml", !!c.multiline_secondary);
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
      this._hass.callService("homeassistant", "toggle", { entity_id: c.entity });
    } else if ((a.action === "perform-action" || a.action === "call-service") && (a.perform_action || a.service)) {
      const [domain, service] = (a.perform_action || a.service).split(".");
      this._hass.callService(domain, service, a.data || a.service_data || {}, a.target);
    }
  }
}
// ---- Visual editor (ha-form). Template fields are plain text boxes; the YAML view still covers everything. ----
const isTpl = (v) => typeof v === "string" && v.includes("{");
const I18N = {
  en: {
    entity: "Entity", name: "Name", icon: "Icon", color: "Color",
    primary_info: "Primary line (from entity)", secondary_info: "Secondary line (from entity)",
    primary: "Primary line template", secondary: "Secondary line template", multiline_secondary: "Secondary line may wrap",
    layout: "Layout", icon_size: "Icon size (px)", icon_background: "Colored icon background", hide_icon: "Hide icon",
    transparent: "Transparent (no border or background)", background: "Card background (template or color)",
    icon_animation: "Icon animation", card_animation: "Card animation",
    tap_action: "Tap action", hold_action: "Hold action", double_tap_action: "Double tap action", icon_tap_action: "Icon tap action",
    h_icon: "mdi:… or a Jinja template ({{ … }}); empty = the entity's own icon",
    h_color: "HA color name, #hex or a Jinja template",
    h_primary: "If set, this wins over “Primary line (from entity)”",
    h_secondary: "If set, this wins over “Secondary line (from entity)”",
    h_background: "e.g. rgba(229, 57, 53, 0.25), a color name or a template; empty = theme background",
    h_icon_animation: "Pick one, or a template returning spin / shake / pulse / glow / breathe / blink",
    h_card_animation: "Pick one, or a template",
    s_texts: "Texts", s_look: "Appearance", s_actions: "Actions",
    o_none: "None", o_name: "Name", o_state: "State", o_last_changed: "Last changed", o_last_updated: "Last updated",
    o_vertical: "Vertical", o_horizontal: "Horizontal",
  },
  hu: {
    entity: "Entitás", name: "Név", icon: "Ikon", color: "Szín",
    primary_info: "Első sor (entitásból)", secondary_info: "Második sor (entitásból)",
    primary: "Első sor sablon", secondary: "Második sor sablon", multiline_secondary: "A második sor tördelhető",
    layout: "Elrendezés", icon_size: "Ikonméret (px)", icon_background: "Színes ikonháttér", hide_icon: "Ikon nélkül",
    transparent: "Átlátszó (keret és háttér nélkül)", background: "Kártyaháttér (sablon vagy szín)",
    icon_animation: "Ikonanimáció", card_animation: "Kártyaanimáció",
    tap_action: "Koppintás", hold_action: "Hosszú nyomás", double_tap_action: "Dupla koppintás", icon_tap_action: "Koppintás az ikonra",
    h_icon: "mdi:… vagy Jinja-sablon ({{ … }}); üresen az entitás saját ikonja",
    h_color: "HA-színnév, #hex vagy Jinja-sablon",
    h_primary: "Ha kitöltöd, ez az erősebb az „Első sor (entitásból)” beállításnál",
    h_secondary: "Ha kitöltöd, ez az erősebb a „Második sor (entitásból)” beállításnál",
    h_background: "Pl. rgba(229, 57, 53, 0.25), színnév vagy sablon; üresen a téma háttere",
    h_icon_animation: "Választható, vagy sablon, ami spin / shake / pulse / glow / breathe / blink értéket ad",
    h_card_animation: "Választható, vagy sablon",
    s_texts: "Szövegek", s_look: "Megjelenés", s_actions: "Műveletek",
    o_none: "Nincs", o_name: "Név", o_state: "Állapot", o_last_changed: "Utolsó változás", o_last_updated: "Utolsó frissítés",
    o_vertical: "Álló", o_horizontal: "Fekvő",
  },
};
const lang = (hass) => {
  const l = (hass && (hass.locale?.language || hass.language)) || localStorage.getItem("selectedLanguage")?.replace(/"/g, "") || navigator.language || "en";
  return String(l).toLowerCase().startsWith("hu") ? "hu" : "en";
};
const tr = (hass, key) => I18N[lang(hass)][key] ?? I18N.en[key] ?? key;
const ACTIONS = ["more-info", "toggle", "navigate", "url", "perform-action", "none"];
// Form fields <-> card keys (layout <-> vertical, hide_icon <-> icon_type, color <-> icon_color)
function cfgToForm(c) {
  const d = { ...c };
  d.layout = c.layout || (c.vertical === false ? "horizontal" : "vertical");
  if (d.color === undefined && c.icon_color !== undefined) d.color = c.icon_color;
  d.hide_icon = c.icon_type === "none";
  return d;
}
function edSchema(d, hass) {
  const t = (k) => tr(hass, k);
  const INFO_OPTS = ["none", "name", "state", "last-changed", "last-updated"].map((v) => ({ value: v, label: t("o_" + v.replace("-", "_")) }));
  const ANIM_OPTS = [{ value: "", label: t("o_none") }, ...Object.keys(ANIMS).map((a) => ({ value: a, label: a }))];
  const tplOr = (name, sel) => (isTpl(d[name]) ? { name, selector: { text: { multiline: true } } } : { name, selector: sel });
  const anim = (name) => (isTpl(d[name]) ? { name, selector: { text: { multiline: true } } }
    : { name, selector: { select: { mode: "dropdown", custom_value: true, options: ANIM_OPTS } } });
  const act = (name, def) => ({ name, selector: { ui_action: { actions: ACTIONS, default_action: def } } });
  return [
    { name: "entity", selector: { entity: {} } },
    { name: "", type: "grid", schema: [
      { ...tplOr("icon", { icon: {} }), context: { icon_entity: "entity" } },
      tplOr("color", { ui_color: {} }),
    ] },
    { name: "name", selector: { text: {} } },
    { name: "texts", type: "expandable", flatten: true, title: t("s_texts"), icon: "mdi:text-short", schema: [
      { name: "", type: "grid", schema: [
        { name: "primary_info", selector: { select: { mode: "dropdown", options: INFO_OPTS } } },
        { name: "secondary_info", selector: { select: { mode: "dropdown", options: INFO_OPTS } } },
      ] },
      { name: "primary", selector: { text: { multiline: true } } },
      { name: "secondary", selector: { text: { multiline: true } } },
      { name: "multiline_secondary", selector: { boolean: {} } },
    ] },
    { name: "look", type: "expandable", flatten: true, title: t("s_look"), icon: "mdi:palette", schema: [
      { name: "", type: "grid", schema: [
        { name: "layout", selector: { select: { mode: "dropdown", options: [
          { value: "vertical", label: t("o_vertical") }, { value: "horizontal", label: t("o_horizontal") }] } } },
        { name: "icon_size", selector: { number: { min: 12, max: 96, step: 1, mode: "box", unit_of_measurement: "px" } } },
      ] },
      { name: "", type: "grid", schema: [
        { name: "icon_background", selector: { boolean: {} } },
        { name: "hide_icon", selector: { boolean: {} } },
        { name: "transparent", selector: { boolean: {} } },
      ] },
      { name: "background", selector: { text: { multiline: isTpl(d.background) } } },
      { name: "", type: "grid", schema: [anim("icon_animation"), anim("card_animation")] },
    ] },
    { name: "actions", type: "expandable", flatten: true, title: t("s_actions"), icon: "mdi:gesture-tap", schema: [
      act("tap_action", "more-info"), act("hold_action", "more-info"),
      act("double_tap_action", "none"), act("icon_tap_action", "none"),
    ] },
  ];
}
class EbTemplateCardEditor extends HTMLElement {
  setConfig(config) { this._config = { ...config }; this._draw(); }
  set hass(hass) { this._hass = hass; if (this._form) this._form.hass = hass; }
  _draw() {
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => tr(this._hass, s.name);
      this._form.computeHelper = (s) => I18N[lang(this._hass)]["h_" + s.name];
      this._form.addEventListener("value-changed", (e) => this._changed(e));
      this.appendChild(this._form);
    }
    const d = cfgToForm(this._config);
    this._form.hass = this._hass;
    this._form.data = d;
    const sc = edSchema(d, this._hass), key = JSON.stringify(sc);
    if (key !== this._schemaKey) { this._schemaKey = key; this._form.schema = sc; } // do not re-render while typing
  }
  _changed(ev) {
    ev.stopPropagation();
    const old = cfgToForm(this._config), nd = ev.detail.value || {};
    const c = { ...this._config };
    const empty = (v) => v === undefined || v === null || v === "";
    const keys = new Set([...Object.keys(old), ...Object.keys(nd)]);
    for (const k of keys) {
      if (JSON.stringify(old[k]) === JSON.stringify(nd[k])) continue; // write back only the fields actually changed
      const v = nd[k];
      if (k === "layout") { delete c.vertical; c.layout = v || "vertical"; continue; }
      if (k === "hide_icon") { if (v) c.icon_type = "none"; else delete c.icon_type; continue; }
      if (k === "color") delete c.icon_color;
      if (empty(v) || v === false || (k.endsWith("_info") && v === "none" && c[k] === undefined)) delete c[k];
      else c[k] = v;
    }
    if (c.icon_size !== undefined && !Number(c.icon_size)) delete c.icon_size;
    this._config = c;
    this._draw();
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: c }, bubbles: true, composed: true }));
  }
}
if (!customElements.get("eb-template-card-editor")) customElements.define("eb-template-card-editor", EbTemplateCardEditor);
EbTemplateCard.getConfigElement = async function () {
  // ha-form and its selectors (entity, icon, action) are lazy-loaded: the built-in tile editor pulls them in.
  if (!customElements.get("ha-form") || !customElements.get("hui-action-editor")) {
    try {
      const helpers = await window.loadCardHelpers();
      const tile = await helpers.createCardElement({ type: "tile", entity: "sun.sun" });
      if (tile && tile.constructor.getConfigElement) await tile.constructor.getConfigElement();
    } catch (e) { console.warn("eb-template-card: editor preload", e); }
  }
  return document.createElement("eb-template-card-editor");
};
EbTemplateCard.getStubConfig = function (hass) {
  const ent = Object.keys(hass.states).find((e) => e.startsWith("sensor.")) || "";
  return { entity: ent, primary_info: "name", secondary_info: "state" };
};
if (!customElements.get("eb-template-card")) customElements.define("eb-template-card", EbTemplateCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "eb-template-card", name: "EB template card", preview: true, description: lang() === "hu" ? "Ikon, szín, szöveg, háttér és animáció Jinja-sablonból vagy az entitás állapotából" : "Icon, color, text, background and animation from Jinja templates or entity state" });
