import Link from 'next/link';
import { Anchor, Compass, Check, ArrowRight, Sun } from 'lucide-react';

export default function DualPitchSection() {
  const saltPerks = [
    {
      title: 'Real Offshore Watch-Standing',
      desc: '4-on / 8-off double-watch rotations under open-ocean stars and trade-wind sunrises.',
    },
    {
      title: 'Downwind Sleigh Rides',
      desc: 'Fly the asymmetrical cruising spinnaker and poled-out genoa across 18–25 kt trades.',
    },
    {
      title: 'Bucket-List Sea Badges',
      desc: 'Baja 860 NM run, Panama Canal lock line-handling, and the 1,850 NM Azores transatlantic.',
    },
    {
      title: 'Modern Bluewater Tech',
      desc: 'Starlink Gen 3 GRIB weather routing, PredictWind offshore models, and Doppler radar.',
    },
  ];

  const familyPerks = [
    {
      title: 'Fly Right Into the Harbor',
      desc: 'Direct flights to Cabo, Panama City, Nassau, Bermuda, Palma, and Naples — step onto the dinghy dock.',
    },
    {
      title: 'Three Private Staterooms + Harborfront Stays',
      desc: 'Stay aboard in our Jeanneau 49 private double cabins or book curated waterfront suites steps from the marina.',
    },
    {
      title: 'Warm Turquoise Anchorages',
      desc: 'Drop the swim ladder into 80°F water in the Exumas, San Blas reefs, Mallorca caletas, and Capri.',
    },
    {
      title: 'Festivals, Lobsters & Cliffside Wine',
      desc: 'Time your visit with SailFest, Nit de Sant Joan bonfires, Ravello concerts, and Amalfi limoncello.',
    },
  ];

  return (
    <section className="space-y-8">
      <div className="max-w-3xl space-y-2">
        <h2 className="font-display text-4xl sm:text-5xl tracking-[0.03em] text-[#09384E] leading-none">
          STAND WATCH AT SEA OR RENDEZVOUS IN HARBOR
        </h2>
        <p className="text-sm sm:text-base text-[#2D4E5E]">
          Two ways to move the blue dot: log serious bluewater miles on deck, or fly in with zero sailing experience for sunlit island weeks and legendary harbor celebrations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Offshore Salt Crew — Deep Pelagic Navy Chartroom Panel */}
        <div className="rounded-2xl border-2 border-[#09384E] bg-[#09384E] text-[#EDF1ED] p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-md">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-[#1B576E] pb-4">
              <div className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                FOR OFFSHORE SAILORS
              </div>
              <Compass className="h-6 w-6 text-[#C39F58]" />
            </div>

            <div>
              <h3 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#FAFBF4]">
                THE OFFSHORE SALT CREW
              </h3>
              <p className="text-sm text-[#CBE3E6] mt-1">
                Log real ocean passages, sharpen your offshore seamanship, and earn your stripes across two oceans.
              </p>
            </div>

            <ul className="space-y-3.5">
              {saltPerks.map((perk) => (
                <li key={perk.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1B576E] text-[#C39F58]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[#FAFBF4]">{perk.title}</div>
                    <div className="text-xs text-[#A5CED4] mt-0.5 leading-relaxed">{perk.desc}</div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="rounded-xl border border-[#1B576E] bg-[#062535] p-3.5 text-xs font-mono text-[#CBE3E6]">
              <span className="text-[#C39F58] font-bold">GEAR PROVIDED: </span>
              Spinlock Deckvests + tethers, jacklines, PredictWind GRIBs, full watch-galley provisioning.
            </div>
          </div>

          <Link
            href="/join?type=sail_leg"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D84F29] px-5 py-3.5 text-sm font-bold text-[#FAFBF4] hover:bg-[#BD3F1D] transition-colors"
          >
            <span>Apply for an Offshore Passage Berth</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Visiting Family & Friends — Warm Sunlit Sailcloth & Brass Panel */}
        <div className="rounded-2xl border-2 border-[#B08B4B] bg-[#FAFBF4] text-[#09384E] p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-sm">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-[#D4D7C5] pb-4">
              <div className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                FOR VISITING FAMILY &amp; FRIENDS
              </div>
              <Sun className="h-6 w-6 text-[#B08B4B]" />
            </div>

            <div>
              <h3 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E]">
                HARBOR RENDEZVOUS &amp; ISLAND HOPPING
              </h3>
              <p className="text-sm text-[#2D4E5E] mt-1">
                Zero sailing experience required. Fly straight into paradise, enjoy calm day sails, and toast sunsets in historic ports.
              </p>
            </div>

            <ul className="space-y-3.5">
              {familyPerks.map((perk) => (
                <li key={perk.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E8EBD8] text-[#8C6B2C]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[#09384E]">{perk.title}</div>
                    <div className="text-xs text-[#2D4E5E] mt-0.5 leading-relaxed">{perk.desc}</div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5 text-xs font-mono text-[#2D4E5E]">
              <span className="text-[#09384E] font-bold">ONBOARD COMFORT: </span>
              Paddleboards, snorkel kits, 15HP dinghy tender, hot en-suite showers, Starlink FaceTime.
            </div>
          </div>

          <Link
            href="/join?type=port_visit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#09384E] px-5 py-3.5 text-sm font-bold text-[#FAFBF4] hover:bg-[#0E465F] transition-colors"
          >
            <Anchor className="h-4 w-4 text-[#C39F58]" />
            <span>RSVP for a Harbor Visit Rendezvous</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
