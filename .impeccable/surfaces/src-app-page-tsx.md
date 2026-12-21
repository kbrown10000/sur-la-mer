---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/ports/page.tsx","src/app/join/page.tsx","src/app/yacht/page.tsx","src/app/playbook/page.tsx"]
---

# Surface Brief: S/V Sur La Mer — Voyage Hub (Home & Full Site Redesign)

- **Scope & Visitor Mode:** Persuade (Home `/` and Port Hubs `/ports`, `/ports/[slug]`) + Operate/Read (`/yacht`, `/playbook`, `/join` inheriting the same Sunlit Hydrographic Chartroom system).
- **Audience & Job:** Visiting families/friends deciding which harbor to fly into and RSVP for, plus offshore sailors verifying the 9,350 NM Santa Barbara–Italy weather windows, Jeanneau 49 prep, and 36+ anchorages.
- **Primary Action:** Pick a harbor or ocean leg right from the sunlit chart hero and claim a berth or port visit on `/join`.
- **Upgraded Feature Scope:** Full interactive **Global Map** (3D Rotating Globe + Flat Bathymetric Nautical Chart toggle, drag-to-spin/zoom, smooth camera fly-to across all 12 ports & 36+ anchorages, live animated wind streamlines, ocean currents, and seasonal hurricane belts).

## Direction contract

- **THESIS:** *S/V Sur La Mer* is a living sunlit Admiralty chart table where bathymetric ocean contours, brass instruments, colorful stamped harbor seals, and a real interactive global map turn serious 9,350 NM seamanship into irresistible wanderlust—refusing both generic dark-mode neon SaaS templates and sterile white luxury yacht-charter brochures.
- **OWN-WORLD:** Sunlit bathymetric seafoam-cyan (`#D9EFF2` / `#CBE6EC`) and warm sailcloth chart paper (`#F7F4EB` / `#EFE9DA`) grounds anchored by deep pelagic teal-navy ink (`#0D344A` / `#082435`), brushed nautical brass (`#B8842E`), signal-buoy coral (`#DF4E32`), and authentic per-anchorage harbor stamp inks. Engraved high-contrast nautical display typography paired with crisp grotesque body and strict tabular coordinate numerals; hairline chart rulings, compass ticks, and circular postmark anchorage stamps replace generic rounded cards and pill kickers.
- **STORY:** In 30 seconds the visitor feels the thrill of moving the blue dot across the globe from Santa Barbara to the Amalfi Coast, trusts the real dual-hurricane-dodging seamanship, discovers the festivals and harborfront stays at their dream stop, and claims a berth or port visit.
- **FIRST VIEWPORT:** Crisp sailcloth top bar (`S/V SUR LA MER` compass mark, 4 clean links, coral `Claim a Berth` button) over a full-bleed sunlit hydrographic chart hero showing the glowing Santa Barbara → Panama → Bermuda → Azores → Amalfi route, bold engraved pelagic-navy headline `"Move the Blue Dot: Santa Barbara to Italy"`, inline working leg-and-port selector (`Sail a Leg` / `Meet Us in Port` + port dropdown + coral `Reserve Your Spot`), and the dark pelagic-navy Live Passage Telemetry bar paired with stamped harbor cards for Cabo, San Blas, and Horta rising cleanly at the lower edge.
- **FORM:** Sunlit Hydrographic Chartroom, candidate 3 of 7 grounded directions, seed:83138d060f2cb11f. Raised by declined challengers: tactile single voyage-scrub handle synchronizing map, boat heel, and telemetry (from `kinetic-sculpture-automata-crank-paper-menagerie`); razor-crisp hairline charting precision and high-contrast inverted active states (from `medium-native-one-bit-desktop`); full-width unflinching tabular passage measurements (from `metal-forging-patina-blacksmith-scale-shower`).
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
