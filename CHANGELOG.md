# Changelog

## 1.6.0 — 2026-12-22
- Long-term statistics in templates (optional): `statistics: { <name>: { entity | statistic_id, period, stat_type, offset } }` fetches recorder statistics (`recorder/statistic_during_period`, calendar period day / week / month / year; change, max, min or mean) and passes them to every template as `stats.<name>` (a number, `none` without data). Refreshed on load, every 5 minutes and on reconnect; the last value is kept on a transient error. Works on the card and the badge.
- Editor: “Statistics” section with a YAML field.
- Cards without `statistics` behave exactly as before.

## 1.5.1 — 2026-12-21
- Vertical card without an icon: text centered, compact padding (table-like cells in stacks).
- Unavailable entity: grey icon with an orange "?" badge, as Mushroom shows it (unless `badge_icon` or `color` is set).

## 1.5.0 — 2026-12-21
- New view badge `custom:eb-template-badge`: templatable icon, color, label, content, picture, badge and icon animation; `label_info` / `content_info` from the entity; actions; visual editor; looks like the built-in entity badge.
- Card: `icon_type: entity-picture` (entity picture in a round frame) and templatable `picture`.
- Card: `primary_font_size`, `secondary_font_size`.
- Card: templatable `badge_icon` / `badge_color` — a small badge on the icon (Mushroom-compatible names).
- Badge: without a color, the icon follows the entity's state color, like the built-in entity badge.
- Editor: the “Hide icon” switch became an “Icon type” choice (icon / entity picture / no icon); picture, icon badge and font size fields.
- Card and badge share one code base (template subscriptions, actions).

## 1.4.0 — 2026-12-21
- First public release.
- Visual editor in English and Hungarian, following the Home Assistant language; card picker description localized.
- Code comments and messages in English.

## 1.3.0 — 2026-12-21
- Visual editor (`ha-form`): entity, icon picker, color picker, name; Texts (primary/secondary line from entity, template text boxes, wrapping), Appearance (layout, icon size, icon background, hide icon, transparent, background, animations), Actions (tap, hold, double tap, icon tap).
- Templated icon/color/animation fields become text boxes; the editor writes back only the fields actually changed (`vertical` → `layout`, `icon_color` → `color` only when edited).
- Card picker: live preview, default config with the first sensor (name + state).

## 1.2.0 — 2026-12-21
- Entity-based display: `name`, `primary_info`, `secondary_info` (name, state, last-changed, last-updated, attribute) — replaces the Mushroom entity card.
- The entity's own state icon when no icon is set; `icon_type: none`, `icon_background`.
- `transparent`, `layout`, `multiline_secondary`.
- Actions: `hold_action`, `double_tap_action`, `icon_tap_action`, `url`, `confirmation`.

## 1.1.0 — 2026-12-21
- Templatable `background`, `icon_animation`, `card_animation` (spin, shake, pulse, glow, breathe, blink).
- `toggle` and `perform-action` (`call-service`) actions.

## 1.0.0 — 2026-12-21
- First version: templatable icon, color, primary and secondary line; icon size; vertical/horizontal layout; navigate and more-info.
