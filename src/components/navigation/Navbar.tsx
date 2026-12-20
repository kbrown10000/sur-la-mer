'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: '/', label: 'Passage Map' },
    { href: '/ports', label: '12 Ports' },
    { href: '/yacht', label: 'The Yacht' },
    { href: '/playbook', label: 'Playbooks & Prep' },
  ];

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#182b3d] bg-[#081726]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand / Logo */}
        <Link
          href="/"
          className="flex items-center gap-3 transition hover:opacity-90 group"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#1e3a54] bg-[#0b2239]">
            {/* Pulsing blue dot */}
            <span className="h-3 w-3 rounded-full bg-[#38bdf8] shadow-[0_0_12px_#38bdf8]" />
            <span className="absolute h-4 w-4 animate-ping rounded-full bg-[#38bdf8]/40" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold tracking-wider text-white group-hover:text-[#38bdf8] transition-colors">
                S/V SUR LA MER
              </span>
              <span className="hidden sm:inline-flex items-center rounded-full bg-[#38bdf8]/10 px-2 py-0.5 text-[10px] font-mono font-medium text-[#38bdf8] border border-[#38bdf8]/20">
                J49 • 9,350 NM
              </span>
            </div>
            <div className="hidden xs:block text-[10px] font-mono tracking-tight text-slate-400">
              Santa Barbara → Amalfi Coast
            </div>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center gap-1 lg:gap-2">
          {navLinks.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative px-3.5 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                  active
                    ? 'text-white bg-[#0e2a47] border border-[#1e3a54]'
                    : 'text-slate-300 hover:text-white hover:bg-[#0b2239]/60'
                }`}
              >
                {link.label}
                {active && (
                  <span className="absolute bottom-0 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-[#38bdf8]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Action CTA */}
        <div className="hidden md:flex items-center gap-3">
          <Link
            href="/join"
            className="group relative inline-flex items-center gap-2 overflow-hidden rounded-lg bg-gradient-to-r from-[#0284c7] to-[#38bdf8] px-4 py-2 text-xs font-bold text-[#081726] shadow-lg shadow-[#38bdf8]/20 transition-all hover:scale-105 hover:shadow-[#38bdf8]/35 active:scale-95"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span>Claim a Berth / RSVP</span>
          </Link>
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex md:hidden items-center gap-2">
          <Link
            href="/join"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#38bdf8] px-2.5 py-1.5 text-[11px] font-bold text-[#081726] hover:bg-[#38bdf8]/90"
          >
            <span>RSVP</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="inline-flex items-center justify-center rounded-lg border border-[#1e3a54] bg-[#0b2239] p-2 text-slate-300 hover:text-white hover:border-[#38bdf8]"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#182b3d] bg-[#081726]/98 px-4 py-5 shadow-2xl backdrop-blur-xl">
          <div className="space-y-1 pb-4 border-b border-[#182b3d]">
            {navLinks.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-[#0e2a47] text-[#38bdf8] border border-[#1e3a54]'
                      : 'text-slate-200 hover:bg-[#0b2239] hover:text-white'
                  }`}
                >
                  <span>{link.label}</span>
                  {active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#38bdf8]" />
                  )}
                </Link>
              );
            })}
          </div>

          <div className="pt-4 space-y-3">
            <Link
              href="/join"
              onClick={() => setMobileMenuOpen(false)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#0284c7] to-[#38bdf8] px-4 py-3 text-center text-sm font-bold text-[#081726] shadow-lg shadow-[#38bdf8]/20"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span>Claim a Berth / RSVP for a Port Visit</span>
            </Link>

            <div className="rounded-lg border border-[#182b3d] bg-[#0b2239]/60 p-3 text-center text-xs text-slate-400">
              <span className="text-slate-200 font-semibold">Jeanneau Sun Odyssey 49</span> • 9,350 NM • 12 Ports
              <div className="mt-1 text-[11px] text-slate-500">
                Late Oct 2027 – Aug 2028 • Starlink Maritime Onboard
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
