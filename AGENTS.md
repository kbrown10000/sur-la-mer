# AGENTS.md — S/V Sur La Mer (`sur-la-mer`)

Workspace instructions for coding agents working in `kbrown10000/sur-la-mer` (Next.js 15 App Router, React 19, TypeScript, Tailwind CSS 3, MapLibre GL, Supabase, Vitest).

## UI/UX & Usability Workflow

- **New Features & Views:** Before building new dashboard views, route planners, dossier sections, data tables, or complex forms, invoke `ui-ux-pro-max` and read `design-system/MASTER.md` (plus `DESIGN.md` for editorial context and any route override in `design-system/pages/<route>.md`) so colors, typography, spacing, and component states remain consistent. Skip `ui-ux-pro-max` for pure backend, API route, Supabase schema, or test-only changes.
- **Logic Protection:** Never alter API hooks, Supabase client/server queries, route handlers (`src/app/api/**`), crew auth flows, GPX/route calculation logic, or state management while applying UI refinements or accessibility fixes.
- **Pre-PR Usability Check:** After implementing interactive flows, modals, drawers, forms, tables, or map controls, run `web-design-guidelines` against all modified files in `src/app/` and `src/components/` to catch focus-trap, contrast, keyboard-navigation, and ARIA issues.

## Project Design Guardrails

Follow `design-system/MASTER.md` and `DESIGN.md` ("The Sunlit Hydrographic Chartroom"):
- **Daylight Paper Ground:** Keep routes on `sailcloth-100` (`#F2F4E7`) and `sailcloth-50` (`#FAFBF4`), using `pelagic-900` (`#09384E`) selectively for telemetry strips, dark instrument panels, and the footer. Never introduce dark-mode-only pages or neon glows.
- **Signal-Buoy Coral Discipline:** Reserve `coral-500` (`#D84F29`) strictly for primary CTAs, live route beacons, and urgent alerts.
- **Tabular Telemetry:** Apply `tabular-nums` (`font-mono` or `font-display`) to all coordinates, nautical miles, wind speeds, polar tables, and counters.
- **Clean Vector Icons:** Use `lucide-react` or custom maritime SVGs—never raw Unicode emojis in UI controls, tabs, or badges.
- **No Thick Left-Border Callouts or Pill Kickers:** Keep section kickers as bare uppercase monospace text (`brass-700` on `sailcloth-100` ground, `brass-600` on `sailcloth-50` cards, `brass-400` on pelagic) and cards with crisp `1px` `sailcloth-300` rules. Follow `design-system/MASTER.md` §6.1 for canonical selected-state contrast across tabs, toggles, cards, table rows, and `<ChartSelect>` dropdowns.

## Verification Before Completion

Run and confirm passing output before claiming work is ready:
- `npm run test` — Vitest unit suite
- `npm run lint` — Next.js ESLint checks
- `npm run build` — Production Next.js typecheck & build
