<p align="center"><img src="docs/images/logo.svg" alt="EB template card logo" width="128"></p>

# EB template card

A dependency-free Home Assistant dashboard card and view badge. Icon, color, texts, background and animation come from Jinja templates or from the entity's state; text style, icon shape, borders and corners are configurable per card. One small JavaScript file, a visual editor, English and Hungarian labels.

- **Card** (`custom:eb-template-card`) — vertical or horizontal, optional borderless mode, templated background and animations, picture or entity picture instead of the icon, a small status badge on the icon, long-term statistics in templates.
- **Badge** (`custom:eb-template-badge`) — a templated view badge that looks like the built-in entity badge.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/overview-dark.png">
  <img src="docs/images/overview-light.png" alt="EB template cards and badges on a sample dashboard">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/style-dark.png">
  <img src="docs/images/style-light.png" alt="Icon shapes, plain icon, border and text style; transparent number cards">
</picture>

*Screenshots from a sample dashboard with made-up data.*

*Magyarul lent / Hungarian below.*

## Installation

**HACS:** HACS → ⋮ → *Custom repositories* → `https://github.com/erblab/eb-template-card`, category **Dashboard** → download *EB template card*. HACS registers the resource for you.

**Manual:** copy `eb-template-card.js` to `/config/www/`, then add a dashboard resource `/local/eb-template-card.js?v=1.7.2` (JavaScript module). Bump `?v=` on every update.

## Editing

Add the card from the card picker (*EB template card*) and use the visual editor: entity, icon, color, name; then the **Texts**, **Text style**, **Icon**, **Card**, **Animation**, **Actions** and **Statistics** sections. Template fields (anything containing `{`) are shown as plain text boxes; everything is also available in YAML. The editor follows the Home Assistant language: English and Hungarian labels are built in; for other languages the common fields use Home Assistant's own translations and the rest is shown in English.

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
| `icon_background` | colored icon background |
| `icon_type` | `icon` (default), `entity-picture` (the entity's picture, e.g. a person photo, in a round frame) or `none` (hide the icon) |
| `picture` | templatable image URL shown instead of the icon |
| `badge_icon`, `badge_color` | templatable small badge on the icon (e.g. a person's home state); color default: primary |
| `primary_font_size`, `secondary_font_size` | px; default 14 / 12 |
| `primary_color`, `secondary_color` | templatable text color; default: theme |
| `primary_bold`, `primary_italic`, `secondary_bold`, `secondary_italic` | `true` / `false` |
| `text_align` | `left`, `center` or `right`; default: centered when vertical, left when horizontal |
| `decimal_comma` | show decimal numbers in the texts with a comma (22.5 → 22,5) — see the note below |
| `icon_shape` | `circle` (default), `rounded` or `square`; applies to the icon background and the picture |
| `icon_background_color` | templatable icon background color; turns the icon background on (default: the icon color, faded) |
| `border_color` | templatable card border color (at least 1 px) |
| `border_radius` | px; `0` = square corners; default: theme |
| `icon_color` | alias of `color` |
| `transparent` | no background, border or shadow |
| `multiline_secondary` | the secondary line may wrap (`\n` too) |
| `tap_action`, `hold_action`, `double_tap_action`, `icon_tap_action` | `navigate`, `more-info`, `toggle`, `perform-action` (`call-service`), `url`, `none`; `confirmation` supported. Default: tap and hold = more-info. `toggle` on a lock unlocks it if locked, otherwise locks it |
| `statistics` | long-term statistics for the templates, see below |

The built-in `visibility` and `grid_options` work as usual. Templates are rendered by Home Assistant itself (`render_template` subscription) and update live.

Colors everywhere: a Home Assistant color name (`red`, `amber`, `primary`…), `#hex` (`#RRGGBBAA` for transparency), `rgb()` / `rgba()`, `hsl()` or `var(--x)` — or a template returning one of these.

**`decimal_comma` and numbers:** Home Assistant turns a template that returns only a number into a number, so `{{ '%.2f' | format(x) }}` arrives as `4.2`, not `4.20`. For fixed decimals, keep the formatting in the template: `{{ '%.2f' | format(x) | replace('.', ',') }}`. `decimal_comma` is handy when the number is part of a longer text (`3.14 kWh` → `3,14 kWh`).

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
| `label_color`, `content_color` | templatable text colors; default: theme |
| `label_bold`, `label_italic`, `content_bold`, `content_italic` | `true` / `false` |
| `background`, `border_color` | templatable badge background and border color |
| `icon_shape` | shape of a picture: `circle` (default), `rounded`, `square` |
| `decimal_comma` | as on the card |
| `tap_action`, `hold_action`, `double_tap_action` | as on the card |

It looks like the built-in entity badge and follows the same theme variables. The built-in `visibility` option works.

## Background & acknowledgements

EB template card started as a small personal project for one home's dashboards. Its ideas owe a lot to some excellent community projects, each worth a look on its own:

- [Mushroom](https://github.com/piitaya/lovelace-mushroom) by piitaya — the template card and badge whose clean look set the bar for template-driven cards;
- [card-mod](https://github.com/thomasloven/lovelace-card-mod) by thomasloven — the long-standing way to style any card;
- [Bubble Card](https://github.com/Clooos/Bubble-Card) by Clooos — a showcase of how far custom dashboard design can go.

The code here is written from scratch and is not derived from these projects; a few option names (`primary`, `secondary`, `icon_color`, `badge_icon`…) simply follow familiar conventions.

## Tests

`node test/run.mjs` runs the tests in a headless Chromium-based browser (Chrome, Chromium, Brave or Edge); no packages are needed. `node test/run.mjs --serve` serves the test page and a small demo page for any browser.

## Status & support

Built for personal use and shared **as is**, without warranty — use it at your own risk (see [LICENSE](LICENSE)). Maintenance is limited to bug fixes, security fixes and compatibility with new Home Assistant releases. **Feature requests are not accepted.** Bug reports are welcome as GitHub issues — please include your Home Assistant version and the card's YAML.

---

## Magyarul

Függőség nélküli Home Assistant dashboard-kártya és jelvény: Jinja-sablonokból vagy az entitás állapotából rajzol ikont, színt, szöveget, hátteret és animációt; a szövegstílus, az ikonalak, a keret és a sarkok kártyánként állíthatók. Egyetlen kis fájl, vizuális szerkesztővel. Ugyanez a fájl ad egy sablonos jelvényt is (`custom:eb-template-badge`).

**Telepítés:** HACS → ⋮ → *Egyéni tárolók* → `https://github.com/erblab/eb-template-card`, kategória **Dashboard**. Kézzel: a fájl a `/config/www/` mappába, erőforrás `/local/eb-template-card.js?v=1.7.2` (JavaScript-modul), frissítéskor a `?v=` értékét növelni kell.

**Statisztika (v1.6.0):** a `statistics` kulccsal a kártya maga kéri le a hosszú távú statisztikát (időszak: `day`/`week`/`month`/`year`, típus: `change`/`max`/`min`/`mean`, `offset`), és a sablonokban `{{ stats.<név> }}` néven adja; 5 percenként frissül. Tizedesvesszőhöz: `{{ '%.2f' | format(stats.ma) | replace('.', ',') }}`.

**Szövegstílus és megjelenés (v1.7.0):** soronkénti szín, félkövér, dőlt, igazítás (`primary_color`, `primary_bold`, `text_align`…), tizedesvessző (`decimal_comma`), ikonalak (`icon_shape`: kör / lekerekített / négyzet), ikonháttér-szín, keretszín, sarok-lekerekítés (`border_radius`); a jelvényen címke- és tartalomszín, háttér, keret. Átlátszó szín: `#RRGGBBAA` vagy `rgba()`. A csak számot adó sablont a Home Assistant számmá alakítja (4.20 → 4.2), ezért fix tizedesjegyhez a formázás a sablonban marad.

**Szerkesztés:** a kártyaválasztóban „EB template card”; a szerkesztő a HA nyelvét követi (magyar és angol saját felirattal, más nyelven az általános mezők a HA fordításából). A sablonmezők szövegdobozként jelennek meg; minden a YAML-nézetben is elérhető. A beállítások leírása a fenti táblázatban.

**Háttér és támogatás:** saját célra készült, a Mushroom, a card-mod és a Bubble Card ötletei nyomán, saját kóddal. „Ahogy van”, garancia nélkül, saját felelősségre. Karbantartás: hibajavítás, biztonsági javítás, Home Assistant-kompatibilitás; funkciókérést nem fogadunk.

## License

MIT — see [LICENSE](LICENSE). Changes: [CHANGELOG.md](CHANGELOG.md).

Developed with AI assistance (Claude).
