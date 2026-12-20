import Link from 'next/link';

export default function HeroSection() {
  const stats = [
    { label: 'Total Distance', value: '9,350', unit: 'NM', desc: 'Across 4 seas & oceans' },
    { label: 'Canonical Ports', value: '12', unit: 'STOPS', desc: 'From California to Italy' },
    { label: 'Anchorages', value: '30+', unit: 'CALETAS', desc: 'Cays, islands & fjords' },
    { label: 'Voyage Window', value: '10', unit: 'MONTHS', desc: 'Late Oct 2027 – Aug 2028' },
  ];

  const routeBadges = [
    { name: 'Pacific Sleigh Ride', loc: 'California → Mexico' },
    { name: 'Panama Canal Transit', loc: 'Pacific → Caribbean' },
    { name: 'Tropical Island Hop', loc: 'Cayman → Bahamas' },
    { name: 'Transatlantic Leap', loc: 'Bermuda → Azores' },
    { name: 'Med Grand Finale', loc: 'Gibraltar → Amalfi' },
  ];

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#061320] via-[#081726] to-[#0b2239] pt-12 pb-16 md:pt-20 md:pb-24 border-b border-[#182b3d]">
      {/* Background glow effects */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-gradient-to-tr from-[#0284c7]/20 via-[#38bdf8]/15 to-transparent blur-3xl pointer-events-none rounded-full" />
      <div className="absolute top-1/2 right-10 w-[400px] h-[300px] bg-amber-500/10 blur-3xl pointer-events-none rounded-full" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="space-y-6 text-center max-w-4xl mx-auto">
          {/* Top Vessel Badge */}
          <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-[#1e3a54] bg-[#0b2239]/90 px-3.5 py-1 text-xs text-slate-300 shadow-md">
            <span className="flex h-2 w-2 rounded-full bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]" />
            <span className="font-semibold text-white">S/V SUR LA MER</span>
            <span className="text-slate-500">•</span>
            <span className="font-mono text-[#38bdf8]">Jeanneau Sun Odyssey 49</span>
            <span className="hidden sm:inline text-slate-500">•</span>
            <span className="hidden sm:inline text-amber-400 font-mono">Starlink Maritime Gen 3</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl leading-[1.15]">
            Move the Blue Dot: <br className="hidden sm:block" />
            <span className="bg-gradient-to-r from-[#38bdf8] via-[#67e8f9] to-[#f59e0b] bg-clip-text text-transparent">
              Santa Barbara to Italy
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-3xl mx-auto">
            A 9,350 nautical mile bluewater expedition across 12 world-class ports and 30+ secluded anchorages. Timed with surgical precision through the Pacific trades, Panama Canal dry season, Bahamas sandbanks, Azores High westerlies, and Italian Mediterranean summer.
          </p>

          {/* Route Flow Badges */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {routeBadges.map((badge, idx) => (
              <div
                key={badge.name}
                className="flex items-center gap-1.5 rounded-lg border border-[#182b3d] bg-[#0b2239]/70 px-2.5 py-1 text-[11px] text-slate-300 backdrop-blur"
              >
                <span className="font-mono text-[#38bdf8] font-bold">{idx + 1}.</span>
                <span className="font-medium text-white">{badge.name}</span>
                <span className="text-[10px] text-slate-500 hidden sm:inline">({badge.loc})</span>
              </div>
            ))}
          </div>

          {/* Dual CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link
              href="/join"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#0284c7] via-[#0ea5e9] to-[#38bdf8] px-7 py-3.5 text-sm font-extrabold text-[#081726] shadow-xl shadow-[#38bdf8]/25 transition-all hover:scale-105 active:scale-95 group"
            >
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </span>
              <span>Claim Your Berth or Port Visit</span>
              <span className="text-xs font-mono bg-[#081726]/20 px-2 py-0.5 rounded-md group-hover:translate-x-0.5 transition-transform">
                RSVP Open →
              </span>
            </Link>

            <a
              href="#passage-command"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#1e3a54] bg-[#0e2a47]/70 px-6 py-3.5 text-sm font-bold text-slate-200 hover:text-white hover:bg-[#0e2a47] hover:border-[#38bdf8] transition-all"
            >
              <span>Explore Passage Chart &amp; HUD</span>
              <svg className="w-4 h-4 text-[#38bdf8]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </a>
          </div>

          {/* Vessel Comfort Teaser */}
          <div className="pt-2 text-xs text-slate-400 font-mono">
            3 Private Cabins • Dual-Helm Cockpit • 800W Solar + Hydrogenerator • 60L/hr Watermaker
          </div>
        </div>

        {/* Stats Grid */}
        <div className="mt-14 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="group relative overflow-hidden rounded-2xl border border-[#182b3d] bg-gradient-to-b from-[#0b2239] to-[#081726] p-4 sm:p-5 transition hover:border-[#38bdf8]/50"
            >
              <div className="text-xs font-semibold tracking-wider uppercase text-slate-400">
                {stat.label}
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-4xl font-extrabold font-mono text-white tracking-tight">
                  {stat.value}
                </span>
                <span className="text-xs sm:text-sm font-mono font-bold text-[#38bdf8]">
                  {stat.unit}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {stat.desc}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
