# EB template card

A dependency-free Home Assistant dashboard card (and view badge) that renders icon, color, text, background and animation from Jinja templates or from entity state. It covers the common uses of the Mushroom template and entity cards and of card-mod (borderless cards, templated background, animations) — in a single small file, with a visual editor. The same file adds `custom:eb-template-badge`, a templated view badge that replaces the Mushroom template badge.

*Magyarul lent / Hungarian below.*

## Installation

**HACS:** HACS → ⋮ → *Custom repositories* → `https://github.com/erblab/eb-template-card`, category **Dashboard** → download *EB template card*. HACS registers the resource for you.

**Manual:** copy `eb-template-card.js` to `/config/www/`, then add a dashboard resource `/local/eb-template-card.js?v=1.6.0` (JavaScript module). Bump `?v=` on every update.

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
| `icon_type` | `icon` (default), `entity-picture` (the entity's picture, e.g. a person photo, in a round frame) or `none` (hide the icon) |
| `picture` | templatable image URL shown instead of the icon |
| `badge_icon`, `badge_color` | templatable small badge on the icon (e.g. a person's home state); color default: primary |
| `primary_font_size`, `secondary_font_size` | px; default 14 / 12 |
| `icon_color` | legacy (Mushroom) name of `color` |
| `transparent` | no background, border or shadow |
| `multiline_secondary` | the secondary line may wrap (`\n` too) |
| `tap_action`, `hold_action`, `double_tap_action`, `icon_tap_action` | `navigate`, `more-info`, `toggle`, `perform-action` (`call-service`), `url`, `none`; `confirmation` supported. Default: tap and hold = more-info |
| `statistics` | long-term statistics for the templates, see below |

The built-in `visibility` and `grid_options` work as usual. Templates are rendered by Home Assistant (`render_template` subscription), exactly like Mushroom does.

## Long-term statistics

Jinja templates cannot read the recorder's long-term statistics, so the card fetches them itself and passes them to every template as `stats`. Example: today's energy use as a centered number, like a borderless statistic card without its header:

```yaml
type: custom:eb-template-card
entity: sensor.energy_total
statistics:
  today:
    entity: sensor.energy_total   # or statistic_id; default: the card's entity
    period: day                   # day | week | month | year (calendar period)
    stat_type: change             # change (default) | max | min | mean
icon_type: none
transparent: true
primary: "{{ '%.2f' | format(stats.today) if stats.today is number else '?' }}"
secondary: kWh
primary_font_size: 20
secondary_font_size: 14
```

- `offset` shifts the period (e.g. `offset: -1` with `period: month` = last month). Short form: `today: sensor.energy_total` (daily change).
- `stats.<name>` is a number, or `none` while there is no data. Statistics are fetched on load, every 5 minutes and when the connection is restored (they are compiled hourly anyway); on a transient error the last value is kept.
- Works on the badge too. Without `statistics` nothing is fetched.

## Badge

```yaml
type: custom:eb-template-badge
entity: lock.front_door
label_info: name
color: "{{ 'green' if is_state(entity, 'locked') else 'red' }}"
animation: "{{ '' if is_state(entity, 'locked') else 'blink' }}"
```

| Key | Description |
|---|---|
| `entity` | entity; template variable, state icon, target of actions |
| `icon`, `color`, `label`, `content`, `picture` | templatable; the color tints the icon (default: the entity's state color, as on the built-in badge) |
| `animation`, `icon_animation` | templatable; whole badge / icon only: `spin`, `shake`, `pulse`, `glow`, `breathe`, `blink` |
| `name`, `label_info`, `content_info` | as `*_info` on the card; default: no label, content = state; a `label`/`content` template wins |
| `icon_type` | `icon`, `entity-picture` or `none` |
| `tap_action`, `hold_action`, `double_tap_action` | as on the card |

It looks like the built-in entity badge and follows the same theme variables. The built-in `visibility` option works.

### Migrating from Mushroom

Template card: `icon`, `icon_color`, `primary`, `secondary`, actions, `grid_options`, `visibility` carry over as-is; set `vertical: true` explicitly if needed (Mushroom defaults to horizontal). card-mod `--tile-icon-size: 42px` → `icon_size: 42`; card-mod background/animation → `background` / `*_animation`. Entity card: `primary_info`, `secondary_info`, `name`, `layout`, `icon_type` use the same names; a border-removing card-mod → `transparent: true`. Person card: `icon_type: entity-picture`, and for the home/away mark `badge_icon: "{{ 'mdi:home' if is_state(entity, 'home') else 'mdi:home-export-outline' }}"` with `badge_color`. Template card `badge_icon` / `badge_color` carry over as-is. card-mod `--card-primary-font-size` → `primary_font_size`. Template badge: `icon`, `color`, `label`, `content`, `picture`, `entity` and actions carry over as-is; a blinking card-mod on an entity badge → `eb-template-badge` with `animation: blink`.

---

## Magyarul

Függőség nélküli Home Assistant dashboard-kártya: Jinja-sablonokból vagy az entitás állapotából rajzol ikont, színt, szöveget, hátteret és animációt. A Mushroom template és entity kártya, valamint a card-mod gyakori használatainak (keret-eltüntetés, sablonos háttér, animációk) kiváltására készült, vizuális szerkesztővel. Ugyanez a fájl ad egy sablonos jelvényt is (`custom:eb-template-badge`), a Mushroom template badge helyett.

**Telepítés:** HACS → ⋮ → *Egyéni tárolók* → `https://github.com/erblab/eb-template-card`, kategória **Dashboard**. Kézzel: a fájl a `/config/www/` mappába, erőforrás `/local/eb-template-card.js?v=1.6.0` (JavaScript-modul), frissítéskor a `?v=` értékét növelni kell.

**Statisztika (v1.6.0):** a `statistics` kulccsal a kártya maga kéri le a hosszú távú statisztikát (időszak: `day`/`week`/`month`/`year`, típus: `change`/`max`/`min`/`mean`, `offset`), és a sablonokban `{{ stats.<név> }}` néven adja; 5 percenként frissül. Tizedesvesszőhöz: `{{ '%.2f' | format(stats.ma) | replace('.', ',') }}`.

**Szerkesztés:** a kártyaválasztóban „EB template card”; a szerkesztő a HA nyelvét követi (magyar vagy angol). A sablonmezők szövegdobozként jelennek meg; minden a YAML-nézetben is elérhető. A beállítások leírása a fenti táblázatban.

## License

MIT — see [LICENSE](LICENSE). Changes: [CHANGELOG.md](CHANGELOG.md).
