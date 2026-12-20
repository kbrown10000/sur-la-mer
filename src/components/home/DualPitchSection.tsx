import Link from 'next/link';

export default function DualPitchSection() {
  const saltPerks = [
    { title: 'Passage Watch-Standing', desc: 'True double-watch 4-on / 8-off rotation under shooting stars and ocean dawns.' },
    { title: 'Downwind Trade Sleigh Rides', desc: 'Fly the asymmetrical cruising spinnaker in sock & pole-out the genoa in 18–25 kt trades.' },
    { title: 'Passage Badges of Honor', desc: 'Baja Ha-Ha run (860 NM), Panama Canal lock line-handling, and the Azores transatlantic crossing (1,850 NM).' },
    { title: 'Advanced Navigation & Weather', desc: 'Starlink real-time GRIB routing, PredictWind weather routing, and radar night collision watch.' },
  ];

  const familyPerks = [
    { title: 'Step Directly Onto the Boat', desc: 'Fly into international hubs (Cabo, Panama City, Nassau, Bermuda, Naples) and meet us steps from the terminal.' },
    { title: 'Private 3-Cabin Comfort', desc: 'Forward owner’s suite with walk-around island queen & en-suite stall shower, plus twin private aft double cabins.' },
    { title: 'Turquoise Lagoon Paradise', desc: 'Drop the swim platform ladder into 80°F crystal water in the Exumas, San Blas, and Amalfi.' },
    { title: 'Boutique Dining & Culture', desc: 'Dinghy ashore for beachside grilled lobster, cliffside trattorias, and world-class wine cellars.' },
  ];

  return (
    <section className="space-y-6">
      <div className="text-center max-w-3xl mx-auto space-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/10 px-3 py-1 text-xs font-mono font-medium text-amber-400 border border-amber-400/20">
          ⛵ Two Ways to Move the Blue Dot
        </span>
        <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
          Whether You Stand Watch or Sip Limoncello
        </h2>
        <p className="text-xs sm:text-sm text-slate-300">
          S/V Sur La Mer is outfitted to deliver both serious ocean seamanship and unforgettable boutique harbor rendezvous for visiting family and friends.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left Card: Offshore Salt Crew */}
        <div className="relative overflow-hidden rounded-2xl border border-[#1e3a54] bg-gradient-to-b from-[#0b2239] via-[#081726] to-[#040d16] p-6 sm:p-8 flex flex-col justify-between shadow-2xl">
          {/* Subtle accent glow */}
          <div className="absolute top-0 right-0 w-48 h-48 bg-[#0284c7]/10 blur-3xl pointer-events-none rounded-full" />

          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#38bdf8]/15 px-3 py-1 text-xs font-mono font-bold text-[#38bdf8] border border-[#38bdf8]/30">
                FOR OFFSHORE SAILORS
              </span>
              <span className="text-2xl">🌊</span>
            </div>

            <div>
              <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                The Offshore Salt Crew
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Log real offshore nautical miles, refine your blue water seamanship, and feel the raw magic of mid-ocean passages.
              </p>
            </div>

            <div className="space-y-3.5 pt-2">
              {saltPerks.map((perk) => (
                <div key={perk.title} className="flex items-start gap-3 text-xs">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0e2a47] text-[#38bdf8] font-bold">
                    ✓
                  </span>
                  <div>
                    <div className="font-bold text-white">{perk.title}</div>
                    <div className="text-slate-400 mt-0.5">{perk.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-[#182b3d] bg-[#081726] p-3.5 text-xs text-slate-300 font-mono">
              <span className="text-amber-400 font-semibold">Gear Provided: </span>
              Inflatable Spinlock Deckvests + tethers, jacklines, Starlink Wi-Fi for GRIBs, full galley watch-meals.
            </div>
          </div>

          <div className="pt-8">
            <Link
              href="/join?type=sail_leg"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#38bdf8] px-5 py-3 text-center text-xs font-bold text-[#081726] shadow-lg shadow-[#38bdf8]/20 hover:scale-[1.02] active:scale-95 transition"
            >
              <span>Apply for an Offshore Passage Berth →</span>
            </Link>
          </div>
        </div>

        {/* Right Card: Visiting Family & Island Hoppers */}
        <div className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-b from-[#182b3d]/90 via-[#0b2239] to-[#040d16] p-6 sm:p-8 flex flex-col justify-between shadow-2xl">
          {/* Subtle accent glow */}
          <div className="absolute top-0 right-0 w-48 h-48 bg-amber-500/10 blur-3xl pointer-events-none rounded-full" />

          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-mono font-bold text-amber-400 border border-amber-400/30">
                FOR FAMILY &amp; FRIENDS
              </span>
              <span className="text-2xl">🥂</span>
            </div>

            <div>
              <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                Visiting Family &amp; Island Hoppers
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Zero sailing experience required. Fly in on easy direct flights, stay in luxury cabins, and explore postcard harbors with us.
              </p>
            </div>

            <div className="space-y-3.5 pt-2">
              {familyPerks.map((perk) => (
                <div key={perk.title} className="flex items-start gap-3 text-xs">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 font-bold">
                    ✓
                  </span>
                  <div>
                    <div className="font-bold text-white">{perk.title}</div>
                    <div className="text-slate-400 mt-0.5">{perk.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-amber-500/20 bg-[#081726] p-3.5 text-xs text-slate-300 font-mono">
              <span className="text-[#38bdf8] font-semibold">Visitor Comfort: </span>
              Stand-up paddleboards, snorkeling sets, tender with 15HP outboard, en-suite hot water showers, Starlink FaceTime.
            </div>
          </div>

          <div className="pt-8">
            <Link
              href="/join?type=port_visit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 px-5 py-3 text-center text-xs font-bold text-[#081726] shadow-lg shadow-amber-400/20 hover:scale-[1.02] active:scale-95 transition"
            >
              <span>RSVP for a Port Visit Rendezvous →</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
