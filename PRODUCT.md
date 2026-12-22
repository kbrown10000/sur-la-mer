# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Visiting Families, Partners & Friends (Primary conversion target):** Non-sailors and casual travelers texted this link who need to feel the thrill, safety, and ease of flying into a tropical or Mediterranean harbor, staying right on the waterfront, day-sailing aboard *S/V Sur La Mer*, and sharing the adventure of a lifetime.
- **Offshore Sailors & Passage Crew:** Experienced and aspiring bluewater sailors evaluating whether the route, seasonal hurricane avoidance, weather routing, and Jeanneau Sun Odyssey 49 preparation are serious enough to commit to a multi-day ocean watch rotation.

## Product Purpose

*S/V Sur La Mer* is a real upcoming 9,350-nautical-mile bluewater voyage aboard a Jeanneau Sun Odyssey 49 from Santa Barbara, California to the Amalfi Coast, Italy (Late October 2027 – August 2028) across 12 canonical ports and 36+ anchorages. The website exists to **sell the trip of a lifetime**—hooking visitors with pure joy and adventure in the first 30 seconds, then backing it up immediately with genuine bluewater seamanship—and convert dreamers into confirmed passage crew and harbor visitors via `/join`.

## Positioning

**"Move the Blue Dot Around the Blue Dot":** A double analogy—the stationary Google Maps location-history dot of someone who never leaves the house because they are coding with AI agents, and Planet Earth itself. In their mid-fifties, Jeff Burton and Kevin Brown made a deliberate choice to live now and move the blue dot across oceans aboard *S/V Sur La Mer*, turning a 9,350 NM trans-oceanic passage into a participatory expedition with distinct anchorages, seasonal harbor festivals, waterfront stays, and transparent offshore preparation.

## Operating Context

- Shared directly via text message and email to friends, family, and sailing crew across desktop and mobile viewports.
- Used in two modes: (1) getting hyped and picking a dream port/leg to join, and (2) consulting technical details (wind routing, polars, canal transit, provisioning math, customs/Schengen timing, harbor stays, flights).
- Live production app hosted on GitHub (`kbrown10000/sur-la-mer`) and Vercel (`sur-la-mer-teal.vercel.app`), with Supabase Postgres schema ready for live RSVP persistence and graceful offline fallback.

## Capabilities and Constraints

- **12 Major Voyage Milestones + Future Intermediate Countries Roadmap:** Frame the 12 canonical ports explicitly as **Major Voyage Milestones** (Milestone 01 → Milestone 12) along the 9,350 NM track. Capture all intermediate countries and coastal stops between milestones (e.g., Baja Pacific bays, Guatemala/El Salvador/Nicaragua Pacific coast, Colombia/Providencia, Jamaica/Cuba/Florida Keys, Madeira & Portugal Algarve, Ibiza/Formentera/Corsica/Sardinia/Pontines/Sicily) in a dedicated follow-up roadmap (`docs/superpowers/plans/intermediate-stops-roadmap.md`) for phase-2 expansion while keeping the 36+ branded anchorages live now.
- **Preserve all existing routes and working capabilities:**
  - `/` — Voyage Command Center (animated HTML5 Canvas Mercator wind-field, ocean currents, hurricane-avoidance map, telemetry HUD, seasonal passage graph, Experience Matcher, Dual Pitch, Live Roster Strip).
  - `/ports` & `/ports/[slug]` — All 12 canonical ports (`santa-barbara`, `cabo-san-lucas`, `zihuatanejo`, `costa-rica`, `panama-san-blas`, `grand-cayman`, `exuma-cays`, `bermuda`, `horta-azores`, `gibraltar`, `mallorca`, `amalfi-italy`) and 36+ anchorages, each with bespoke per-anchorage branding, custom passport stamps, seasonal arrival events/festivals, harborfront stays, flight logistics, and sailor technical dossiers.
  - `/yacht` — Jeanneau Sun Odyssey 49 Command Deck (specs, interactive 3-cabin deck layout, radial polar diagram, reactive provisioning & watch-bill calculator).
  - `/playbook` — 5 Bluewater Playbooks (Dual-Hurricane Avoidance, Panama Canal Transit, Iberian Orca Advisory, Schengen 90/180 Clock, Family Packing Checklist).
  - `/join`, `/api/rsvp`, `/api/roster` — Crew berth & port-visit RSVP form with strict PII/non-PII separation and live public roster board.
- **Technical constraints:** Next.js App Router, TypeScript strict, Tailwind CSS, Vitest (141 passing tests must remain green), zero broken external map-token dependencies.

## Brand Commitments

- **Vessel Name:** *S/V Sur La Mer* (Jeanneau Sun Odyssey 49).
- **Rallying Cry:** *"Move the Blue Dot."*
- **Tone & Energy:** Unmistakably nautical, sun-and-saltwater joyful, adventurous, and credible—never sterile SaaS or generic corporate travel brochure.
- **Per-Anchorage Selling Identity:** Every anchorage and port carries its own distinct brand hook, seasonal harbor festival alignment, and harborfront stay options.

## Evidence on Hand

- Complete structured datasets in `src/data/ports.ts`, `src/data/route-track.ts`, `src/data/yacht-specs.ts`, `src/data/playbooks.ts`, `src/data/roster-seed.ts`, and `src/data/vessel-gallery.ts`.
- Full technical spec at `docs/superpowers/specs/2026-12-20-sur-la-mer-voyage-site-design.md`.
- Real vessel & crew photography live in `public/images/vessel/` (9 authentic photographs of *S/V Sur La Mer* in Santa Barbara Harbor, flying her asymmetrical spinnaker underway, helm watch in the Santa Barbara Channel, anchored in turquoise Channel Islands coves, dinghy beach landings, stern davits/tender, and cockpit brunch).

## Product Principles

1. **Joy First, Seamanship Second (Both Real):** Win the heart in the first viewport with adventure and warmth, then earn total trust with real marine meteorology, polars, and hardware.
2. **Every Harbor Sells Itself:** Each of the 12 ports and 36+ anchorages feels like an invitation you would regret declining, anchored in real local festivals and steps-from-the-dock stays.
3. **Zero Friction From Excitement to RSVP:** Any port, matcher card, or playbook flows cleanly into `/join?port=<slug>` with zero login walls.
4. **Honest Bluewater Reality:** Never gloss over gap winds, Schengen clocks, soft duffels, or night watches—transparency makes families feel safer and sailors respect the skipper.
