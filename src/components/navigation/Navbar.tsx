'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import { Menu, X, ChevronDown, UserCircle2, Mic, Check } from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import { dispatchCockpitCompanionEvent } from '@/components/shared/CockpitCompanionDock';

interface NavLinkItem {
  href: string;
  label: string;
  description: string;
}

const ROUTE_LINKS: NavLinkItem[] = [
  {
    href: '/',
    label: 'Passage Map',
    description: 'Interactive 3D globe & voyage overview',
  },
  {
    href: '/ports',
    label: '12 Milestones',
    description: 'All 12 ports, stays & 110 anchorages',
  },
  {
    href: '/passages',
    label: 'Passages',
    description: 'Sailor seasonal wind & routing workbench',
  },
  {
    href: '/voyages',
    label: 'Alternate Routes',
    description: 'Vote on expeditions, model custom routes & locks',
  },
];

const DIRECT_LINKS: NavLinkItem[] = [
  {
    href: '/yacht',
    label: 'The Yacht',
    description: 'Jeanneau 49 layout, polars & systems',
  },
  {
    href: '/logbook',
    label: 'Logbook',
    description: 'Departure countdown, calendar & dispatches',
  },
];

const GUIDE_LINKS: NavLinkItem[] = [
  {
    href: '/store',
    label: 'Blue Dot Store',
    description: 'Starlink tees, Mexican straw hats & sailor gear',
  },
  {
    href: '/sundowners',
    label: 'Sundowners',
    description: 'Cockpit etiquette, boat cards & drink locker',
  },
  {
    href: '/whales',
    label: 'Whales',
    description: '7 cetacean species & migration corridors',
  },
  {
    href: '/playbook',
    label: 'Playbooks',
    description: 'Hurricanes, Panama Canal, orcas & packing',
  },
];

type DropdownKey = 'route' | 'guides' | null;

function CompassRoseMark() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="h-7 w-7 sm:h-8 sm:w-8 shrink-0 transition-transform duration-500 group-hover:rotate-45"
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
  const { crew, openAuthModal } = useCrew();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<DropdownKey>(null);
  const navContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setOpenDropdown(null);
  }, [pathname]);

  useEffect(() => {
    if (!openDropdown) return;

    const handleOutsideClick = (e: MouseEvent) => {
      if (navContainerRef.current && !navContainerRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };

    const handleDropdownKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleDropdownKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleDropdownKeyDown);
    };
  }, [openDropdown]);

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

  const isRouteGroupActive = ROUTE_LINKS.some((item) => isActive(item.href));
  const isGuideGroupActive = GUIDE_LINKS.some((item) => isActive(item.href));

  return (
    <header className="sticky top-0 z-50 w-full bg-[#F5F4E8]/95 backdrop-blur-md print:hidden">
      <div className="mx-auto flex h-[56px] max-w-7xl items-center justify-between gap-2.5 px-4 sm:px-6 lg:px-8">
        {/* Brand Emblem + Engraved Wordmark */}
        <Link
          href="/"
          className="group flex items-center gap-2 sm:gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 shrink-0"
        >
          <CompassRoseMark />
          <div className="flex flex-col leading-none">
            <span className="font-display text-[19px] sm:text-[23px] tracking-[0.06em] text-[#09384E] leading-none whitespace-nowrap">
              S/V SUR LA MER
            </span>
            <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-[#53717F] mt-0.5 hidden sm:block">
              Jeanneau 49 &bull; 9,350 NM
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links & Signal-Buoy Coral CTA */}
        <div ref={navContainerRef} className="hidden lg:flex items-center gap-2.5 xl:gap-3.5">
          {/* Compact Desktop Navigation (1024px–1279px) */}
          <nav className="flex xl:hidden items-center gap-1.5" aria-label="Primary navigation">
            {/* Group 1: The Route Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'route' ? null : 'route'))
                }
                aria-expanded={openDropdown === 'route'}
                aria-haspopup="menu"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] tracking-tight transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                  isRouteGroupActive
                    ? 'bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                    : 'font-semibold text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                }`}
              >
                <span>The Route</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isRouteGroupActive ? 'text-[#E5CC8F]' : 'text-[#8C6B2C]'
                  } ${openDropdown === 'route' ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {openDropdown === 'route' && (
                <div
                  role="menu"
                  aria-label="The Route menu"
                  className="absolute left-0 top-full mt-2.5 w-72 rounded-2xl border border-[#C8B484] bg-[#FAFBF4] p-2 shadow-[0_16px_38px_rgba(9,56,78,0.16)] z-50"
                >
                  {ROUTE_LINKS.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        aria-current={active ? 'page' : undefined}
                        onClick={() => setOpenDropdown(null)}
                        className={`flex items-start justify-between gap-2 rounded-xl px-3.5 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                          active
                            ? 'bg-[#09384E] text-[#FAFBF4]'
                            : 'text-[#09384E] hover:bg-[#E3F0F0]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold leading-snug">{item.label}</div>
                          <div
                            className={`text-xs mt-0.5 leading-snug ${
                              active ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                            }`}
                          >
                            {item.description}
                          </div>
                        </div>
                        {active && (
                          <Check className="h-4 w-4 shrink-0 text-[#E5CC8F] mt-0.5" aria-hidden="true" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Direct Link: The Yacht */}
            <Link
              href="/yacht"
              aria-current={isActive('/yacht') ? 'page' : undefined}
              className={`rounded-lg px-2.5 py-1.5 text-[13px] tracking-tight transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                isActive('/yacht')
                  ? 'bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                  : 'font-semibold text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
              }`}
            >
              The Yacht
            </Link>

            {/* Group 2: Life & Guides Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'guides' ? null : 'guides'))
                }
                aria-expanded={openDropdown === 'guides'}
                aria-haspopup="menu"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] tracking-tight transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                  isGuideGroupActive
                    ? 'bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                    : 'font-semibold text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                }`}
              >
                <span>Life &amp; Guides</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isGuideGroupActive ? 'text-[#E5CC8F]' : 'text-[#8C6B2C]'
                  } ${openDropdown === 'guides' ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {openDropdown === 'guides' && (
                <div
                  role="menu"
                  aria-label="Life and Guides menu"
                  className="absolute right-0 top-full mt-2.5 w-72 rounded-2xl border border-[#C8B484] bg-[#FAFBF4] p-2 shadow-[0_16px_38px_rgba(9,56,78,0.16)] z-50"
                >
                  {GUIDE_LINKS.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        aria-current={active ? 'page' : undefined}
                        onClick={() => setOpenDropdown(null)}
                        className={`flex items-start justify-between gap-2 rounded-xl px-3.5 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                          active
                            ? 'bg-[#09384E] text-[#FAFBF4]'
                            : 'text-[#09384E] hover:bg-[#E3F0F0]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold leading-snug">{item.label}</div>
                          <div
                            className={`text-xs mt-0.5 leading-snug ${
                              active ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                            }`}
                          >
                            {item.description}
                          </div>
                        </div>
                        {active && (
                          <Check className="h-4 w-4 shrink-0 text-[#E5CC8F] mt-0.5" aria-hidden="true" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Direct Link: Logbook */}
            <Link
              href="/logbook"
              aria-current={isActive('/logbook') ? 'page' : undefined}
              className={`rounded-lg px-2.5 py-1.5 text-[13px] tracking-tight transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                isActive('/logbook')
                  ? 'bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                  : 'font-semibold text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
              }`}
            >
              Logbook
            </Link>
          </nav>

          {/* Unpacked Laptop Navigation (1280px+): 5 Direct 1-Click Workspaces + More */}
          <nav className="hidden xl:flex items-center gap-1" aria-label="Primary navigation">
            <Link
              href="/"
              aria-current={isActive('/') ? 'page' : undefined}
              className={`px-2.5 py-1.5 rounded-lg text-[13px] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                isActive('/')
                  ? 'bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                  : 'font-semibold text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
              }`}
            >
              Globe
            </Link>
            <Link
              href="/ports"
              aria-current={isActive('/ports') ? 'page' : undefined}
              className={`px-2.5 py-1.5 rounded-lg text-[13px] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                isActive('/ports')
                  ? 'bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                  : 'font-semibold text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
              }`}
            >
              12 Milestones
            </Link>
            <Link
              href="/passages"
              aria-current={isActive('/passages') ? 'page' : undefined}
              className={`px-2.5 py-1.5 rounded-lg text-[13px] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                isActive('/passages')
                  ? 'bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                  : 'font-semibold text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
              }`}
            >
              Passages
            </Link>
            <Link
              href="/voyages"
              aria-current={isActive('/voyages') ? 'page' : undefined}
              className={`px-2.5 py-1.5 rounded-lg text-[13px] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                isActive('/voyages')
                  ? 'bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                  : 'font-semibold text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
              }`}
            >
              Route Studio
            </Link>
            <Link
              href="/yacht"
              aria-current={isActive('/yacht') ? 'page' : undefined}
              className={`px-2.5 py-1.5 rounded-lg text-[13px] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                isActive('/yacht')
                  ? 'bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                  : 'font-semibold text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
              }`}
            >
              The Yacht
            </Link>

            {/* 6th Item: More Dropdown (Logbook + Life & Guides) */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'guides' ? null : 'guides'))
                }
                aria-expanded={openDropdown === 'guides'}
                aria-haspopup="menu"
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                  isGuideGroupActive || isActive('/logbook')
                    ? 'bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                    : 'font-semibold text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                }`}
              >
                <span>More</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isGuideGroupActive || isActive('/logbook')
                      ? 'text-[#E5CC8F]'
                      : 'text-[#8C6B2C]'
                  } ${openDropdown === 'guides' ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {openDropdown === 'guides' && (
                <div
                  role="menu"
                  aria-label="More expedition sections"
                  className="absolute right-0 top-full mt-2.5 w-72 rounded-2xl border border-[#C8B484] bg-[#FAFBF4] p-2 shadow-[0_16px_38px_rgba(9,56,78,0.16)] z-50"
                >
                  <Link
                    href="/logbook"
                    role="menuitem"
                    aria-current={isActive('/logbook') ? 'page' : undefined}
                    onClick={() => setOpenDropdown(null)}
                    className={`flex items-start justify-between gap-2 rounded-xl px-3.5 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                      isActive('/logbook')
                        ? 'bg-[#09384E] text-[#FAFBF4]'
                        : 'text-[#09384E] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold leading-snug">Logbook</div>
                      <div
                        className={`text-xs mt-0.5 leading-snug ${
                          isActive('/logbook') ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                        }`}
                      >
                        Departure countdown, calendar &amp; dispatches
                      </div>
                    </div>
                    {isActive('/logbook') && (
                      <Check className="h-4 w-4 shrink-0 text-[#E5CC8F] mt-0.5" aria-hidden="true" />
                    )}
                  </Link>
                  {GUIDE_LINKS.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        aria-current={active ? 'page' : undefined}
                        onClick={() => setOpenDropdown(null)}
                        className={`flex items-start justify-between gap-2 rounded-xl px-3.5 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                          active
                            ? 'bg-[#09384E] text-[#FAFBF4]'
                            : 'text-[#09384E] hover:bg-[#E3F0F0]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold leading-snug">{item.label}</div>
                          <div
                            className={`text-xs mt-0.5 leading-snug ${
                              active ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                            }`}
                          >
                            {item.description}
                          </div>
                        </div>
                        {active && (
                          <Check className="h-4 w-4 shrink-0 text-[#E5CC8F] mt-0.5" aria-hidden="true" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* Compact Utility Cluster */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setOpenDropdown(null);
                dispatchCockpitCompanionEvent({ tab: 'voice' });
              }}
              aria-label="Open Voice Guide"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#1B576E]/30 bg-[#E3F0F0] px-2.5 py-1.5 text-[12.5px] font-semibold text-[#09384E] shadow-sm transition-colors hover:bg-[#CBE3E6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 whitespace-nowrap"
            >
              <Mic className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
              <span>Voice</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenDropdown(null);
                openAuthModal({ mode: crew ? 'account' : 'login' });
              }}
              aria-label={crew ? `Open crew account for @${crew.handle}` : 'Crew Sign-In'}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C8B484] bg-[#FAFBF4] px-3 py-1.5 text-[12.5px] font-semibold text-[#09384E] shadow-sm transition-colors hover:bg-[#E3F0F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 whitespace-nowrap"
            >
              {crew ? (
                <>
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: crew.avatarColor || '#1B576E' }}
                    aria-hidden="true"
                  />
                  <span className="font-mono text-xs font-bold text-[#09384E]">
                    @{crew.handle}
                  </span>
                </>
              ) : (
                <>
                  <UserCircle2 className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                  <span>Crew Sign-In</span>
                </>
              )}
            </button>

            <Link
              href="/join"
              className="inline-flex items-center justify-center rounded-full bg-[#D84F29] px-4 py-2 text-[13px] font-bold tracking-tight text-[#FAFBF4] shadow-sm transition-[background-color,transform] hover:bg-[#BD3F1D] hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 whitespace-nowrap"
            >
              Claim a Berth
            </Link>
          </div>
        </div>

        {/* Mobile & Tablet Menu Controls */}
        <div className="flex items-center gap-2 lg:hidden shrink-0">
          <Link
            href="/join"
            className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#D84F29] px-3.5 py-2 text-xs font-bold text-[#FAFBF4] hover:bg-[#BD3F1D] transition-colors whitespace-nowrap"
          >
            Claim a Berth
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E8EBD8] transition-colors"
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

      {/* Mobile & Tablet Scroll-Safe Grouped Drawer */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 top-[var(--nav-height)] z-40 bg-black/25 backdrop-blur-[2px] lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            id="mobile-navigation-menu"
            className="relative z-50 max-h-[calc(100dvh-var(--nav-height))] overflow-y-auto overscroll-contain border-b-2 border-[#987B48] bg-[#FAFBF4] px-4 py-4 lg:hidden shadow-xl"
          >
            <nav className="flex flex-col space-y-4" aria-label="Mobile navigation">
              {/* Group: The Route */}
              <div className="space-y-1">
                <div className="px-3 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  The Route
                </div>
                {ROUTE_LINKS.map((link) => {
                  const active = isActive(link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex min-h-[44px] flex-col justify-center rounded-xl px-3.5 py-2.5 transition-colors ${
                        active
                          ? 'bg-[#09384E] text-[#FAFBF4]'
                          : 'text-[#09384E] hover:bg-[#E8EBD8]'
                      }`}
                    >
                      <span className="text-sm font-bold leading-snug">{link.label}</span>
                      <span
                        className={`text-xs leading-snug ${
                          active ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                        }`}
                      >
                        {link.description}
                      </span>
                    </Link>
                  );
                })}
              </div>

              {/* Group: Vessel & Log */}
              <div className="space-y-1 border-t border-[#E5E7D8] pt-3">
                <div className="px-3 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  Vessel &amp; Log
                </div>
                {DIRECT_LINKS.map((link) => {
                  const active = isActive(link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex min-h-[44px] flex-col justify-center rounded-xl px-3.5 py-2.5 transition-colors ${
                        active
                          ? 'bg-[#09384E] text-[#FAFBF4]'
                          : 'text-[#09384E] hover:bg-[#E8EBD8]'
                      }`}
                    >
                      <span className="text-sm font-bold leading-snug">{link.label}</span>
                      <span
                        className={`text-xs leading-snug ${
                          active ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                        }`}
                      >
                        {link.description}
                      </span>
                    </Link>
                  );
                })}
              </div>

              {/* Group: Life & Guides */}
              <div className="space-y-1 border-t border-[#E5E7D8] pt-3">
                <div className="px-3 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  Life &amp; Guides
                </div>
                {GUIDE_LINKS.map((link) => {
                  const active = isActive(link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex min-h-[44px] flex-col justify-center rounded-xl px-3.5 py-2.5 transition-colors ${
                        active
                          ? 'bg-[#09384E] text-[#FAFBF4]'
                          : 'text-[#09384E] hover:bg-[#E8EBD8]'
                      }`}
                    >
                      <span className="text-sm font-bold leading-snug">{link.label}</span>
                      <span
                        className={`text-xs leading-snug ${
                          active ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                        }`}
                      >
                        {link.description}
                      </span>
                    </Link>
                  );
                })}
              </div>

              <div className="pt-1 pb-2 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    dispatchCockpitCompanionEvent({ tab: 'voice' });
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#1B576E]/30 bg-[#E3F0F0] px-4 py-2.5 text-center text-sm font-bold text-[#09384E] hover:bg-[#CBE3E6] transition-colors"
                >
                  <Mic className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
                  <span>Open Voice Guide</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal({ mode: crew ? 'account' : 'login' });
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#C8B484] bg-[#F2F4E7] px-4 py-2.5 text-center text-sm font-bold text-[#09384E] hover:bg-[#E3F0F0] transition-colors"
                >
                  {crew ? (
                    <>
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: crew.avatarColor || '#1B576E' }}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-xs font-bold">
                        @{crew.handle} &bull; Crew Card
                      </span>
                    </>
                  ) : (
                    <>
                      <UserCircle2 className="h-4 w-4 text-[#1B576E]" />
                      <span>Crew Sign-In / Join</span>
                    </>
                  )}
                </button>
                <Link
                  href="/join"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[46px] items-center justify-center rounded-full bg-[#D84F29] px-4 py-3 text-center text-sm font-bold text-[#FAFBF4] hover:bg-[#BD3F1D] transition-colors shadow-sm"
                >
                  Claim a Berth / RSVP
                </Link>
              </div>
            </nav>
          </div>
        </>
      )}
    </header>
  );
}
