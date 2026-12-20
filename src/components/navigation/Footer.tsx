import Link from 'next/link';

export default function Footer() {
  const portsList = [
    { num: '01', name: 'Santa Barbara, CA', slug: 'santa-barbara' },
    { num: '02', name: 'Cabo San Lucas', slug: 'cabo-san-lucas' },
    { num: '03', name: 'Zihuatanejo, MX', slug: 'zihuatanejo' },
    { num: '04', name: 'Costa Rica (Osa)', slug: 'costa-rica' },
    { num: '05', name: 'Panama & San Blas', slug: 'panama-san-blas' },
    { num: '06', name: 'Grand Cayman', slug: 'grand-cayman' },
    { num: '07', name: 'Exuma Cays, Bahamas', slug: 'exuma-cays' },
    { num: '08', name: 'Bermuda (St. George’s)', slug: 'bermuda' },
    { num: '09', name: 'Horta, Faial, Azores', slug: 'horta-azores' },
    { num: '10', name: 'Gibraltar & Strait', slug: 'gibraltar' },
    { num: '11', name: 'Mallorca & Menorca', slug: 'mallorca' },
    { num: '12', name: 'Capri & Amalfi, Italy', slug: 'amalfi-italy' },
  ];

  const playbooks = [
    { title: 'Dual-Hurricane Avoidance', href: '/playbook#hurricane' },
    { title: 'Panama Canal Transit Guide', href: '/playbook#canal' },
    { title: 'Iberian Orca Advisory', href: '/playbook#orcas' },
    { title: 'Schengen 90/180-Day Clock', href: '/playbook#schengen' },
    { title: 'Guest Packing & Mal de Mer Protocol', href: '/playbook#packing' },
  ];

  return (
    <footer className="border-t border-[#182b3d] bg-[#040d16] text-slate-400">
      {/* Top Banner Call-to-Action */}
      <div className="border-b border-[#182b3d]/60 bg-gradient-to-r from-[#081726] via-[#0b2239] to-[#081726] py-10 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5 text-center md:text-left">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-mono font-medium text-emerald-400 border border-emerald-500/20">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              RSVP Open for Offshore Crew &amp; Visiting Families
            </span>
            <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Ready to jump aboard or rendezvous in port?
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              Whether you want to stand night watches across the Atlantic or sip limoncello at anchor in Capri, claim your cabin or RSVP for a harbor visit today.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/join"
              className="rounded-lg bg-gradient-to-r from-[#0284c7] to-[#38bdf8] px-5 py-2.5 text-xs font-bold text-[#081726] shadow-lg shadow-[#38bdf8]/20 transition-all hover:scale-105 active:scale-95"
            >
              Claim a Berth / RSVP Now →
            </Link>
            <Link
              href="/ports"
              className="rounded-lg border border-[#1e3a54] bg-[#0b2239] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:text-white hover:border-[#38bdf8] transition"
            >
              Explore 12 Ports
            </Link>
          </div>
        </div>
      </div>

      {/* Main Footer Directory */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          {/* Col 1: Expedition Summary */}
          <div className="space-y-4 lg:col-span-2">
            <div className="flex items-center gap-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#1e3a54] bg-[#0b2239]">
                <span className="h-2 w-2 rounded-full bg-[#38bdf8]" />
              </div>
              <span className="text-base font-extrabold tracking-wider text-white">
                S/V SUR LA MER
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-md">
              A 9,350 nautical mile trans-oceanic passage from Santa Barbara, California to the Amalfi Coast of Italy aboard our Jeanneau Sun Odyssey 49. Sailing across 4 seas, 12 canonical ports, and 30+ secluded anchorages from late October 2027 through August 2028.
            </p>
            <div className="rounded-lg border border-[#182b3d] bg-[#081726] p-3 text-xs text-slate-300 space-y-1">
              <div className="font-semibold text-white">Vessel Specifications:</div>
              <div className="text-[11px] font-mono text-slate-400">
                Jeanneau Sun Odyssey 49 (Philippe Briand) • LOA 49&apos; 1&quot; • Beam 14&apos; 8&quot; • Draft 7&apos; 1&quot; • 600Ah LiFePO4 • 800W Solar • 60 L/hr Watermaker • Starlink Maritime Gen 3
              </div>
            </div>
          </div>

          {/* Col 2: The 12 Ports */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              The 12 Ports
            </h4>
            <ul className="mt-3 space-y-1.5 text-xs font-mono">
              {portsList.slice(0, 6).map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/ports/${p.slug}`}
                    className="hover:text-[#38bdf8] transition flex items-center gap-1.5"
                  >
                    <span className="text-slate-500">{p.num}</span>
                    <span>{p.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Ports Continued */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Transatlantic &amp; Med
            </h4>
            <ul className="mt-3 space-y-1.5 text-xs font-mono">
              {portsList.slice(6).map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/ports/${p.slug}`}
                    className="hover:text-[#38bdf8] transition flex items-center gap-1.5"
                  >
                    <span className="text-slate-500">{p.num}</span>
                    <span>{p.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 4: Resources & Crew */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Expedition Resources
            </h4>
            <ul className="mt-3 space-y-2 text-xs">
              {playbooks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="hover:text-white transition block"
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
              <li className="pt-2 border-t border-[#182b3d]">
                <Link
                  href="/yacht"
                  className="text-[#38bdf8] hover:text-[#38bdf8]/80 transition font-semibold"
                >
                  Jeanneau 49 3-Cabin Deck Plan →
                </Link>
              </li>
              <li>
                <Link
                  href="/join"
                  className="text-emerald-400 hover:text-emerald-300 transition font-semibold"
                >
                  Live Berth Roster &amp; RSVP →
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Disclaimer & Copyright */}
        <div className="mt-12 border-t border-[#182b3d] pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            &copy; {new Date().getFullYear()} S/V Sur La Mer Expedition. Move the Blue Dot. All rights reserved.
          </div>
          <div className="text-[11px] text-slate-500">
            Strict Non-PII Isolation Policy • Real-Time Satellite Telemetry
          </div>
        </div>
      </div>
    </footer>
  );
}
