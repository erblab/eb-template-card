# EB template card

A dependency-free Home Assistant dashboard card that renders icon, color, text, background and animation from Jinja templates or from entity state. It covers the common uses of the Mushroom template and entity cards and of card-mod (borderless cards, templated background, animations) — in a single small file, with a visual editor.

*Magyarul lent / Hungarian below.*

## Installation

**HACS:** HACS → ⋮ → *Custom repositories* → `https://github.com/erblab/eb-template-card`, category **Dashboard** → download *EB template card*. HACS registers the resource for you.

**Manual:** copy `eb-template-card.js` to `/config/www/`, then add a dashboard resource `/local/eb-template-card.js?v=1.4.0` (JavaScript module). Bump `?v=` on every update.

## Editing

Add the card from the card picker (*EB template card*) and use the visual editor: entity, icon, color, name; **Texts**, **Appearance** and **Actions** sections. Template fields (anything containing `{`) are shown as plain text boxes; everything is also available in YAML. The editor follows the Home Assistant language (English and Hungarian).

## Example

```yaml
type: custom:eb-template-card
entity: sensor.living_room_temperature
icon: >
  {% set t = states(entity) | float(0) %}
  {{ 'mdi:thermometer-low' if t < 20 else 'mdi:thermometer-high' if t > 25 else 'mdi:thermometer' }}
color: >
  {% set t = states(entity) | float(0) %}
  {{ 'blue' if t < 20 else 'amber' if t < 25 else 'red' }}
secondary_info: state
icon_size: 42
tap_action:
  action: more-info
```

Alert-style card with a templated background and animation:

```yaml
type: custom:eb-template-card
entity: binary_sensor.garage_door
icon: mdi:garage-alert
primary: Garage door is open
secondary: Tap to silence the alarm
color: red
background: "{{ 'rgba(229, 57, 53, 0.25)' if is_state(entity, 'on') else '' }}"
icon_animation: "{{ 'shake' if is_state(entity, 'on') else '' }}"
icon_background: true
grid_options:
  columns: full
```

## Options

| Key | Description |
|---|---|
| `entity` | entity; available as `entity` in templates, target of state icon and actions |
| `icon`, `color`, `primary`, `secondary` | templatable; color: HA color name (`var(--<name>-color)`), CSS color or hex |
| `background` | templatable card background |
| `icon_animation`, `card_animation` | templatable: `spin`, `shake`, `pulse`, `glow`, `breathe`, `blink`; empty = off |
| `name`, `primary_info`, `secondary_info` | `name`, `state` (formatted, with unit), `last-changed`, `last-updated`, `none`, or an attribute name; a `primary`/`secondary` template wins |
| `vertical` / `layout` | vertical (default) or `horizontal` |
| `icon_size` | px; default 40 vertical, 24 horizontal |
| `icon_background` | round colored icon background (Mushroom-like) |
| `icon_type: none` | hide the icon |
| `icon_color` | legacy (Mushroom) name of `color` |
| `transparent` | no background, border or shadow |
| `multiline_secondary` | the secondary line may wrap (`\n` too) |
| `tap_action`, `hold_action`, `double_tap_action`, `icon_tap_action` | `navigate`, `more-info`, `toggle`, `perform-action` (`call-service`), `url`, `none`; `confirmation` supported. Default: tap and hold = more-info |

The built-in `visibility` and `grid_options` work as usual. Templates are rendered by Home Assistant (`render_template` subscription), exactly like Mushroom does.

### Migrating from Mushroom

Template card: `icon`, `icon_color`, `primary`, `secondary`, actions, `grid_options`, `visibility` carry over as-is; set `vertical: true` explicitly if needed (Mushroom defaults to horizontal). card-mod `--tile-icon-size: 42px` → `icon_size: 42`; card-mod background/animation → `background` / `*_animation`. Entity card: `primary_info`, `secondary_info`, `name`, `layout`, `icon_type` use the same names; a border-removing card-mod → `transparent: true`.

---

## Magyarul

Függőség nélküli Home Assistant dashboard-kártya: Jinja-sablonokból vagy az entitás állapotából rajzol ikont, színt, szöveget, hátteret és animációt. A Mushroom template és entity kártya, valamint a card-mod gyakori használatainak (keret-eltüntetés, sablonos háttér, animációk) kiváltására készült, vizuális szerkesztővel.

**Telepítés:** HACS → ⋮ → *Egyéni tárolók* → `https://github.com/erblab/eb-template-card`, kategória **Dashboard**. Kézzel: a fájl a `/config/www/` mappába, erőforrás `/local/eb-template-card.js?v=1.4.0` (JavaScript-modul), frissítéskor a `?v=` értékét növelni kell.

**Szerkesztés:** a kártyaválasztóban „EB template card”; a szerkesztő a HA nyelvét követi (magyar vagy angol). A sablonmezők szövegdobozként jelennek meg; minden a YAML-nézetben is elérhető. A beállítások leírása a fenti táblázatban.

## License

MIT — see [LICENSE](LICENSE). Changes: [CHANGELOG.md](CHANGELOG.md).
