# Changelog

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
