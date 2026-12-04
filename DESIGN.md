---
name: PeerShares
description: A grade-driven stock market for friends, dressed as the phone lock screen teens glance at all day.
colors:
  ground: "#f2f3f6"
  ground-dark: "#000000"
  widget: "#ffffff"
  widget-dark: "#1c1c1f"
  well: "#eceef2"
  well-dark: "#2a2a2e"
  ink: "#14161b"
  ink-dark: "#f5f5f7"
  mute: "#61656f"
  mute-dark: "#9c9ea6"
  hairline: "#e3e5ea"
  hairline-dark: "#2e2e33"
  up: "#08844a"
  up-dark: "#34d17f"
  down: "#c4352d"
  down-dark: "#ff6b61"
  logo-green: "#00bf63"
  logo-red: "#e0524a"
  league-accent: "hsl(222 74% 33%)"
  league-accent-dark: "hsl(222 85% 74%)"
  league-band: "hsl(222 74% 41%)"
  league-band-dark: "hsl(222 68% 36.08%)"
  you-tint: "hsl(222 80% 95%)"
  you-tint-dark: "hsl(222 30% 17%)"
typography:
  numeral-timer:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(76px, 15vw, 150px)"
    fontWeight: 800
    lineHeight: 0.9
    letterSpacing: "-0.05em"
    fontFeature: "tnum"
  numeral-clock:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(52px, 8vw, 84px)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.04em"
    fontFeature: "tnum"
  display:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(40px, 6.5vw, 64px)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.035em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(30px, 4.4vw, 44px)"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.02em"
  figure:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(24px, 3vw, 32px)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  stat:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(20px, 2.6vw, 26px)"
    fontWeight: 800
    letterSpacing: "-0.01em"
    fontFeature: "tnum"
  title:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.01em"
  brand:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "21px"
    fontWeight: 800
    letterSpacing: "-0.02em"
  live-price:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "20px"
    fontWeight: 800
    letterSpacing: "-0.01em"
    fontFeature: "tnum"
  lede:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "19px"
    fontWeight: 400
    lineHeight: 1.5
  subtitle:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "17px"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  button:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.5
  control:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "15px"
    fontWeight: 700
  small:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.35
  label:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "0em"
  meta:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "12px"
    fontWeight: 700
  tab-label:
    fontFamily: "Figtree, system-ui, -apple-system, sans-serif"
    fontSize: "11px"
    fontWeight: 600
rounded:
  dot: "4px"
  chip: "8px"
  track: "9px"
  segment: "10px"
  row: "12px"
  field: "14px"
  notification: "20px"
  widget: "22px"
  sheet: "28px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "22px"
  section: "32px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.well}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-buy:
    backgroundColor: "{colors.logo-green}"
    textColor: "#04140b"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-sell:
    backgroundColor: "{colors.logo-red}"
    textColor: "#ffffff"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-small:
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "36px"
  input-field:
    backgroundColor: "{colors.well}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "8px 14px"
    height: "46px"
  widget:
    backgroundColor: "{colors.widget}"
    textColor: "{colors.ink}"
    rounded: "{rounded.widget}"
    padding: "16px 18px"
  panel:
    backgroundColor: "{colors.widget}"
    textColor: "{colors.ink}"
    rounded: "{rounded.widget}"
    padding: "20px 24px 22px"
  live-pill:
    backgroundColor: "{colors.widget}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "10px 14px 10px 10px"
  live-pill-study:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    rounded: "{rounded.sheet}"
  segmented:
    backgroundColor: "{colors.well}"
    rounded: "{rounded.field}"
    padding: "4px"
  segmented-selected:
    backgroundColor: "{colors.widget}"
    textColor: "{colors.ink}"
    rounded: "{rounded.segment}"
    height: "40px"
  ticker-chip:
    typography: "{typography.control}"
    rounded: "{rounded.chip}"
    padding: "2px 9px"
  tag:
    backgroundColor: "{colors.well}"
    textColor: "{colors.mute}"
    typography: "{typography.meta}"
    rounded: "{rounded.pill}"
    padding: "3px 10px"
  nav-link:
    typography: "{typography.control}"
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "38px"
  nav-link-current:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
  tab-bar-item:
    textColor: "{colors.mute}"
    typography: "{typography.tab-label}"
    rounded: "{rounded.row}"
    height: "52px"
  tab-bar-item-current:
    textColor: "{colors.league-accent}"
  brand-monogram:
    backgroundColor: "#ffffff"
    textColor: "{colors.league-accent}"
    typography: "{typography.label}"
    rounded: "{rounded.chip}"
    size: "30px"
  toast:
    backgroundColor: "{colors.widget}"
    textColor: "{colors.ink}"
    rounded: "{rounded.notification}"
    padding: "12px 14px"
    width: "min(420px, calc(100vw - 24px))"
  dialog:
    backgroundColor: "{colors.widget}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "24px"
    width: "min(480px, 94vw)"
---

# Design System: PeerShares

## Overview

**Creative North Star: "The Lock Screen"**

PeerShares looks like the phone lock screen its players check a hundred times a day: a flat wallpaper band in the league's colour across the top, glanceable widgets with one big number each, notification banners that say what moved, and the player's own stock pinned as a live activity. Every surface answers "how am I doing?" at a glance and gets out of the way between classes.

The system runs on two grounds and one family. Light mode is a cool system grey ground with white widgets; dark mode is true black with near-black widgets, never tinted. Colour is spent sparingly and by job: the league hue owns the band and the accent, logo green and red own up and down, and each player owns a hue for their ticker chip. Everything else is ink, grey and white. Type is Figtree throughout, set heavy for numbers and light-handed for prose, with tabular numerals everywhere a price can change.

Density is phone-first: 44px minimum tap targets, pill controls, generous widget padding, and a bottom tab bar under 720px. Motion is a single soft, overshoot-free ease that makes sheets rise, banners drop and the live pill swell open; all of it switches off under reduced motion. The direction explicitly refuses the fintech default (one green accent on white cards) and the notebook-and-chalkboard costume this world replaced.

**Key Characteristics:**
- League-hue band across the top like a wallpaper; its lightness steps down for bright hues so solid white type on it always clears 4.5:1.
- Widgets: 22px corners, one large tabular figure, a 13px muted label above it.
- The live-activity pill, sticky under the band, is the signature; it expands to a mini chart with quick actions and becomes the study countdown.
- Up/down always pairs green/red with a filled triangle arrow.
- Toasts arrive from the top as notification banners; dialogs become bottom sheets on phones.
- Light and dark follow the device via `light-dark()`; the user may pin one.

## Colors

A neutral system-grey and black world where three colour jobs (league, direction, player) never trade places.

### Primary
- **League Accent** (`league-accent`, dark `league-accent-dark`): links, focus rings (3px outline, 2px offset), selection tint, caret and checkbox accent, the active tab in the phone tab bar, the brand monogram letters, and `.note` emphasis. Light: hsl(lh 74% (bl − 8)%); dark: hsl(lh 85% 74%).
- **League Band** (`league-band`, dark `league-band-dark`): the flat top band behind the brand, league switcher, profile chip and desktop nav; also the auth "wallpaper" panel and the notification app-icon monogram. Light: hsl(lh 74% bl%); dark: hsl(lh 68% (bl × 0.88)%).
- **How the league colour is derived:** two runtime variables drive everything. `--lh` is the league hue (one of 11 swatch stops: 0, 24, 45, 95, 150, 180, 205, 230, 265, 300, 330; lobby default 222). `--bl` is the band lightness: 29 for hues 35–195 (the bright yellows, greens and cyans), 41 for every other hue. The frontmatter values are the lobby default (hue 222, bl 41); every league re-derives them. Measured across all 11 stops, solid white on the band is 4.7–9.4:1 in light and 5.9–10.6:1 in dark, and the accent is at least 6:1 on the ground and 6.1:1 on dark widgets.

### Secondary
- **Up Green** (`up`, dark `up-dark`): text for gains: percentages, stat values, "since you listed" lines. Always preceded by the up triangle.
- **Down Red** (`down`, dark `down-dark`): text for losses and error messages. Always preceded by the down triangle.
- **Logo Green** (`logo-green`): the logo's own green, used only as a fill: Buy button (with near-black `#04140b` text), the study progress trail and the live pill's study bar.
- **Logo Red** (`logo-red`): the logo's red, used only as a fill: Sell button (white text), the error toast's icon tile.
- **Graphics use the text tokens:** sparklines, the live pill sparkline and the league/stock chart lines are stroked in `up` / `down` (flat in mute), so lines clear 3:1 on white (up is 4.8:1); the logo fills are too light for that (green is 2.4:1 on white).

### Tertiary
- **Player Hue** (per player `--h`, not a global token): each ticker chip is tinted from its player's hue: light `hsl(h 80% 93%)` ground with `hsl(h 72% 28%)` text, dark `hsl(h 32% 24%)` with `hsl(h 85% 82%)`. League legend dots use `hsl(h 62% 46%)`; the avatar swatch picker uses `hsl(h 66% 50%)`.

### Neutral
- **System Grey Ground** (`ground`) / **True Black** (`ground-dark`): page background.
- **Widget White** (`widget`) / **Widget Graphite** (`widget-dark`): every widget, panel, table card, list card, live pill, toast and sheet.
- **Well** (`well`, dark `well-dark`): recessed surfaces inside widgets: inputs, secondary buttons, segmented-control tracks, tags, embedded charts, empty states inside panels, row hover.
- **Ink** (`ink`, dark `ink-dark`): primary text, the primary button fill, the study-mode live pill, chart tooltips.
- **Mute** (`mute`, dark `mute-dark`): widget labels, table headers, timestamps, hints, flat (unchanged) values. Passes 5:1 on ground and well.
- **Hairline** (`hairline`, dark `hairline-dark`): 1px row dividers in tables and lists, the ghost-button inset ring, the toast's 1px outline ring.
- **You Tint** (`you-tint`, dark `you-tint-dark`): the very light league-hue wash behind the player's own table row and the selected assignment.

### Named Rules
**The Three Jobs Rule.** League hue means "where you are", green/red means "which way it moved", player hue means "who". Never use the league accent for a price move, never tint a ticker chip green because the stock is up.

**The Untinted Black Rule.** Dark mode is true black (`#000`) with graphite widgets (`#1C1C1F`); never tint the dark grounds toward the league hue.

**The Band Lightness Rule.** The band's lightness is never hand-picked: it comes from `--bl` (29 for hues 35–195, 41 otherwise), and the accent sits 8 points darker. Text on the band is solid white at full opacity; a new hue stop must clear 4.5:1 for white before it ships.

**The Fill-Versus-Line Rule.** Logo green and red are fills behind dark or white text; anything drawn as a line or as text on a widget uses `up` / `down`.

**The Arrow Rule.** Green and red never travel alone: every up/down value carries the filled triangle (rotated 180deg for down) and a sign.

## Typography

**Display Font:** Figtree (with system-ui, -apple-system, sans-serif)
**Body Font:** Figtree (same stack)

**Character:** One humanist-geometric sans doing everything, the way a phone OS does: 800 weight with tight negative tracking for numbers and headings, 600–700 for labels and controls, 400 for prose. The ramp is dense at the small end (11–17px, one step per pixel) because an OS has many small, distinct roles; each step has one job, listed below. Loaded from Google Fonts (`wght@400..800`, `display=swap`); it is not self-hosted, and capture screenshots have not proven which face actually rendered, so the system stack is the real fallback on blocked networks.

### Hierarchy
Oversized numerals:
- **Numeral Timer** (800, clamp(76px, 15vw, 150px), 0.9, -0.05em, tabular): the study countdown only.
- **Numeral Clock** (800, clamp(52px, 8vw, 84px), 0.95, -0.04em, tabular): the lock-screen clock on the auth wallpaper panel only.

Headings and figures:
- **Display** (800, clamp(40px, 6.5vw, 64px), 1, -0.035em, tabular): the hero price on a stock page; the auth wordmark uses the same role.
- **Headline** (800, clamp(30px, 4.4vw, 44px), 1.08, -0.02em, balanced): one page headline per screen, written as news ("June leads the floor this week").
- **Figure** (800, clamp(24px, 3vw, 32px), 1.1, -0.02em, tabular, no wrap): the one big number in a widget.
- **Stat** (800, clamp(20px, 2.6vw, 26px), -0.01em, tabular): values in stat rows under a chart.
- **Title** (800, 22px, -0.01em): section heads such as "All stocks".
- **Brand** (800, 21px, -0.02em; 17px under 720px): the wordmark in the band.
- **Live Price** (800, 20px, -0.01em, tabular; 18px under 600px): the price in the live-activity pill.
- **Subtitle** (800, 17px, -0.02em): h3 headings inside panels.

Running text and controls:
- **Lede** (400, 19px, 1.5, max 32ch): the intro under the auth wordmark.
- **Body** (400, 16px, 1.5): prose, table cells, field text (16px also prevents iOS zoom); intro copy capped at 62ch.
- **Button** (700, 16px): default pill buttons.
- **Control** (700, 15px): band nav links, the league switcher, ticker chips in the live pill, notification and feed titles, form errors (600).
- **Small** (600, 14px, 1.35): small buttons, form labels, hints (400), toast and feed body, a widget's change line.
- **Label** (700, 13px, sentence case, no tracking): widget titles, stat captions, table headers (600), timestamps in lists, chart tooltips.
- **Meta** (700, 12px): tags, toast timestamps, segment sub-captions (500), the "Sample" caption, monogram tiles.
- **Tab Label** (600, 11px): labels under the icons in the phone tab bar only.

### Named Rules
**The Tabular Rule.** Every price, percentage, count and timer uses tabular numerals and does not wrap.

**The Sentence-Case Rule.** Labels are short sentence-case phrases in mute grey ("Your net worth"); the build has no uppercase, tracked-out labels, and none should be added.

## Layout

A single centred column, max 1180px, side padding `max(4vw, 16px)`. The band spans full width with its content held to the same 1180px. The live pill sits sticky 10px from the top, centred at max 560px.

The market screen opens with a four-column widget grid (12px gap) where widgets span 1, 2, 3 or all columns; under 860px it becomes two columns and wide widgets go full width. Two-pane screens (stock, file) use a 1.6fr / 1fr grid at 16px gap that stacks under 860px; the filing panel is sticky at 96px on desktop. Sections are separated by 32px; section titles sit 12px above their card.

Breakpoints observed: 860px (grids collapse), 820px (auth stacks), 720px (top nav becomes a bottom tab bar), 600px (dialogs become bottom sheets, tables compress and `.stack` tables reflow into label/value rows), 480px (segmented controls and icon pickers drop columns). Under 720px the page reserves 110px at the bottom for the tab bar plus safe-area inset.

Spacing rhythm is small steps of 4 / 8 / 12 / 16 / 22 / 32px; widgets pad 16px 18px, panels 20–24px.

## Elevation & Depth

A lock-screen hybrid: surfaces separate from the ground mostly by tone (white or graphite on grey or black), with a whisper of lift in light mode only. Floating, transient things (live pill, toasts, dialogs) get real, soft shadows; in-flow cards barely do. Dark mode drops the widget lift entirely and relies on the graphite-on-black step.

### Shadow Vocabulary
- **Widget lift** (`box-shadow: 0 1px 2px #14161b0d, 0 10px 30px -18px #14161b40`, light only; `none` in dark): widgets, panels, table and list cards, auth card.
- **Live pill float** (`box-shadow: 0 1px 2px #0000000d, 0 12px 30px -14px light-dark(#14161b55, #000)`): the sticky live activity.
- **Notification** (`box-shadow: 0 0 0 1px var(--line), 0 16px 40px -14px #0008`): toasts; the 1px ring keeps them legible over any surface.
- **Sheet** (`box-shadow: 0 30px 80px -20px #0008`, backdrop `#0008`): dialogs and bottom sheets.
- **Selected segment** (`box-shadow: 0 1px 3px #0000001f`): the raised thumb in segmented controls.

### Named Rules
**The Float-Means-Transient Rule.** Big, soft shadows belong only to things that float over the page (live pill, notifications, sheets). In-flow widgets stay near-flat.

## Shapes

Continuous rounded rectangles and capsules, like OS widgets. The radius scale, from largest:
- **Sheet** (28px): the live pill, dialogs and the auth card.
- **Widget** (22px): widgets, panels, charts-as-cards, table and list cards, empty states, and the live pill once it opens.
- **Notification** (20px): toasts and the live pill's inner tap row.
- **Field** (14px): inputs, segmented-control tracks, charts and wells nested inside widgets, assignment rows.
- **Row** (12px): phone tab-bar items, icon-picker tiles, the outer cells of the player's own table row.
- **Segment** (10px): segments inside a segmented control, chart tooltips.
- **Track** (9px): progress bars and the cash/stock split bar, fully rounded at their 6–14px heights.
- **Chip** (8px): ticker chips, brand logo and monogram tiles, toast app-icon tiles.
- **Dot** (4px): league legend squares.
- **Pill** (999px): every button and control (below); circles (50%) only for the colour-swatch picker. Every button, nav link, tag, league switcher, profile chip, and the ticker chip inside the live pill is a full pill. Phone sheets round only the top corners (28px 28px 0 0). Borders are rare: dividers are 1px hairlines, the ghost button is a 1.5px inset ring, and nothing has a visible stroke around a card.

## Components

### Buttons
Soft, thumb-sized capsules.
- **Shape:** full pill (999px), 44px minimum height, 20px side padding, 700 weight; small variant 36px / 14px / 14px text.
- **Primary:** ink fill with ground-coloured text; hover mixes 22% of the league accent into the ink.
- **Secondary (default):** well fill, ink text; hover deepens the well by 7% ink.
- **Buy / Sell:** logo green with near-black text, logo red with white text; hover darkens 10–12%.
- **Ghost:** transparent with a 1.5px hairline inset ring; on the band the ring is white at 35% and text is white.
- **Icon buttons:** stroked 24-grid SVG icons (2.2px stroke, round caps) at 1em, never text glyphs; the quantity stepper's minus and plus are ghost pills holding drawn icons.
- **States:** press scales to 0.97; disabled is 40% opacity; focus is the global 3px accent outline.

### Chips
- **Ticker chip:** 800-weight ticker with the player's stroked icon, tinted by player hue (see Colors). It is the player's identity everywhere: tables, movers, feed, live pill, profile chip.
- **Tag:** 12px 700 mute text on a well pill, for small status ("You", closing dates).
- **League legend:** 12px rounded square in the league hue beside a bold name.

### Cards / Containers
- **Corner Style:** 22px (widget), 14px for anything nested.
- **Background:** widget white / graphite; nested content on well.
- **Shadow Strategy:** widget lift (light only).
- **Border:** none.
- **Internal Padding:** widgets 16px 18px; panels 20px clamp(16px, 2.4vw, 24px) 22px.
- **Widget anatomy:** 13px mute label, one figure-size number, a 14px 600 coloured change line, optional 14px detail lines and a small pill action.
- **Tables:** live inside a widget-styled card; 54px rows with hairline dividers, right-aligned numeric columns, the player's row in you-tint, hover in well. Under 600px, stacked tables reflow to label/value rows.

### Inputs / Fields
- **Style:** borderless well fill, 14px radius, 46px tall, 16px text (no iOS zoom), 600 14px label 16px above.
- **Focus:** 2.5px accent outline with no offset.
- **Error:** 600 15px down-red line under the form; hints are 14px mute.
- **Segmented controls:** well track with 4px inset, 10px-radius segments, selected segment lifts to widget colour with ink text.

### Navigation
- **Brand:** the logo image (30px, 8px radius, white tile) with the 21px wordmark beside it on desktop. Under 720px only the logo shows; if the image fails to load, a 30px white monogram tile reading "P$" in the league accent replaces it. The full wordmark shows on phones only in the lobby.
- **Desktop:** pill links in the band, 700 15px with a stroked 18px icon; hover adds a 10% white wash; current page is a solid white pill with ink text. League switcher is a translucent white pill select; profile is the player's ticker chip on a translucent pill.
- **Phone (under 720px):** the nav becomes a fixed bottom tab bar: translucent widget colour (92%) with 18px backdrop blur and saturation, hairline top edge, five equal tabs (Market, Portfolio, File, Study, League) with 24px icons over 11px 600 labels; current tab turns league accent with no background. Secondary links (All leagues, How it works) and Log out leave the bar.

### Live Activity Pill (signature)
A sticky capsule (28px radius) under the band showing the player's ticker chip, "You", price (live-price role), 7-day change with arrow, and a sparkline stroked in `up` or `down` (2.4px, round joins). Tapping expands it in place (grid-rows 0fr to 1fr, 0.45s house ease) to a 22px-corner card with a mini chart on well, a three-up stat grid and quick-action pills. While a study session runs it inverts to an ink fill with ground-coloured text and a logo-green progress bar: the same object becomes the countdown.

### Notifications (toasts)
Notification banners dropped from the top centre (max 420px wide, 12px from the top, stacked 8px apart). The stack is a manual popover that is re-shown for every toast, so it always sits in the top layer above an open dialog or sheet. Each has a 30px app-icon tile (8px radius; the logo, or a band-coloured monogram; logo red for errors), a 15px bold title, a 14px message and a 12px mute timestamp. They drop in with a 0.5s translate from -120%. The auth screen's sample notifications use the same anatomy on a translucent widget (90%) with 18px radius.

### Dialogs / Sheets
Centred 480px cards with 28px radius that rise 24px into place; under 600px they dock to the bottom as full-width sheets with top-only radius, slide up from 100%, pad for the safe area, and stretch their action buttons to equal widths. The action row is sticky at the sheet's bottom.

## Do's and Don'ts

### Do:
- **Do** derive every league-coloured thing (band, accent, focus, you-tint, monogram) from `--lh` and `--bl`; never hard-code a league colour.
- **Do** stroke chart lines and sparklines in `up` / `down` and keep logo green and red for fills.
- **Do** put one big tabular number per widget, with a 13px sentence-case mute label above it.
- **Do** pair every green/red value with the filled triangle arrow and keep raw scores off every surface.
- **Do** use full pills (999px) for every button, nav link, tag and switcher, with a 44px minimum tap height (36px for the small variant).
- **Do** float only transient things (live pill, notifications, sheets) and keep in-flow widgets near-flat.
- **Do** turn dialogs into bottom sheets and the nav into a bottom tab bar on phones.
- **Do** keep every animation on the house ease `cubic-bezier(.16,1,.3,1)` and let reduced motion turn them all off.

### Don't:
- **Don't** tint the dark grounds or widgets with the league hue; dark is true black and graphite.
- **Don't** use the league accent or a player hue to signal a price move, or green/red for identity.
- **Don't** add visible borders around widgets or cards; separation is tonal plus the light-mode lift.
- **Don't** introduce a second typeface or uppercase tracked labels.
- **Don't** use text characters as icons; draw them as stroked SVG.
- **Don't** bring back ruled paper, chalkboard textures or handwriting faces from the replaced world.
