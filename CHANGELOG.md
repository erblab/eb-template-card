# Changelog

## 1.7.2 — 2026-12-24
- Fix: only a real primary press starts an action. Right and middle clicks, ctrl+click on a Mac, a button pressed elsewhere and released on the card, and a cancelled touch no longer do.
- Fix: a template whose result is `None` is empty (it showed “null”, or hid the entity's own icon); a result like `21.5, 22` keeps its space.
- Fix: a late result of the previous template can no longer overwrite the text after editing.
- Fix: the badge's default icon color follows the built-in entity badge for sensors and other entities without a state color (whole numbers looked “active”, decimal numbers and timestamps had no color); battery level, device class and group colors too.
- Fix: a text given as a number (`primary: 42`) is shown.
- Fix: `toggle` works on locks (unlock if locked, otherwise lock).
- Fixed texts and icons appear as soon as the card is attached, not at the next state change.
- Performance: a card is redrawn only when its own entity, its templates or the language / registry data change, not on every state change in Home Assistant.
- Tests that run in a real browser, without packages: `node test/run.mjs`.

## 1.7.1 — 2026-12-22
- No functional change; existing cards and badges work exactly as before.
- README: logo, screenshots, background & acknowledgements, status & support.
- Bug reports are open on GitHub (issue form); HACS validation runs on every push.

## 1.7.0 — 2026-12-22
- Text style per line: `primary_color` / `secondary_color` (templatable; default: theme), `primary_bold` / `primary_italic`, `secondary_bold` / `secondary_italic`, `text_align` (left / center / right).
- `decimal_comma`: decimal numbers in the texts are shown with a comma (22.5 → 22,5); version numbers and IP addresses are left alone. Note: Home Assistant turns a template that returns only a number into a number (4.20 → 4.2), so fixed decimals still belong in the template.
- Icon: `icon_shape` (circle / rounded / square), `icon_background_color` (templatable; turns the icon background on).
- Card: `border_color` (templatable, at least 1 px even if the theme hides borders), `border_radius` (px; 0 = square corners).
- Badge: `label_color` / `content_color`, `label_bold` / `label_italic`, `content_bold` / `content_italic`, `background`, `border_color`, `icon_shape` (for a picture), `decimal_comma`.
- Fix: an icon without a background or picture is no longer clipped to a circle (square icons and the shake / glow animations are no longer cut off).
- Editor regrouped: Texts, Text style, Icon, Card (Badge), Animation, Actions, Statistics; switches on their own rows (no wrapping in narrow windows). For languages other than English and Hungarian, the common fields use Home Assistant's own translations. The card picker default is a horizontal card with an icon background.
- All new options are optional; existing cards look exactly as before.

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
