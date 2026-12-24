> This describes the previous look, "Field Cookbook". `design/prototype/` shows that look. The current look is in `design/DESIGN.md`.

# Mom's Kitchen — design spec, "Field Cookbook" look

The product is called **Mom's Kitchen**. It decides what you eat, then helps you cook it or finds a
place nearby. The voice is a warm, practical mom speaking in first person ("I"); in this look she is
the cook who keeps an illustrated field cookbook, and the app is that book.

Inspiration (qualities only): the food pages of adventure-cooking comics and old naturalists'
field guides — careful ink line drawings of a dish with its ingredients labelled, parchment pages,
lamp light against cool stone, a travelling cook's logbook. The look must be ORIGINAL: no
characters, creatures, names, logos, lettering or artwork from any existing series, and no fantasy
props (no swords, monsters, dungeon maps). It is still a calm, familiar phone app.

Anti-references, nothing of which may remain: (1) the earlier hackathon build — cream recipe-card
paper with tomato red, gingham, a handwriting font, Fraunces / Caveat / Nunito, a pot-with-steam
mark; (2) the previous "Jam Jar" draft — peach wall, raspberry jam colour, scalloped top trim
(a radial-gradient strip), dashed jar labels, a jam-jar mark, Young Serif / Instrument Serif / Figtree.

## Tokens (use these exact hex values; no other colours)

| Role | Hex | Use |
|---|---|---|
| parchment | #EADFC2 | screen ground |
| parchment-deep | #DCCDA6 | segmented-control track, quiet fills, number discs |
| page | #F4ECD6 | cards, inputs, tab bar, unselected chips |
| line | #CBB88E | dividers inside a card |
| line-strong | #8A7448 | input, chip and note borders |
| ink | #2A2420 | primary text, card borders, drawings; also the one dark surface (Autopilot card) |
| ink-soft | #5B4E3E | secondary text on parchment/page/parchment-deep (never grey) |
| ember | #B84A14 | the primary button only (white text); caret |
| ember-deep | #8F3A10 | "Buy" / "Ate out" tag text |
| ember-wash | #F1D2B8 | active-tab pill, "Buy" / "Ate out" tag fill |
| stone | #2E4640 | selected chips and segments' accents, small strong fills |
| stone-deep | #223430 | large coloured cards (pick card, top restaurant), link text, active tab |
| gold | #E0A93A | highlight with ink text; switch on; the lantern flame |
| gold-soft | #F3E0A8 | the cook's note background |
| moss | #5C7A3A | positive accent with white text |
| moss-wash | #DDE5C8 | tint behind moss-deep #34491F text ("Have", "Cooked" tags) |
| on-stone text | #F4ECD6 primary, #C9D3C4 secondary | text on stone / stone-deep |
| on-ink text | #F4ECD6 primary, #C9D3C4 secondary | text on the ink surface |
| focus | #2F5D8A | focus ring only |

White (#FFFFFF) text is allowed on ember, stone, stone-deep, moss and ink. Contrast floor: 4.5:1
for text under 24px, 3:1 at 24px+. Never put ember (#B84A14) TEXT on page or parchment (it is
4.4:1); use ember-deep. Secondary text on a coloured surface uses the "on-…" tints, never grey.

## Type

- **Alegreya** (a calligraphic book serif): the wordmark, each screen's `<h1>` (800), section
  headings `<h2>` (700), large dish/restaurant names on a coloured card (800).
  Family string: `Alegreya, Georgia, serif`. `text-wrap: balance`. No letter-spacing.
- **Alegreya Sans**: everything else — body, buttons, chips, labels, numbers, tabs. Loaded weights
  are 400, 500, 700, 800 ONLY: there is no 600 — change every `font-weight: 600` to 700 (labels,
  emphasis) or 500 (running text). Buttons 800. Family string: `'Alegreya Sans', system-ui, sans-serif`.
- **Alegreya italic 500**: only the cook's own voice (the note: reason for a pick, a greeting, a
  one-line summary). `font-family: Alegreya, Georgia, serif; font-style: italic; font-weight: 500;
  font-size: 19px; line-height: 1.3`. Colour ink (on stone-deep: #F4ECD6). One note per screen,
  two at most. Never for controls or data.
- **Alegreya SC** (true small caps): only diagram labels, figure captions and the stamped tags.
  `font-family: 'Alegreya SC', Georgia, serif; font-weight: 700; letter-spacing: 0.04em`. Written in
  normal sentence case in the markup (the font draws the small caps); never `text-transform`.
- Scale: h1 32px/1.1; h2 21px/1.2; large name on a coloured card 30px/1.08; body 16px/1.45;
  small 14px; nothing under 13px (Alegreya Sans has a small x-height: raise any 12px text to 13px,
  13px to 14px, and 15px body to 16px). More space above a heading than below it.
  Widths for fit sums: Alegreya about 0.47em per character, Alegreya Sans 0.46em, Alegreya italic
  0.43em, Alegreya SC 0.52em.

## Shape, depth, signature

- Pages, not pillows. Radii: cards 8px, large coloured cards 10px, buttons 8px, inputs 6px, chips
  8px, segmented track 10px / segment 7px, tags 3px. No fully-rounded pills except the switch.
- Cards are book pages: `1.5px solid #2A2420` border. Shadow (cards and primary button only):
  cards `0 1px 0 rgba(42,36,32,0.06), 0 10px 24px -14px rgba(60,45,20,0.35)`; primary button
  `0 8px 18px -8px rgba(143,58,16,0.5)`. No hard zero-blur offset shadows.
- Signature 1 — page-header double rule: the first child of every screen root, 12px tall. It
  REPLACES the old scalloped trim (the div using `radial-gradient`):
  `<div aria-hidden="true" style="height: 12px; box-sizing: border-box; padding-top: 5px; background: #EADFC2"><div style="height: 7px; box-sizing: border-box; border-top: 3px solid #2A2420; border-bottom: 1px solid #2A2420"></div></div>`
- Signature 2 — the cook's note (a margin note; replaces the dashed jar label):
  `background: #F3E0A8; border: 1px solid #8A7448; border-radius: 4px; padding: 12px 16px`,
  holding one Alegreya italic line. On a stone-deep card the note sits directly on the card, no box.
- Signature 3 — the lantern mark beside the wordmark (Main screen only; replaces the jam-jar mark,
  the svg with three shapes filled #E0A93A / stone / page):
  `<svg aria-hidden="true" width="28" height="30" viewBox="0 0 30 32" fill="none" stroke="#2A2420" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5a4 4 0 0 1 8 0"/><path d="M9 9h12"/><path d="M10 9 8 24h14L20 9"/><path d="M7 28h16"/><path d="M9 24v4M21 24v4"/><path d="M15 21c-2.2 0-3-1.6-3-3 0-2 2-3 3-5.5 1 2.5 3 3.5 3 5.5 0 1.4-.8 3-3 3z" fill="#E0A93A" stroke="#8F3A10" stroke-width="1.5"/></svg>`
- Signature 4 — section headings are ruled like a book: every `<h2>` gets
  `padding-bottom: 4px; border-bottom: 1px solid #2A2420` (adds 5px to its height).
- Signature 5 — stamped tag ("Have", "Buy", "Cooked", "Ate out"): Alegreya SC 700 13px,
  `letter-spacing: 0.04em; padding: 1px 7px; border-radius: 3px; border: 1.5px solid` in the text
  colour. Have / Cooked: text #34491F on #DDE5C8. Buy / Ate out: text #8F3A10 on #F1D2B8.
- Signature 6 — the labelled ink diagram (Dish screen only; described in that screen's task).
- Icons and drawings: authored inline SVG, ink line work, `stroke-width="1.75"` for icons, round
  caps and joins, `currentColor`; fills only in page, gold or ember-wash. No emoji, no unicode
  glyphs as icons.

## Craft rules (from the impeccable craft floor — treat as hard rules)

1. **No kicker / eyebrow labels.** No small uppercase tracked label sitting above a heading or a
   card's content (delete things like "TONIGHT'S PICK", "TOP PICK", "I ALREADY KNOW",
   "YOUR PLAN: FREE"). The heading or the content speaks for itself. A form field's own label
   (sentence case, Alegreya Sans 700 14px, ink-soft, e.g. "Won't eat") is a label, not a kicker, and stays.
2. **No hero-metric tiles** (big number + small caption boxes). Say the fact in a sentence.
3. **No grid of same-size cards as structure.** Lists are one card with divider rows. Never nest
   a card inside a card.
4. No gradient text, no glass/blur, no one-sided coloured border bar on a rounded box.
5. Accent colour is for primary actions, the current selection and state — not decoration.
   One ember primary button per screen; other actions are secondary (card bg, 1.5px ink border)
   or text links.
6. Every control: real `<button>`, `<a href>`, `<input>` + `<label>`; touch target ≥ 44px;
   `aria-pressed` / `aria-current` / `role="switch"` kept as in the current file.
7. Copy is mom's plain speech (the cook who keeps this field cookbook). Controls name their action ("Decide for me", "Cook it", "Eat out",
   "Add", "I made it", "Get directions", "Chip in"). No em dashes; no exclamation marks; no
   "sweetie" in every line — one endearment per screen at most.
8. Keep invented facts out: sample restaurants/meals already in the file stay as they are; the
   price placeholder `[YOUR PRICE]` stays a placeholder.

## Shared building blocks (copy verbatim so all screens match)

### `<helmet>` (identical on every artboard)

```html
<helmet>
<link href="https://fonts.googleapis.com/css2?family=Alegreya:ital,wght@0,500;0,700;0,800;1,500&family=Alegreya+SC:wght@500;700&family=Alegreya+Sans:wght@400;500;700;800&display=swap" rel="stylesheet">
<style>
body{margin:0}
a{color:#223430}a:hover{color:#14211E}
button,input{font-family:inherit}
button{cursor:pointer}
button:hover,a.btn:hover{filter:brightness(0.96)}
button:active,a.btn:active{transform:translateY(1px)}
:focus-visible{outline:3px solid #2F5D8A;outline-offset:2px}
::selection{background:#E0A93A;color:#2A2420}
input{caret-color:#B84A14;accent-color:#B84A14}
::placeholder{color:#5B4E3E;opacity:1}
</style>
</helmet>
```

### Screen root

`font-family: 'Alegreya Sans', system-ui, sans-serif; background: #EADFC2; color: #2A2420;` fixed
`width: 390px` and the frame's fixed pixel height, `box-sizing: border-box`. The double-rule page header first,
then the content column with `padding: 20px 24px 0`.

### Primary button (ember) — an `<a class="btn">` when it navigates, else `<button>`

`display: flex; align-items: center; justify-content: center; gap: 10px; height: 60px; border-radius: 8px; border: 1.5px solid #2A2420; background: #B84A14; color: #FFFFFF; font-weight: 800; font-size: 19px; text-decoration: none; box-shadow: 0 8px 18px -8px rgba(143,58,16,0.5)`

### Secondary button

`height: 52px; border-radius: 8px; border: 1.5px solid #2A2420; background: #F4ECD6; color: #2A2420; font-weight: 800; font-size: 16px; text-decoration: none`

### Chip (toggle)

Off: `height: 44px; padding: 0 16px; border-radius: 8px; border: 1px solid #8A7448; background: #F4ECD6; color: #2A2420; font-size: 15px; font-weight: 700`.
On: border and background `#2E4640`, text `#F4ECD6`.

### Segmented control

Track: `padding: 4px; gap: 4px; background: #DCCDA6; border: 1px solid #8A7448; border-radius: 10px` grid. Segment: `height: 44px; border: 0; border-radius: 7px; font-size: 15px; font-weight: 800; color: #2A2420`; selected segment background `#F4ECD6` with `box-shadow: 0 1px 3px rgba(58,42,31,0.18)` is NOT available per item via holes cheaply, so just switch the background between `#F4ECD6` (selected) and `transparent`.

### Card

`background: #F4ECD6; border: 1.5px solid #2A2420; border-radius: 8px; box-shadow: 0 1px 0 rgba(42,36,32,0.06), 0 10px 24px -14px rgba(60,45,20,0.35)`

### Back link (detail screens)

`<a href="…" style="display: flex; align-items: center; gap: 6px; height: 44px; font-size: 15px; font-weight: 800; color: #2A2420; text-decoration: none; align-self: flex-start">` + chevron SVG + label.

### Tab bar (tab screens: Main, Fridge, Week, You) — last child of the root

```html
<nav aria-label="Tabs" style="position: absolute; left: 0; right: 0; bottom: 0; height: 76px; background: #F4ECD6; border-top: 1.5px solid #2A2420; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr))">
<a href="Main.dc.html" style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 13px; font-weight: 700; color: #5B4E3E; text-decoration: none"><span style="display: flex; width: 52px; height: 30px; border-radius: 6px; align-items: center; justify-content: center"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM2 11h20M9 7c-1-1.5 1-2.5 0-4M15 7c-1-1.5 1-2.5 0-4"/></svg></span>Decide</a>
<a href="Fridge.dc.html" style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 13px; font-weight: 700; color: #5B4E3E; text-decoration: none"><span style="display: flex; width: 52px; height: 30px; border-radius: 6px; align-items: center; justify-content: center"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18H6zM6 10h12M9.5 6v1.5M9.5 13v3"/></svg></span>Fridge</a>
<a href="Week.dc.html" style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 13px; font-weight: 700; color: #5B4E3E; text-decoration: none"><span style="display: flex; width: 52px; height: 30px; border-radius: 6px; align-items: center; justify-content: center"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/></svg></span>Week</a>
<a href="You.dc.html" style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 13px; font-weight: 700; color: #5B4E3E; text-decoration: none"><span style="display: flex; width: 52px; height: 30px; border-radius: 6px; align-items: center; justify-content: center"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg></span>You</a>
</nav>
```

For the current screen's tab: add `aria-current="page"`, change that `<a>`'s colour to `#223430`
and font-weight to 800, and give its `<span>` `background: #F1D2B8`.

## The `.dc.html` format — rules that fail silently if broken

- Keep the file skeleton exactly: `<!doctype html>`, `<head>` with `<meta charset>`, `<title>`,
  and the line `<script src="./support.js"></script>` unchanged; `<body>` → `<x-dc>` → `<helmet>`
  then ONE root element; then `<script type="text/x-dc" data-dc-script data-props='…'>` with
  `class Component extends DCLogic { … renderVals() { … } }` in classic JS (no imports, no TS).
- `data-props` is single-quoted JSON and must keep `"$preview":{"width":390,"height":H}` equal to
  the root's pixel height.
- All UI is markup inside `<x-dc>`; never build UI in script (`innerHTML`, `appendChild`).
- `{{ hole }}` is a dotted lookup into what `renderVals()` returns — never an expression
  (`{{ a + b }}`, `{{ !x }}`, `{{ fn() }}` render as nothing). Compute in `renderVals()`.
- Attributes: `x="{{ path }}"` passes the raw value (function, boolean, number);
  `x="a {{p}} b"` interpolates a string. Events use JSX names: `onClick="{{ handler }}"`,
  `onChange`, `onSubmit`.
- A hole inside `style="…"` is allowed ONLY for live state-driven values (selected/unselected
  colours). Static colours are written literally inline.
- Loops: `<sc-for list="{{ items }}" as="item" hint-placeholder-count="3">…</sc-for>`; per-item
  handlers and per-item colours are precomputed on each item in `renderVals()`.
  Conditionals: `<sc-if value="{{ flag }}" hint-placeholder-val="{{ true }}">…</sc-if>`; there is
  no else — expose a second boolean. Always set the `hint-*` attribute.
- Links between screens: `<a href="Cook.dc.html">` styled as the button itself. Never put a
  `<button>` inside an `<a>`.
- Close every non-void element and quote every attribute. Inline `style="…"` on elements (that is
  what the editor's panel edits); `<helmet><style>` holds only the shared block above.
- No `<iframe>`, no network except the Google Fonts link, no global key handlers, no fake status
  bar, no emoji.
- Copy a person would retype stays literal in the markup; only real data comes from `renderVals()`.
- The root has a FIXED pixel width (390) and height. Content must fit: no text cut off, nothing
  past the frame, no blocks overlapping, no large empty band. Over-tall beats clipped: if the
  content needs more height, raise the root height and `$preview.height` together and report it.
