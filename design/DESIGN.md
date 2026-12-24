# Mom's Kitchen: design spec, "Operations Kitchen" look

Mom's Kitchen decides what you eat, then helps you cook it or finds a place nearby. The screen is
built like the menu of a tactical game: charcoal slabs on a near-black ground, a white plate for
what matters most or what is chosen, one orange, and very large, narrow, heavy headings. Corners are
square, and blocks that belong together sit 3px apart instead of being outlined. Against that,
the words are a warm, practical mom's, and she speaks from a dialogue box.

**Originality rule.** The inspiration is the general style of such menus only. Use no artwork, logos,
characters, lettering or names from any game. Everything drawn in the app is our own SVG.

The code is the source: `src/theme/tokens.ts`, `src/theme/type.ts`, `src/theme/fonts.ts` and
`src/ui`. The previous look is in `DESIGN-field-cookbook.md`, and `prototype/` still shows it.

## Colours

These are the only colours. Components take them from `colors`; `src/global.css` repeats a few by hand
for the web, so change both.

| Token | Hex | Use |
|---|---|---|
| ground | #15181B | screen background, pinned footer |
| trough | #0B0D0F | sunk in: inputs, the dialogue box, the tab bar |
| slab | #22272C | cards, list rows, unchosen meal tiles, stock tiles |
| key | #343B42 | things you press that are not the main action: chips, segments, secondary buttons |
| line | #3B434A | 2px lines inside a card and between ingredients |
| lineStrong | #6B757E | floor of an input, switch when off, steam over the bowl |
| ink | #F2F4F5 | main text and icons on ground, trough, slab and key |
| inkSoft | #AEB7BF | secondary text on the same four; placeholders |
| accent | #FF7A1F | main button, switch on, slider fill, caret, focused input floor, orange edges, link underline |
| accentDeep | #DB5F0A | the darker plate at the end of the main button |
| accentText | #FF9A57 | orange as text on dark: problems and warnings |
| onAccent | #1A0E04 | text and icons on accent |
| plate | #EEF0F1 | the white plate, Mom's name plate, switch and slider knobs |
| plateShade | #DFE3E5 | the slanted shade across a plate |
| onPlate | #14171A | text on a plate or on anything chosen |
| onPlateSoft | #4B545C | secondary text on a plate |
| chosen | #EEF0F1 | a chosen chip, segment or tab (same value as plate) |
| link | #F2F4F5 | text links (same value as ink; the orange underline marks them) |
| good / goodWash | #8AD6A6 / #173426 | "Have", "Cooked", "Taken" tags: text / fill |
| yolk, broth, leaf | #FFC531, #FFB27A, #5FB37F | food in the dish drawing only |
| focus | #7CC7FF | focus ring only |

## Type

One family, Archivo (SIL Open Font License), in six fixed cuts. Each weight is its own font family, so
set `fontFamily` from `fonts.ts` and never `fontWeight`.

- **Display**: ArchivoXC Black, the narrowest and heaviest. Titles, dish names, tiles, large numbers, wordmark.
- **Heading**: ArchivoXC ExtraBold, a little wider. Section headings.
- **Body**: Archivo Regular, Medium, Bold, ExtraBold. Everything else.

| Style | Size / line | Cut | Used for |
|---|---|---|---|
| h1 | 48 / 45 | Display, capitals | screen title (58 / 54 for the question on Decide) |
| cardTitle | 46 / 43 | Display, capitals | dish or restaurant name on a plate (52 / 48 on Dish) |
| tile | 40 / 40 | Display, capitals | Lunch, Dinner |
| figure | 30 / 30 | Display, capitals | step number, rank, day in the week; also Mom's name plate at 19 |
| wordmark | 26 / 29 | Display | "Mom's Kitchen" (48 on Welcome, 22 on the guest page) |
| h2 | 24 / 28 | Heading | section heading |
| buttonPrimary | 19 / 23 | ExtraBold | main button; two-line buttons |
| note | 18 / 25 | Medium | what Mom says |
| rowTitle | 17 / 21 | Bold | title of a list row |
| body, input | 16 / 23 | Regular, Medium | running text; typed text |
| buttonSecondary | 16 / 20 | Bold | secondary button |
| chip, control | 15 / 20 | Bold | chips, segments, links, back link |
| small, label | 14 / 20 | Regular, Bold | secondary lines; form labels |
| caption, tab | 13 / 17 | Bold | tags, drawing labels; tab labels |

Capitals belong to h1, cardTitle, tile and figure only. The style applies them, so write the words
in sentence case. Section headings, buttons, chips, tags, labels, tabs and the wordmark are never in
capitals. Nothing is set under 13px.

## Parts

- **Slab** (`Card`): a flat block, 16px padding, no border, no shadow. A list is one `divided` Card
  whose rows are separate slabs 3px apart (`spacing.seam`). Never put a Card in a Card.
- **Plate** (`Card variant="plate"`): the white block with a slanted shade, 20px padding, for the one
  thing that matters most: the pick on Dish, the top restaurant.
- **Dialogue box** (`Note`): "Mom" on a white plate that leans 14 degrees with a 5px orange edge,
  overlapping a trough box that holds her line. One per screen, two at most. On a plate use `bare`:
  her words with no box.
- **Main button** (`PrimaryButton`): orange, 64px tall, label on the left, a darker slanted plate with
  an icon on the right. With a second line it is 96px and has no end plate.
- **Secondary button**: a key-grey block, 52px (96px with a second line). **Text link**: 44px tall,
  orange underline. **Back link**: chevron and label, no underline.
- **Chips and segments**: key grey when off, white with dark text when chosen. Chips are 44px, segments 48px.
- **Meal tiles** (`Tiles`): two 108px blocks with one word each and a sun or moon cropped by the
  corner. The chosen one is a plate with a 5px orange bottom edge.
- **Stock tile** (`StockTile`): one fridge item, at least 52px, two to a row: its name, and a cross to
  remove it.
- **Tags** (`Tag`): small filled labels at the end of a row, green or grey, no border. Never orange: orange is for what you press.
- **Input** (`Field`): a trough block with a 2px floor and no box. The floor turns orange on focus.
- **Switch and slider**: square, orange for the current value, white knob (dark when the switch is on).
- **Numerals** (`NumberDisc`): a bare large number beside a step or a ranked place. No disc, no box.
- **Dish drawing** (`DishDiagram`, Dish only): a steaming bowl on a slab with four ingredients named round it, and
  a caption, "Fig. 1. Name, as I make it". The plate sits right under it with an orange top edge.
- **Icons**: our own line drawings on a 24px grid, 2px stroke, square ends. The lantern sits beside
  the wordmark on Decide only.
- **Tab bar**: 68px plus the safe area, four blocks on trough. The current tab is white with a 4px
  orange top edge and a heavier label.
- **Background** (`Scene`): behind every screen, flat facets and contour lines in ink at 2 to 7% opacity.

Layout: the column is at most 430px wide with 20px side padding and 16px between blocks. Pressing
anything except a tab dims it slightly and moves it down 1px. Disabled controls fade to 55%.

## Screens

- **Welcome, Setup**: the large wordmark and what the app does, then a few questions about what you eat.
- **Decide**: the question, the meal tiles, Mom's line, mood chips, what she knows about you. The main
  button is pinned above the tab bar. When the day's picks are gone, it lists what is still free.
- **Dish**: the drawing, the name on a plate with the reason, then "Cook it" (orange) or "Eat out" (grey).
- **Cook**: ingredients with Have or Buy tags, then numbered steps. **Eat out**: the top place on a
  plate and the rest ranked below, or a hand-off to the maps app on the free plan.
- **Fridge**: stock tiles, then what they could make. **Week**: one row per meal, day set large.
- **You**: preferences, Autopilot, the plan. **Supporter**, **About**, **Trouble**: one topic each.
- **Potluck**: set-up, the host's table, and the guest page that opens from a shared link.

## Voice

- Mom speaks in the first person, in plain speech. No em dashes, no exclamation marks, and at most one
  endearment per screen.
- Controls name their action: "Decide for me", "Cook it", "I made it", "Get directions".
- Invent no facts. Say plainly what the app cannot do yet, as Autopilot does about reminders. Until a
  price is set, it stays the placeholder `[YOUR PRICE]`.

## Do

- Keep to one orange button per screen. Every other action is grey or a text link.
- Use white for the most important thing and for what is chosen, and for little else.
- Group with the 3px gap. Use a line only inside a slab or between ingredients.
- Put a thin orange edge only on a white block, to mark the current or main one, or under a focused input.

## Don't

- Outline everything, round corners, or add shadows, gradients or blur.
- Put numbers in boxes, or add tiny code labels or small headings above a heading. The "Fig." caption
  under the dish drawing is the only figure label.
- Invent readouts, coordinates, meters or status text. Every number shown comes from the app's data.
- Turn a fact into a big number in a tile. Say it in a sentence.
- Use emoji or text characters as icons.

## Accessibility

- **Contrast**: at least 4.5:1 for text under 24px, 3:1 from 24px. The text pairs above all pass; the
  lowest is inkSoft on key at 5.6:1. Use onPlate and onPlateSoft on white, never ink or inkSoft, and
  accentText, not accent, for orange words.
- **Focus ring** (web): 3px focus blue, 2px outside the control. Inputs light their floor orange
  instead. The ring has a dark edge on both sides, so it also shows on white plates and on orange.
- **Tap size**: at least 44 by 44px (`layout.touch`), including the remove cross and stepper buttons.
- **Roles and state**: every control has a role and a label, and chosen, checked, disabled and busy
  states are reported, not only shown by colour. `Field` always takes a label, even when it is hidden.
- **Reading order**: the background, icons, and Mom's name plate are hidden from
  screen readers. Lines that change in place are announced politely.
