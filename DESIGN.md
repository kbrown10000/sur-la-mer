---
name: S/V Sur La Mer — Move the Blue Dot
description: Sunlit hydrographic chartroom and interactive 3D expedition voyage hub for S/V Sur La Mer's 9,350 NM crossing from Santa Barbara to the Amalfi Coast.
colors:
  sailcloth-paper: "#F2F4E7"
  elevated-vellum: "#FAFBF4"
  bathymetric-seafoam: "#E3F0F0"
  coastal-mist: "#CBE3E6"
  pelagic-navy: "#09384E"
  deep-abyss-navy: "#062535"
  coastal-teal: "#1B576E"
  shoal-teal: "#367684"
  nautical-brass: "#B08B4B"
  burnished-brass: "#8C6B2C"
  brass-deep: "#6E521F"
  sunlit-brass: "#C39F58"
  signal-coral: "#D84F29"
  signal-coral-deep: "#BD3F1D"
  reef-emerald: "#1B7A5E"
  chart-rule: "#D4D7C5"
  ink-secondary: "#2D4E5E"
  ink-muted: "#53717F"
typography:
  display:
    fontFamily: "Bebas Neue, sans-serif"
    fontSize: "4.5rem"
    fontWeight: 400
    lineHeight: 0.95
    letterSpacing: "0.04em"
  headline:
    fontFamily: "Bebas Neue, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 400
    lineHeight: 1.0
    letterSpacing: "0.04em"
  title:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "0.6875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.14em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  section: "48px"
components:
  button-primary:
    backgroundColor: "{colors.signal-coral}"
    textColor: "#FFFFFF"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "12px 24px"
  button-primary-hover:
    backgroundColor: "{colors.signal-coral-deep}"
    textColor: "#FFFFFF"
  button-secondary:
    backgroundColor: "{colors.elevated-vellum}"
    textColor: "{colors.pelagic-navy}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "12px 20px"
  card-vellum:
    backgroundColor: "{colors.elevated-vellum}"
    textColor: "{colors.pelagic-navy}"
    rounded: "{rounded.lg}"
    padding: "24px"
  card-pelagic:
    backgroundColor: "{colors.pelagic-navy}"
    textColor: "{colors.sailcloth-paper}"
    rounded: "{rounded.lg}"
    padding: "24px"
  input-chart:
    backgroundColor: "{colors.elevated-vellum}"
    textColor: "{colors.pelagic-navy}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
---

# Design System: S/V Sur La Mer — Move the Blue Dot

## Overview

**Creative North Star: "The Sunlit Hydrographic Chartroom"**

S/V Sur La Mer abandons dark radar-screen cliches in favor of a sunlit maritime chart table spread open in the cockpit of a bluewater yacht. Warm sailcloth chart paper, pale bathymetric seafoam water bands, deep pelagic navy ink, brushed nautical brass rules, and a single unmistakable signal-buoy coral action color create a joyful, trustworthy expedition hub that sells both offshore seamanship and harborfront celebration across 12 Major Voyage Milestones.

Information reads like an authentic British Admiralty pilot book paired with a modern 3D rotating Earth globe: technical telemetry (lat/lon coordinates, wind ranges, VPP polars, canal elevation profiles, Schengen countdowns) sits cleanly alongside vintage harbor postmark stamps, seasonal festivals, and harborfront stays. Every surface is crisp, daylight-legible, and intentionally restrained so the ocean globe and voyage photography carry the visual drama.

**Key Characteristics:**
- Daylight-first sailcloth paper canvas paired with deep pelagic navy instrument bands and dark chartroom footer.
- Engraved brass latitude tick-ruler anchoring the sticky navigation chrome across every route.
- Condensed uppercase display lettering (`Bebas Neue`) paired with grounded editorial body prose (`Public Sans`) and tabular monospace instruments (`JetBrains Mono`).
- Dual-mode interactive ocean canvas defaulting to a draggable 3D orthographic Earth globe with a single-click brushed-brass switch to a sunlit bathymetric Flat Chart.
- Vintage circular Harbor Postmark Stamps acting as interactive passage jump points and per-port identity badges.

## Colors

The palette balances warm sunlit chart paper and cool bathymetric water washes against authoritative pelagic navy ink, using burnished brass for maritime measurement and signal-buoy coral exclusively for decisive actions.

### Primary
- **Signal-Buoy Coral** (`signal-coral`): Reserved strictly for primary berth sign-up CTAs, active route beacons, and urgent alerts. Deepens on hover (`signal-coral-deep`).
- **Deep Pelagic Navy** (`pelagic-navy`): Primary structural ink, active selection surfaces, navigation telemetry strips, and the chartroom footer, backed by `deep-abyss-navy` for recessed instrument wells.

### Secondary
- **Coastal Teal** (`coastal-teal`) & **Shoal Teal** (`shoal-teal`): Secondary maritime links, active vector icons, ocean current ribbons, and polar curve lines.
- **Nautical Brass** (`nautical-brass`), **Burnished Brass** (`burnished-brass`), **Deep Brass** (`brass-deep`, `#6E521F` / `brass-700`), & **Sunlit Brass** (`sunlit-brass`): Latitude tick-rulers, compass rose marks, map frame bezels, section kickers (`brass-deep` on `sailcloth-paper` ground, `burnished-brass` on `elevated-vellum` cards, `sunlit-brass` on `pelagic-navy`), and milestone highlights on dark pelagic bands.

### Tertiary
- **Reef Emerald** (`reef-emerald`): Safe-window climatology zones, nominal system readiness, fresh-water surplus badges, and compliant Schengen status.

### Neutral
- **Sailcloth Chart Paper** (`sailcloth-paper`): Default page ground across every route.
- **Elevated Vellum** (`elevated-vellum`): Primary card, form, and dossier container surface.
- **Bathymetric Seafoam** (`bathymetric-seafoam`) & **Coastal Mist** (`coastal-mist`): Alternating ocean-band backgrounds, SVG blueprint wells, and flat-chart ocean fills.
- **Chart Rule** (`chart-rule`): 1px structural borders and table dividers.
- **Ink Secondary** (`ink-secondary`) & **Ink Muted** (`ink-muted`): Body copy, captions, and secondary coordinate metadata.

### Named Rules
**The Signal-Buoy Rule.** Signal-Buoy Coral is reserved for primary conversion actions, live vessel position markers, and prohibited/danger warnings. Never flood secondary chips, borders, or decorative backgrounds with coral.

**The Daylight Paper Rule.** Every route opens on sunlit sailcloth or elevated vellum. Deep Pelagic Navy is used selectively for hero telemetry bars, primary instrument readouts, offshore crew pitch panels, and the site footer to create clear visual anchors without reverting to a dark theme.

## Typography

**Display Font:** Bebas Neue (fallback: sans-serif)
**Body Font:** Public Sans (fallback: system-ui, sans-serif)
**Label/Mono Font:** JetBrains Mono (fallback: monospace)

**Character:** Tall, poster-crisp naval lettering gives every milestone headline and numeric readout unmistakable maritime presence, grounded by clean humanist prose and strict tabular-figure instrument precision.

### Hierarchy
- **Display** (400 weight, 3rem–4.5rem responsive, 0.95 line-height, 0.04em tracking, uppercase): Hero headlines and primary page titles.
- **Headline** (400 weight, 1.75rem–2.25rem, 1.0 line-height, 0.04em tracking, uppercase): Section headers, vessel specifications, and modal drawer titles.
- **Title** (700 weight, 1rem–1.125rem, 1.3 line-height): Card headings, port names, and form group titles.
- **Body** (400–500 weight, 0.875rem–1rem, 1.6 line-height): Narrative voyage copy, harbor guides, and seamanship instructions, constrained to readable 60–75ch columns.
- **Label** (700 weight, 0.6875rem–0.75rem, 0.14em–0.2em tracking, uppercase): Monospace section kickers, coordinates, telemetry badges, and table column headers.

### Named Rules
**The Tabular Telemetry Rule.** Every latitude, longitude, nautical mile count, knot speed, fuel liter, and Schengen day counter uses `tabular-nums` in `JetBrains Mono` or `Bebas Neue` so live scrubbing never causes horizontal layout jitter.

**The Plain-Text Kicker Rule.** Uppercase monospace kickers sit cleanly above display headings as bare text—using `brass-700` (`#6E521F`, `brass-deep`) on `sailcloth-paper` ground, `brass-600` (`#8C6B2C`, `burnished-brass`) on `elevated-vellum` cards, and `brass-400` (`#C39F58`, `sunlit-brass`) on `pelagic-navy` bands—never wrapped in pill badges or glowing chips.

## Layout

Pages follow a single `max-w-7xl` (1280px) centered chartroom frame with responsive horizontal padding (`16px` mobile, `24px` tablet, `32px` desktop) and alternating horizontal bands (`sailcloth-paper` alternating with `bathymetric-seafoam` or `elevated-vellum`) separated by `1px` `chart-rule` borders. The homepage hero uses an asymmetric 12-column split (5-column editorial + milestone selector on the left, 7-column interactive 3D Globe on the right) anchored below by a full-bleed Deep Pelagic Navy telemetry and Harbor Postmark Stamp bar. Below `768px`, multi-column layouts stack cleanly into single-column or 2-column touch grids with zero horizontal overflow.

## Elevation & Depth

Depth is expressed through crisp tonal layering (Sailcloth Paper -> Elevated Vellum -> Bathymetric Seafoam -> Deep Pelagic Navy) and 1px hairline borders (`chart-rule`, `coastal-mist`), keeping surfaces flat and paper-authentic at rest. Subtle shadows appear only on floating interactive canvases, active dropdowns, and primary pelagic callout banners.

### Named Rules
**The Paper-First Rule.** Cards rest directly on the chart table with a `1px` border and subtle tonal lift—never heavy dark drop shadows or neon glows.

## Shapes

Corners stay crisp and functional: `8px` (`sm`) on utility controls and compact chips, `12px` (`md`) on instrument wells and inputs, `16px` (`lg`) on major dossier cards and blueprint frames, and full pills (`9999px`) strictly on primary/secondary action buttons and the `3D GLOBE / FLAT CHART` mode switcher. Circular stamps (`50%`) are reserved for compass roses and Harbor Postmark Stamps.

## Components

### Buttons
Tactile, unambiguous nautical actions with immediate contrast shifts.
- **Shape:** Full pill (`9999px`).
- **Primary:** Solid Signal-Buoy Coral fill with white bold uppercase text (`12px 24px` padding).
- **Hover / Focus:** Shifts to Signal-Buoy Coral Deep (`#BD3F1D`); keyboard focus displays a `2px` coral ring with `2px` offset.
- **Secondary:** Elevated Vellum fill with `1px` Chart Rule border and Pelagic Navy text, shifting to Bathymetric Seafoam on hover.

### Cards / Containers
- **Corner Style:** `16px` rounded outer containers (`12px` for nested instrument tiles).
- **Background:** Elevated Vellum on Sailcloth ground, or Deep Pelagic Navy for high-contrast telemetry and offshore crew modules.
- **Border:** `1px solid #D4D7C5` (light cards) or `1px solid #1B576E` (pelagic cards). No decorative thick colored left borders.
- **Internal Padding:** `24px` standard (`32px` on wide desktop blueprint panels).

### Inputs / Fields
- **Style:** Elevated Vellum background, `1px solid #D4D7C5` border, `12px` radius, `10px 14px` padding.
- **Focus:** Shifts border to Coastal Teal (`#1B576E`) with clear focus ring.
- **Range Sliders:** Full-width track in Seafoam/Chart Rule accented with Signal-Buoy Coral or Pelagic Navy thumb.

### Navigation
Sticky Sailcloth bar (`66px` total height: `56px` bar + `10px` brass latitude tick-ruler, controlled via the `--nav-height` CSS custom property) featuring the custom brass Compass Rose emblem + `S/V SUR LA MER` logotype on the left, unpacked 1-click direct links (`Globe`, `12 Milestones`, `Passages`, `Route Studio`, `The Yacht`, plus `More` menu) at `1280px+` (compact 4-journey layout at `1024px–1279px`) in the center, and a single-line coral `Claim a Berth` CTA on the right. Anchored along its full bottom edge by the engraved horizontal Brass Latitude Tick-Ruler. Collapses cleanly to a mobile drawer below `1024px`.

### Selected / Active States
Active selections across tabs, filter pills, multi-layer toggles, dark instrument docks, selectable cards, ledger rows, and native `<select>` controls (`ChartSelect`) follow the polarity-inversion and contrast rules codified in `design-system/MASTER.md` §6.1: solid Pelagic Navy (`#09384E`) with Elevated Vellum (`#FAFBF4`) text on light grounds, Sunlit Brass (`#C39F58`) with Pelagic Navy ink for active dark-dock layer toggles, zero-layout-shift `ring-1 ring-[#09384E]` + solid status badges on selectable cards, WebKit-safe `<td>` borders on active table rows, and consistent `aria-pressed` / `aria-selected` / `aria-sort` + `focus-visible:ring-2` semantics.

### Interactive 3D Globe & Flat Chart Switcher
HiDPI HTML5 `<canvas>` anchored in the hero with orthographic 3D Earth projection, drag-to-spin controls, smooth camera fly-to on milestone selection, zoom/reset buttons, and a brushed-brass top-right toggle switching seamlessly between `3D GLOBE` and sunlit bathymetric `FLAT CHART`.

## Do's and Don'ts

### Do:
- **Do** frame all 12 canonical ports as **12 Major Voyage Milestones** and link intermediate stops to the Phase 2 roadmap.
- **Do** use `lucide-react` vector icons or bespoke maritime SVGs (compass roses, deck cutaways, polar plots, circular harbor stamps) for every icon slot.
- **Do** use `tabular-nums` on every coordinate, nautical mile counter, wind speed, polar matrix cell, and Schengen day readout.
- **Do** keep primary CTAs solid Signal-Buoy Coral pills with crisp white labels.

### Don't:
- **Don't** reintroduce dark `#081726` / `#0b2239` full-page backgrounds, neon cyan glows, or gradient text effects.
- **Don't** wrap eyebrow kickers above headings in rounded pill badges.
- **Don't** use thick colored left borders (`border-l-4`) on callout cards.
- **Don't** use raw Unicode emoji characters as UI icons in navigation tabs, adventure lists, or status chips.
