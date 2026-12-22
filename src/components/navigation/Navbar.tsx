'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';

const NAV_LINKS = [
  { href: '/', label: 'Passage Map' },
  { href: '/passages', label: 'Passages' },
  { href: '/ports', label: '12 Milestones' },
  { href: '/whales', label: 'Whales' },
  { href: '/logbook', label: 'Logbook' },
  { href: '/yacht', label: 'The Yacht' },
  { href: '/playbook', label: 'Playbooks' },
  { href: '/sundowners', label: 'Sundowners' },
];

function CompassRoseMark() {
  return (
    <svg
      width="38"
      height="38"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="shrink-0 transition-transform duration-500 group-hover:rotate-45"
    >
      <circle cx="20" cy="20" r="16.5" stroke="#987B48" strokeWidth="1.4" />
      <circle cx="20" cy="20" r="13" stroke="#B08B4B" strokeWidth="0.9" strokeDasharray="2 2" />
      {/* 4 major cardinal points */}
      <polygon points="20,2 23,17 20,20 17,17" fill="#09384E" />
      <polygon points="20,38 23,23 20,20 17,23" fill="#B08B4B" />
      <polygon points="38,20 23,17 20,20 23,23" fill="#09384E" />
      <polygon points="2,20 17,17 20,20 17,23" fill="#B08B4B" />
      {/* 4 minor intercardinal points */}
      <polygon points="31.5,8.5 22,18 20,20 22,22" fill="#B08B4B" opacity="0.8" />
      <polygon points="8.5,8.5 18,18 20,20 18,22" fill="#1B576E" opacity="0.7" />
      <polygon points="31.5,31.5 22,22 20,20 18,22" fill="#1B576E" opacity="0.7" />
      <polygon points="8.5,31.5 18,22 20,20 18,18" fill="#B08B4B" opacity="0.8" />
      <circle cx="20" cy="20" r="2.6" fill="#FAFBF4" stroke="#09384E" strokeWidth="1.5" />
    </svg>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-[#F5F4E8]/95 backdrop-blur-md">
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-10">
        {/* Brand Emblem + Engraved Wordmark */}
        <Link
          href="/"
          className="group flex items-center gap-2.5 sm:gap-3 focus:outline-none shrink-0"
        >
          <CompassRoseMark />
          <div className="flex flex-col leading-none">
            <span className="font-display text-[22px] sm:text-[28px] tracking-[0.06em] text-[#09384E] leading-none whitespace-nowrap">
              S/V SUR LA MER
            </span>
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#53717F] mt-0.5 hidden sm:block">
              Jeanneau 49 &bull; 9,350 NM
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links & Signal-Buoy Coral CTA */}
        <div className="hidden lg:flex items-center gap-4 xl:gap-6">
          <nav className="flex items-center gap-3.5 xl:gap-5" aria-label="Primary navigation">
            {NAV_LINKS.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative py-1 text-[13px] xl:text-[14px] font-semibold tracking-tight transition-colors whitespace-nowrap ${
                    active
                      ? 'text-[#09384E] after:absolute after:left-0 after:right-0 after:-bottom-1 after:h-[2.5px] after:bg-[#D84F29] after:rounded-full'
                      : 'text-[#2D4E5E] hover:text-[#09384E]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/join"
            className="inline-flex items-center justify-center rounded-full bg-[#D84F29] px-4 xl:px-6 py-2 xl:py-2.5 text-[13px] xl:text-[15px] font-bold tracking-tight text-[#FAFBF4] shadow-sm transition-all hover:bg-[#BD3F1D] hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap"
          >
            Claim a Berth
          </Link>
        </div>

        {/* Mobile Menu Controls */}
        <div className="flex items-center gap-2 lg:hidden shrink-0">
          <Link
            href="/join"
            className="rounded-full bg-[#D84F29] px-3.5 py-2 text-xs font-bold text-[#FAFBF4] hover:bg-[#BD3F1D] transition-colors whitespace-nowrap"
          >
            Claim a Berth
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E8EBD8] transition-colors"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Signature Nautical Brass Latitude-Degree Ruler */}
      <div className="brass-latitude-ruler w-full" aria-hidden="true" />

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 top-[84px] z-40 bg-black/25 backdrop-blur-[2px] lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            id="mobile-navigation-menu"
            className="relative z-50 border-b-2 border-[#987B48] bg-[#FAFBF4] px-4 py-4 lg:hidden shadow-xl"
          >
            <nav className="flex flex-col space-y-1" aria-label="Mobile navigation">
              {NAV_LINKS.map((link) => {
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-[#09384E] text-[#FAFBF4]'
                        : 'text-[#09384E] hover:bg-[#E8EBD8]'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
              <Link
                href="/join"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 rounded-lg bg-[#D84F29] px-3.5 py-2.5 text-center text-sm font-bold text-[#FAFBF4] hover:bg-[#BD3F1D] transition-colors"
              >
                Claim a Berth / RSVP
              </Link>
            </nav>
          </div>
        </>
      )}
    </header>
  );
}
