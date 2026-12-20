# S/V Sur La Mer — Santa Barbara to Italy Voyage Hub (Design Spec)

**Date:** 2026-12-20  
**Vessel:** *S/V Sur La Mer* — Jeanneau Sun Odyssey 49 (Deep Keel Bluewater Cruiser)  
**Voyage:** Santa Barbara, CA → Amalfi Coast, Italy (~9,350 NM • 12 Ports • Target Window: Late Oct 2027 – Aug 2028)  
**Brand Theme:** **"Move the Blue Dot"** — Rejecting the Google Maps couch-dreamer trap and inviting real crew and families aboard an unforgettable trans-oceanic crossing.  
**Hosting & Repo:** GitHub (`kbrown10000/sur-la-mer`) → Vercel Production (`kbrown10000`) + Supabase Postgres (`us-west-1`)

---

## 1. Intent & The "Why"

This is a **real upcoming bluewater voyage** aboard *S/V Sur La Mer*, a Jeanneau Sun Odyssey 49 sailing ~9,350 nautical miles from Santa Barbara, California, through the Panama Canal, up the western Caribbean and Bahamas via the Gulf Stream, across the North Atlantic via Bermuda and the Azores, through the Strait of Gibraltar, and into the Balearics, Sardinia, Capri, and the Amalfi Coast of Italy.

The site exists to serve **two distinct audiences** and accomplish **one overarching mission — sell the trip and convert dreamers into confirmed crew and visiting families**:

1. **Offshore Sailors & Passage Crew ("The Technical Command Deck"):** Give serious sailors confidence that this passage is meteorologically sound, technically researched, and professionally prepared — covering seasonal wind/current routing, dual-hurricane avoidance, Jeanneau 49 polars and systems, gap-wind & Azores High tactics, Panama Canal lock choreography, Iberian orca protocols, customs/Schengen timing, and provisioning/watch-bill math.
2. **Visiting Families, Partners & Friends ("The Dream-Maker & Port Visit Hub"):** Demystify life aboard a 49-foot sailboat and make joining a coastal leg or flying out to meet the boat in port feel effortless, safe, and irresistible — with realistic flight logistics from SBA/LAX/US hubs, curated hotels/villas, unforgettable local adventures, food & drinks, kid/non-sailor comfort tips, and a live **"Claim a Berth / Meet Us in Port"** board where seeing other people sign up creates unstoppable momentum.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Emotional conversion:** Make any friend, sailor, or family member who opens the site immediately want to book a flight or claim a bunk — anchored by the **"Move the Blue Dot"** narrative.
- **Serious marine accuracy:** Every leg's distance, seasonal window, prevailing winds, sea state, ocean currents, hurricane-avoidance logic, Jeanneau 49 specs/polars, canal procedures, and customs rules must hold up under scrutiny from experienced offshore skippers.
- **Per-anchorage signature branding:** Every single one of the 12 ports and its key anchorages must have its own distinct visual micro-brand that *sells that stop* — bespoke color palette/gradient, custom nautical passport stamp/emblem, punchy campaign tagline, "Why You'll Regret Missing This Stop" pitch, and individually branded anchorages (e.g., Baja sunset terracotta for Cabo's *El Arco*, neon reef turquoise for San Blas's *Hollandes Cays*, pink-sand & navy for *St. George's Bermuda*, volcanic basalt & hydrangea blue for *Horta Azores*, Amalfi lemon gold & cobalt for *Capri & Positano*).
- **Effortless family trip-planning:** Every single one of the 12 ports must have actionable visit logistics (nearest airport code, flight duration from California, marina/anchorage transfer, lodging tiers, adventures, restaurants, and budget ballparks).
- **Live social proof (Supabase):** Visitors can submit a **"Claim a Berth"** (sailing crew) or **"Meet Us in Port"** (family/friends) RSVP, and confirmed/pending interest appears live on the public voyage roster without ever exposing private contact info (email/phone).
- **Easy date & voyage customization:** All departure dates, boat details, skipper contact info, and port schedules live in a single strongly typed config module so shifting departure dates or tweaking berth capacity takes seconds.

### Non-Goals (Explicitly Out of Scope for v1)
- No online payments, deposits, or commercial charter booking engine (this is a private friends-and-family voyage, not a charter business).
- No live AIS MMSI vessel-tracking API integration or captain's photo blog CMS in v1 (those can be added cleanly right before casting off in Santa Barbara).
- No user accounts / password login walls for guests (submitting an RSVP must be frictionless; skipper moderation is handled via Supabase dashboard or a simple protected admin route/key).

### Anti-Goals (What Would Make This a Failure)
- **Generic travel-brochure fluff:** Shallow 2-sentence port blurbs or inaccurate sailing weather (e.g., routing dead upwind through the Caribbean trades or sailing during peak hurricane season).
- **PII leakage:** Exposing friends' or family members' emails or phone numbers in public API responses, client bundles, or open Supabase tables.
- **Desktop-only map trap:** Interactive charts or maps that clip, overflow, or break on mobile phones (family members will open this link from group texts on iPhones!).
- **Boring corporate UI:** Looking like a plain SaaS template instead of an atmospheric, high-craft nautical expedition site.

---

## 3. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **Option A: Next.js (Vercel) + Supabase Live Roster** | Full multi-page Next.js App Router site on GitHub → Vercel with interactive Canvas/SVG visualizations, 12 deep-dive port routes, and Supabase Postgres backing live Crew Berth & Family Port-Visit RSVPs. | Requires provisioning 1 dedicated Supabase project + env vars on Vercel, in exchange for real-time social proof as berths and port meetups fill up. | **SELECTED** (chosen by user) |
| **Option B: Next.js Static Showcase (Zero DB)** | Identical frontend visuals and research, but RSVPs generate a pre-filled email/WhatsApp dispatch and roster updates require manual Git commits. | Zero backend/secrets to manage, but loses live social-proof momentum when friends claim legs. | Not chosen |
| **Option C: Full Underway Tracker Platform** | Option A + live Open-Meteo marine feeds, AIS MMSI vessel tracking, and authenticated Captain's Log CMS. | Heavier upfront scope for underway features unused until departure; better added as a v2 milestone before casting off. | Deferred to v2 |

---

## 4. Constraints & Technical Stack

- **Framework:** Next.js 15+ (App Router), React 19, TypeScript (strict), Tailwind CSS v4.
- **Visualizations:** Zero heavy third-party map-tile keys required — custom HiDPI HTML5 `<canvas>` animated wind-field/ocean-current/hurricane Mercator map + crisp interactive inline `<svg>` seasonal passage graphs, Jeanneau 49 polar plots, and interactive 3-cabin yacht deck plan.
- **Database & API:** Dedicated Supabase Postgres project (`sur-la-mer`, region `us-west-1` under existing org `xybcovwawupvnzoqhtbd`).
  - All writes go through validated Next.js Route Handlers (`POST /api/rsvp`) using Zod validation, basic honeypot + IP rate limiting, and the server-side Supabase client (`SUPABASE_SERVICE_ROLE_KEY`, strictly server-only, never `NEXT_PUBLIC_`).
  - Public reads query strictly non-PII columns from `roster_entries` (RLS enabled; `anon` has `SELECT` only on non-PII `roster_entries`; private contact data lives in `rsvp_contacts` with RLS denying all `anon`/`authenticated` reads).
  - Graceful fallback: If Supabase env vars are absent during local preview/build, pages still render cleanly with seeded skipper/voyage baseline data and clear status messaging.
- **Deployment & CI:**
  - GitHub repository: `kbrown10000/sur-la-mer` (pushed from `c:\AI Folders\BlueDot`).
  - Vercel production deployment linked to GitHub (`kbrown10000`), with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` set via Vercel env vars.
  - Automated checks: TypeScript typecheck, Vitest unit tests (voyage calculations, provisioning math, API validation), and `next build` verification.
- **Responsive & Accessible:** First-class mobile experience (360px+) and desktop widescreen experience, dark nautical primary aesthetic ("Deep Ocean Night Watch" with warm compass-gold & turquoise highlights, high contrast WCAG AA readability).

---

## 5. Information Architecture & Page Blueprint

### Navigation Shell (Persistent Top Bar + Mobile Drawer)
- Brand mark: **S/V SUR LA MER** (`Move the Blue Dot` subtle subtitle)
- Links: `Voyage Map` (`/`), `12 Ports` (`/ports`), `The Yacht` (`/yacht`), `Playbook & Prep` (`/playbook`), and highlighted CTA button **`Join / Visit`** (`/join`) showing live claimed-berth badge count.

### Route 1: `/` — Home & Voyage Command Center
1. **Cinematic "Move the Blue Dot" Hero:**
   - Visual hook contrasting a static pulsing blue dot in Santa Barbara vs. the glowing 9,350 NM arc to Italy.
   - Headline selling the audacity and joy of the trip + live trip stats strip (`9,350 NM`, `12 Ports`, `10 Months`, `Jeanneau 49`, `0% Peak Hurricane Exposure`).
   - Dual CTAs: **"Claim Your Leg / Port Visit"** (`/join`) and **"Explore the Route"** (smooth-scroll to live map).
2. **Interactive Animated Ocean Wind-Field & Hurricane-Avoidance Map:**
   - Full-featured Canvas Mercator chart (`126°W` to `20.5°E`, `4°N` to `47.2°N`) with Play/Pause voyage simulation, speed control (`1× / 2× / 3.5×`), Month Scrubber (`Oct 2027 → Aug 2028`), layer toggles (`Wind Streamlines`, `Ocean Currents`, `Storm Zones`, `Sailor Waypoints`, `Port Labels`), clickable glowing primary port beacons + **en-route iconic sailor waypoint pins** (e.g., *Turtle Bay*, *Barra de Navidad*, *Huatulco*, *Las Perlas*, *Providencia*, *Dry Tortugas*, *Lagos/Algarve*, *Formentera*, *La Maddalena*, *Ponza*, *Capri*), and animated *S/V Sur La Mer* sailing icon.
   - Synchronized **Live Telemetry HUD** (Active Season Window, Miles Logged, Prevailing Wind, J49 Speed/Point of Sail, Water/Air Temp, Hurricane Risk).
3. **Synchronized Multi-Layer Passage Graph (SVG):**
   - Plots across all 12 stops: Wind Speed Band (kts) + wind direction arrows, *Sur La Mer* Expected Speed curve (kts), Off-Season Hurricane Danger envelope (proving why our schedule threads the safe valley), and Port Fun Index. Clicking any column syncs the map and port preview card.
4. **"Which Leg Fits You?" Interactive Experience Matcher:**
   - Instant filter pills for visitors & sailors: `🌊 Offshore Ocean Crossing`, `🏝️ Tropical Island Hopping`, `✈️ Easy Fly-In Family Port`, `🏄 Surf & Dive Paradise`, `🍷 Med Summer Finale`.
   - Displays matching legs with flight ease, sea-state rating, berth availability, and direct link to `/ports/[slug]` or `/join?port=<slug>`.
5. **Dual-Audience Pitch Section ("Two Ways to Be Part of Sur La Mer"):**
   - Side-by-side pitch cards: **Sailing Crew** (stand night watches, trim the asym spinnaker, lock through Panama, paint Horta's seawall) vs. **Family & Port Visitors** (skip the ocean swells, fly direct into Cabo, Panama, Exumas, Mallorca, or Naples, stay at hand-picked villas, day-sail with us, and dine ashore).
6. **Live Crew & Family Roster Strip:**
   - Live Supabase-backed ticker/grid showing who has already claimed berths or port meetups across the route + CTA to add your name.

### Route 2: `/ports` & `/ports/[slug]` — 12 Deep-Dive Port Dossiers
The 12 canonical ports (with URL slugs):
1. `santa-barbara` — Santa Barbara, CA (Late Oct 2027 • Launch • 0 NM)
2. `cabo-san-lucas` — Cabo San Lucas, Baja Sur (Early Nov 2027 • 860 NM • 5.2d)
3. `zihuatanejo` — Zihuatanejo, Mexico (Late Nov–Dec 2027 • 650 NM • 4.3d)
4. `costa-rica` — Bahía Drake & Golfo Dulce, Costa Rica (Jan 2028 • 1,220 NM • 8.0d)
5. `panama-san-blas` — Panama Canal & San Blas Islands (Feb 2028 • 510 NM • 3.6d)
6. `grand-cayman` — George Town, Grand Cayman (Early Mar 2028 • 610 NM • 3.8d)
7. `exuma-cays` — Exuma Cays, Bahamas (Late Mar–Apr 2028 • 790 NM • 4.8d)
8. `bermuda` — St. George's, Bermuda (Late Apr–May 10, 2028 • 830 NM • 5.1d)
9. `horta-azores` — Horta, Faial, Azores (May 12–Jun 1, 2028 • 1,850 NM • 11.8d)
10. `gibraltar` — Gibraltar & The Strait (Early Jun 2028 • 1,030 NM • 6.4d)
11. `mallorca` — Mallorca & Menorca, Balearics (Late Jun 2028 • 440 NM • 2.9d)
12. `amalfi-italy` — Sardinia → Capri & Amalfi Coast, Italy (Jul–Aug 2028 • 560 NM • 3.7d)

- **`/ports` Master Directory:** Filterable/searchable gallery of **12 uniquely branded Port Poster Cards** (each styled in its own signature anchorage color palette, custom SVG passport stamp/crest, and pitch hook) + full comparison matrix table (season, NM, passage days, difficulty rating, airport code, berth availability, family score).
- **`/ports/[slug]` Dedicated Port Hub (Custom-Branded Per Anchorage):**
  - **Bespoke Anchorage Brand Hero:** Dynamically themed in that port's signature palette & atmospheric gradient, featuring a custom SVG nautical passport stamp/burgee emblem, bold campaign title (e.g. *"365 PALM PARADISE — SAN BLAS"*, *"MID-ATLANTIC SAILORS' MECCA — HORTA"*, *"LIMONCELLO CLIFF FINALE — AMALFI"*), a punchy *"Why You'll Regret Missing This Stop"* sales hook, exact coordinates, seasonal dates, berth availability meter, and prev/next port navigation.
  - **Branded Anchorages & Iconic En-Route Sailor Stops Showcase:** Each port hub showcases **3–4 named anchorages & legendary en-route sailor stops** along that leg as individually branded mini-cards (each with its own vibe badge, coordinates, depth/holding, and what makes dropping the hook there a cruiser legend):
    1. *Santa Barbara:* Santa Barbara Harbor, Pelican Bay (Santa Cruz Island), Painted Cave
    2. *Cabo San Lucas:* Bahía Tortugas (Turtle Bay), Bahía Santa María, Medano Bay / El Arco, Isla Espíritu Santo (La Paz side-trip)
    3. *Zihuatanejo:* La Cruz / Banderas Bay, Tenacatita Jungle River, Barra de Navidad (French Baker!), Playa La Ropa (Zihua)
    4. *Costa Rica:* Bahías de Huatulco (Tehuantepec staging), Playas del Coco, Bahía Drake, Golfo Dulce & Pavones
    5. *Panama & San Blas:* Isla Coiba Marine Reserve, Las Perlas (Contadora), Panama Canal (Gatun Lake), Hollandes & Coco Bandero Cays
    6. *Grand Cayman:* Providencia Island (Colombia's secret sailor jewel!), George Town Moorings, North Sound / Stingray City
    7. *Exuma Cays:* Dry Tortugas (Fort Jefferson!), Key West / Bimini, Warderick Wells (Exuma Park), Staniel Cay & Compass Cay
    8. *Bermuda:* Eleuthera / Spanish Wells jump-off, St. George's Harbour (Town Cut), Castle Harbour
    9. *Horta, Azores:* Flores (waterfall landfall), Horta Seawall (Faial), Mount Pico & São Jorge, Angra do Heroísmo (Terceira)
    10. *Gibraltar:* Lagos & Benagil Sea Caves (Algarve), Cape St. Vincent, Tarifa, Gibraltar Ocean Village
    11. *Mallorca:* Formentera & Espalmador, Cabrera National Park, Sóller & Sa Calobra (Mallorca), Cala Macarella & Mahón (Menorca)
    12. *Italy Grand Finale:* La Maddalena & Costa Smeralda (Sardinia), Ponza (Pontine Islands), Ischia & Procida, Capri Faraglioni & Positano (+ Stromboli volcano bonus!)
  - **Mode Switcher (`All` | `🧭 Sailor Tech Dossier` | `🌴 Family & Visitor Guide`):**
    - **Sailor Tech Dossier:** Dynamic Jeanneau 49 Point-of-Sail Polar SVG, sail trim recommendation, weather & swell profile, current assist, anchorage/marina table (coordinates, depth, holding, VHF channel, protection), customs/clearance procedures & fees, fuel/water/provisioning/chandlery notes, and leg-specific tactical hazards (Tehuantepec/Papagayo gap winds, San Blas eyeball navigation, Azores High ridge routing, Iberian orca 20m depth rule, Balearic Posidonia seagrass rules).
    - **Family & Visitor Guide:** Nearest airport code + realistic flight time from LAX/SBA + airport-to-boat transfer details, **Where to Stay** (2–3 specific curated real hotels/villas/resorts), **Top 4–5 Unforgettable Fun & Adventures** (tagged `Dive`, `Surf`, `Eat & Drink`, `Bucket List`, `Family`, `Nightlife`), signature local food & drink, estimated 5-day land budget per person, best "Meet the Boat" days, and a direct **"Join Us in [Port]"** button linking to `/join?port=[slug]`.
  - **Who's Signed Up for This Port:** Live filtered Supabase roster for that exact stop!

### Route 3: `/yacht` — *S/V Sur La Mer* (Jeanneau Sun Odyssey 49 Technical Command Deck)
1. **Vessel Architecture & Specs Grid:** Full Jeanneau Sun Odyssey 49 specs (Philippe Briand hull design, LOA 14.98m / 49'1", Beam 4.49m / 14'8", Draft 2.15m / 7'1" deep keel, Displacement 12,600 kg, Ballast 3,750 kg, 112 m² sail area, Yanmar diesel, 240L fuel + auxiliary deck jerry cans, 700L fresh water + watermaker).
2. **Interactive 3-Cabin + Saloon Deck & Berth Explorer (SVG):** Clickable compartments (Forward Owner's Suite, Port Aft Guest Cabin, Starboard Aft Guest Cabin, Saloon Convertible Berth, Galley, Nav Station, Cockpit & Swim Platform) explaining comfort, headroom, storage, en-suite heads, and which berths are best underway vs. at anchor.
3. **Interactive Jeanneau 49 Polar Performance Diagram (SVG):** Select True Wind Speed (`10 / 15 / 20 / 25 kts`) to inspect target boat speeds across True Wind Angles (`45°` to `180°`) and see optimal sail combinations.
4. **Offshore Systems, Safety & Spares Checklist:** Tabbed bluewater engineering matrix (`Sails & Rigging`, `Power & Water`, `Comms & Nav`, `Safety & Medical`, `Critical Spares`).
5. **Interactive Passage Provisioning & Watch-Bill Calculator:** Adjust Crew Count (`2–6`) and select any Leg → computes exact water usage (L/day vs. watermaker output), diesel reserve range, daily calorie/meal provisioning plan, and a rotating 3-on/6-off or 4-on/8-off offshore watch schedule!

### Route 4: `/playbook` — Deep Bluewater Playbooks & Family Prep
1. **Dual-Hurricane Avoidance & Meteorology Guide:** Visual month-by-month matrix explaining E. Pacific hurricane season, Atlantic hurricane season, Tehuantepec/Papagayo winter gap winds, Gulf Stream routing, Azores High spring ridge, and Med Maestrale.
2. **Panama Canal Transit Playbook:** Step-by-step timeline (agent booking, admeasurement, 4 line-handlers, 125-ft lines & tire fenders, Miraflores → Gatun Lake → Gatun Locks choreography, realistic fee breakdown ~$2,800–$3,500 total for a 49-footer).
3. **Iberian Orca Advisory & Gibraltar Strait Playbook:** Current GT Orca Atlántica shallow-water (<20m) transit recommendations, Gibraltar east-going tide timing, and VHF/traffic separation scheme (TSS) discipline.
4. **Customs, Permits & Schengen 90/180 Clock Tracker:** Country-by-country clearance rules (Mexico TIP/FMM, Costa Rica Zarpe, Panama Cruising Permit, Cayman/Bahamas Click2Clear, Bermuda SailClear, and **critical Schengen clock alert**: entering Horta, Azores starts the 90-day Schengen clock for US citizens — explaining how arrival in mid-May leaves ~90 glorious summer days through mid-August in Italy!).
5. **Family & First-Timer Onboarding Guide:** Honest "What Life Aboard Really Feels Like" FAQ, seasickness strategy (Scopolamine/Bonine + horizon/helm tips), Starlink remote-work realities, **Soft-Duffel-Only Packing Checklist** (interactive checkable list!), and transparent cost-sharing norms (kitty for food/fuel/marinas vs. flights/hotels).

### Route 5: `/join` — Claim a Berth / Meet Us in Port (Live Supabase Portal)
1. **Interactive Signup Form (`POST /api/rsvp`):**
   - Choose Participation Type: **⛵ Sail a Leg (Crew Berth)** or **✈️ Meet Us in Port (Family / Friends)** or **🔥 Both!**.
   - Select 1 or more target stops (pre-populated if coming from `/ports/[slug]`).
   - Display Name (shown publicly on roster), Party Size (`1–6`), Role/Experience (for crew: `Ocean Veteran`, `Coastal Sailor`, `Enthusiastic Rookie`), Lodging/Berth Preference, Public Hype Note (shown on roster!).
   - Private Contact: Email & optional Phone/WhatsApp (stored ONLY in locked `rsvp_contacts` table, clearly badged *"Private — Skipper only, never shown publicly"*).
   - Instant confirmation view with shareable summary card + immediately refreshed live roster!
2. **Live Voyage Roster & Berth Availability Board:**
   - Displays all 12 ports with: Max Guest Berths (default `4` guest berths across the 2 aft cabins alongside the skipper's forward suite), Currently Claimed Crew Berths, Visiting Family Count, and expandable public hype cards from everyone who has signed up!

---

## 6. Database Schema & Security Model (Supabase Postgres)

Two tables in `public` schema with strict RLS enabled on both:

1. **`public.roster_entries`** (publicly readable non-PII roster):
   - `id uuid primary key default gen_random_uuid()`
   - `display_name text not null` (length 2..60)
   - `participation_type text not null check (participation_type in ('sail_leg', 'port_visit', 'both'))`
   - `port_slugs text[] not null` (validated against canonical 12 port slugs)
   - `party_size integer not null default 1 check (party_size between 1 and 8)`
   - `sailing_experience text check (sailing_experience in ('ocean_veteran', 'coastal_sailor', 'enthusiastic_rookie', 'land_lover'))`
   - `hype_note text` (max 280 chars)
   - `status text not null default 'interested' check (status in ('confirmed', 'interested', 'skipper'))`
   - `created_at timestamptz not null default now()`
   - **RLS Policies:**
     - `SELECT`: `TO anon, authenticated USING (true)` (contains ZERO PII).
     - `INSERT` / `UPDATE` / `DELETE`: No policy for `anon`/`authenticated` (all mutations happen strictly through server-side Next.js Route Handlers using service role after Zod + honeypot + rate-limit validation).

2. **`public.rsvp_contacts`** (strictly private skipper-only PII):
   - `id uuid primary key default gen_random_uuid()`
   - `roster_entry_id uuid not null references public.roster_entries(id) on delete cascade`
   - `email text not null`
   - `phone text`
   - `private_notes text`
   - `created_at timestamptz not null default now()`
   - **RLS Policies:** RLS enabled with **ZERO** policies for `anon` or `authenticated` — completely inaccessible via public Data API; only readable by skipper in Supabase Dashboard or service-role server calls.

3. **Initial Seed Row:** Seed 1 skipper row (`Captain & Crew • S/V Sur La Mer`, status `'skipper'`, all 12 ports) so the roster immediately feels alive on launch.

---

## 7. Decisions Left to the Builder

- Exact Tailwind typography scale, nautical SVG iconography, and micro-animation polish (following the dark nautical "Deep Ocean Night Watch" theme with high-contrast legibility).
- Exact polar lookup interpolation math and provisioning formula constants (must be unit-tested and realistic for a Jeanneau Sun Odyssey 49).
- Rate-limiting implementation inside `POST /api/rsvp` (lightweight in-memory / header guard + hidden honeypot field).
- Choice of test runner setup (Vitest + Testing Library) and component decomposition under `src/components/`, `src/data/`, and `src/lib/`.
