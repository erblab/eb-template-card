// A minimal stand-in for Home Assistant: states, template subscriptions, statistics and recorded service calls.
export function entity(entity_id, state, attributes = {}, changed = new Date().toISOString()) {
  return { entity_id, state, attributes, last_changed: changed, last_updated: changed };
}

export class FakeHA {
  constructor(...entities) {
    this.subs = []; // { template, cb, active, fail }
    this.calls = [];
    this.statistics = {};
    this.failing = new Set(); // templates whose subscription is refused
    const states = Object.fromEntries(entities.map((e) => [e.entity_id, e]));
    this.hass = {
      states, language: "en", locale: { language: "en" }, entities: {}, devices: {}, areas: {}, floors: {}, config: {},
      localize: () => "", hassUrl: (p) => p,
      formatEntityState: (st) => `${st.state}${st.attributes.unit_of_measurement ? " " + st.attributes.unit_of_measurement : ""}`,
      formatEntityName: (st) => st.attributes.friendly_name || st.entity_id,
      callService: (...a) => { this.calls.push(a); return Promise.resolve(); },
      callWS: async (msg) => ({ [msg.types[0]]: this.statistics[msg.statistic_id] ?? null }),
      connection: {
        addEventListener() {}, removeEventListener() {},
        subscribeMessage: (cb, msg) => {
          if (this.failing.has(msg.template)) return Promise.reject(new Error("template error"));
          const sub = { template: msg.template, variables: msg.variables, cb, active: true };
          this.subs.push(sub);
          return Promise.resolve(() => { sub.active = false; });
        },
      },
    };
  }
  // A new hass object, as Home Assistant hands it out on every change
  update(changes = {}) { this.hass = { ...this.hass, ...changes }; return this.hass; }
  setState(st) { return this.update({ states: { ...this.hass.states, [st.entity_id]: st } }); }
  // Template result, as it arrives over the websocket
  emit(template, result) { for (const s of this.subs) if (s.active && s.template === template) s.cb({ result, listeners: {} }); }
}
