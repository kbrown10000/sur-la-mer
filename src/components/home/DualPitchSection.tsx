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
        <h2 className="font-serif font-bold text-3xl sm:text-4xl tracking-tight text-[#09384E] leading-tight">
          STAND WATCH AT SEA OR RENDEZVOUS IN HARBOR
        </h2>
        <p className="text-sm sm:text-base text-[#2D4E5E]">
          Two ways to move the blue dot: log serious bluewater miles on deck, or fly in with zero sailing experience for sunlit island weeks and legendary harbor celebrations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Offshore Salt Crew — Deep Pelagic Navy Chartroom Panel */}
        <div className="rounded-2xl border-2 border-[#09384E] bg-[#09384E] text-[#EDF1ED] overflow-hidden flex flex-col justify-between shadow-md">
          <div>
            {/* Real Helm Underway Header Photograph */}
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#062535] border-b border-[#1B576E]">
              <img
                src="/images/vessel/helm-santa-barbara-channel.jpg"
                alt="At the helm of S/V Sur La Mer underway across the Santa Barbara Channel"
                loading="lazy"
                style={{ objectPosition: '54% 24%' }}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[32%] bg-gradient-to-t from-[#09384E]/80 via-[#09384E]/25 to-transparent" />
              <div className="absolute bottom-3 left-6 right-6 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                  FOR OFFSHORE SAILORS
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#CBE3E6]">
                  Santa Barbara Channel · Underway
                </span>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-[#1B576E] pb-4">
                <div>
                  <h3 className="font-serif font-bold text-2xl sm:text-3xl tracking-tight text-[#FAFBF4]">
                    THE OFFSHORE SALT CREW
                  </h3>
                  <p className="text-sm text-[#CBE3E6] mt-1">
                    Log real ocean passages, sharpen your offshore seamanship, and earn your stripes across two oceans.
                  </p>
                </div>
                <Compass className="h-6 w-6 text-[#C39F58] shrink-0 mt-1" />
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
          </div>

          <div className="px-6 pb-6 sm:px-8 sm:pb-8 space-y-3">
            <Link
              href="/join?type=sail_leg"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#D84F29] px-6 py-3.5 text-sm font-bold text-[#FAFBF4] hover:bg-[#BD3F1D] shadow-sm transition-colors"
            >
              <span>Apply for an Offshore Passage Berth</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <div className="flex justify-center">
              <Link
                href="/passages"
                className="text-xs font-medium text-[#CBE3E6] hover:text-[#FAFBF4] underline decoration-[#C39F58] underline-offset-4 inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Review Passage Routing &amp; Trade Winds</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Visiting Family & Friends — Warm Sunlit Sailcloth & Brass Panel */}
        <div className="rounded-2xl border-2 border-[#B08B4B] bg-[#FAFBF4] text-[#09384E] overflow-hidden flex flex-col justify-between shadow-sm">
          <div>
            {/* Real Channel Islands Cockpit Brunch Header Photograph */}
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#E3F0F0] border-b border-[#D4D7C5]">
              <img
                src="/images/vessel/cockpit-brunch-channel-islands.jpg"
                alt="Fresh fruit platter and cockpit brunch aboard S/V Sur La Mer anchored off the Channel Islands"
                loading="lazy"
                style={{ objectPosition: '50% 38%' }}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[32%] bg-gradient-to-t from-[#062535]/80 via-[#062535]/25 to-transparent" />
              <div className="absolute bottom-3 left-6 right-6 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                  FOR VISITING FAMILY &amp; FRIENDS
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#FAFBF4]/90">
                  Channel Islands · At Anchor
                </span>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-[#D4D7C5] pb-4">
                <div>
                  <h3 className="font-serif font-bold text-2xl sm:text-3xl tracking-tight text-[#09384E]">
                    HARBOR RENDEZVOUS &amp; ISLAND HOPPING
                  </h3>
                  <p className="text-sm text-[#2D4E5E] mt-1">
                    Zero sailing experience required. Fly straight into paradise, enjoy calm day sails, and toast sunsets in historic ports.
                  </p>
                </div>
                <Sun className="h-6 w-6 text-[#B08B4B] shrink-0 mt-1" />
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
          </div>

          <div className="px-6 pb-6 sm:px-8 sm:pb-8 space-y-3">
            <Link
              href="/join?type=port_visit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#09384E] px-6 py-3.5 text-sm font-bold text-[#FAFBF4] hover:bg-[#0E465F] shadow-sm transition-colors"
            >
              <Anchor className="h-4 w-4 text-[#C39F58]" />
              <span>RSVP for a Harbor Visit Rendezvous</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <div className="flex justify-center">
              <Link
                href="/ports"
                className="text-xs font-medium text-[#1B576E] hover:text-[#D84F29] underline decoration-[#C39F58] underline-offset-4 inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Explore Harbor Guides &amp; Stays</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
