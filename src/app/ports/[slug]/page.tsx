import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { CANONICAL_PORTS } from '@/data/ports';
import { buildSocialMetadata } from '@/lib/social-metadata';
import PassportStampSVG from '@/components/ports/PassportStampSVG';
import PortAnchoragesSection from '@/components/ports/PortAnchoragesSection';
import LegAnchoragesShowcase from '@/components/ports/LegAnchoragesShowcase';
import SailorDossier from '@/components/ports/SailorDossier';
import FamilyVisitorGuide from '@/components/ports/FamilyVisitorGuide';
import {
  Compass,
  MapPin,
  Calendar,
  Wind,
  Waves,
  Thermometer,
  Anchor,
  FileText,
  Users,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  Layers,
  GlassWater,
  Quote,
} from 'lucide-react';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ tab?: string }>;
}

export function generateStaticParams() {
  return CANONICAL_PORTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const port = CANONICAL_PORTS.find((p) => p.slug === slug);
  if (!port) {
    return { title: 'Milestone Dossier Not Found • S/V Sur La Mer' };
  }

  const title = `${port.name} (Milestone ${port.orderNumber}/12) • S/V Sur La Mer`;
  const description = `${port.tagline} Detailed sailor dossier, ${port.anchorages.length} verified anchorages, seasonal festivals, and harborfront stays for ${port.shortName} (${port.arrivalWindow}).`;

  return buildSocialMetadata({
    title,
    ogTitle: `${port.shortName} (${port.orderNumber}/12) — Move the Blue Dot`,
    description,
    ogDescription: `${port.tagline} (${port.arrivalWindow} • ${port.anchorages.length} anchorages aboard S/V Sur La Mer).`,
    path: `/ports/${port.slug}`,
    imagePath: `/og/ports/${port.slug}.jpg`,
    imageAlt: `${port.name} — Milestone ${port.orderNumber} of 12 aboard S/V Sur La Mer`,
    type: 'article',
  });
}

export default async function PortDetailPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const activeTab = resolvedSearchParams.tab || 'all';

  const portIndex = CANONICAL_PORTS.findIndex((p) => p.slug === slug);
  if (portIndex === -1) {
    notFound();
  }

  const port = CANONICAL_PORTS[portIndex];
  const prevPort = portIndex > 0 ? CANONICAL_PORTS[portIndex - 1] : null;
  const nextPort = portIndex < CANONICAL_PORTS.length - 1 ? CANONICAL_PORTS[portIndex + 1] : null;

  return (
    <div className="min-h-screen chart-grid-bg text-[#09384E] pb-24">
      {/* Sub-navigation breadcrumb strip */}
      <div className="bg-[#FAFBF4]/95 border-b border-[#D4D7C5] backdrop-blur sticky top-[var(--nav-height)] z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-2 text-xs">
          <Link
            href="/ports"
            className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-[#1B576E] hover:text-[#D84F29] transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">All 12 Milestones</span>
            <span className="sm:hidden">All 12</span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            {prevPort ? (
              <Link
                href={`/ports/${prevPort.slug}`}
                aria-label={`Previous milestone: ${prevPort.shortName}`}
                title={`Previous milestone: ${prevPort.shortName}`}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:border-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </Link>
            ) : (
              <span
                aria-disabled="true"
                aria-label="No previous milestone"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E7D8] bg-[#F2F4E7]/60 text-[#53717F] opacity-40 cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </span>
            )}

            <div className="flex items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs truncate px-1">
              <span className="text-[#8C6B2C] font-bold">
                <span className="hidden sm:inline">MILESTONE </span>
                {port.orderNumber}/12
              </span>
              <span className="text-[#C8CBB8]">&bull;</span>
              <span className="text-[#09384E] font-semibold tabular-nums truncate">
                {port.cumNM} NM
              </span>
            </div>

            {nextPort ? (
              <Link
                href={`/ports/${nextPort.slug}`}
                aria-label={`Next milestone: ${nextPort.shortName}`}
                title={`Next milestone: ${nextPort.shortName}`}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:border-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            ) : (
              <span
                aria-disabled="true"
                aria-label="No next milestone"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E7D8] bg-[#F2F4E7]/60 text-[#53717F] opacity-40 cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </span>
            )}
          </div>

          <Link
            href={`/join?port=${port.slug}`}
            className="inline-flex min-h-[34px] items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-bold text-[#FAFBF4] bg-[#D84F29] hover:bg-[#BD3F1D] transition-colors shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Claim Berth</span>
            <span className="sm:hidden">Join</span>
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 space-y-6">
        {/* Bespoke Milestone Header Card */}
        <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden shadow-sm">
          <div
            className="h-2 w-full"
            style={{
              backgroundImage: `linear-gradient(to right, ${port.palette.primary}, ${port.palette.secondary}, ${port.palette.accent})`,
            }}
          />
          <div className="p-4 sm:p-5 lg:p-6 flex flex-col lg:flex-row items-center lg:items-start justify-between gap-5">
            <div className="shrink-0 flex flex-col items-center">
              <PassportStampSVG slug={port.slug} size={140} />
              <span className="mt-1.5 font-mono text-[10px] text-[#53717F] uppercase tracking-wider">
                Official Milestone Stamp
              </span>
            </div>

            <div className="flex-1 min-w-0 text-center lg:text-left space-y-2.5">
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 font-mono text-xs">
                <span className="px-2.5 py-0.5 rounded-md bg-[#09384E] text-[#FAFBF4] font-bold">
                  MILESTONE {port.orderNumber}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#F2F4E7] border border-[#D4D7C5] text-[#09384E] tabular-nums">
                  <MapPin className="w-3 h-3 text-[#D84F29]" aria-hidden="true" />
                  <span>{port.coordinates.formatted}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#E3F0F0] border border-[#A5CED4] text-[#09384E] font-semibold">
                  <Calendar className="w-3 h-3 text-[#1B576E]" aria-hidden="true" />
                  <span>{port.arrivalWindow}</span>
                </span>
              </div>

              <div>
                <h1 className="font-serif font-bold text-3xl sm:text-4xl lg:text-5xl tracking-tight text-[#09384E] leading-tight">
                  {port.name}
                </h1>
                <p className="font-mono text-xs sm:text-sm font-bold text-[#1B576E] mt-1">
                  {port.region}
                </p>
              </div>

              <p className="text-sm sm:text-base text-[#2D4E5E] max-w-2xl leading-relaxed">
                {port.tagline}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs text-left">
                <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-2.5">
                  <div className="flex items-center gap-1 text-[#53717F] mb-0.5">
                    <Wind className="w-3 h-3 text-[#1B576E]" aria-hidden="true" />
                    <span className="text-[10px] font-mono uppercase">Prevailing Wind</span>
                  </div>
                  <span className="font-bold text-[#09384E] font-mono tabular-nums truncate block">{port.prevailingWind}</span>
                </div>
                <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-2.5">
                  <div className="flex items-center gap-1 text-[#53717F] mb-0.5">
                    <Waves className="w-3 h-3 text-[#1B576E]" aria-hidden="true" />
                    <span className="text-[10px] font-mono uppercase">Sea State</span>
                  </div>
                  <span className="font-bold text-[#09384E] truncate block">{port.seaState}</span>
                </div>
                <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-2.5">
                  <div className="flex items-center gap-1 text-[#53717F] mb-0.5">
                    <Thermometer className="w-3 h-3 text-[#8C6B2C]" aria-hidden="true" />
                    <span className="text-[10px] font-mono uppercase">Water / Air</span>
                  </div>
                  <span className="font-bold text-[#09384E] font-mono tabular-nums">{port.waterAirTemp}</span>
                </div>
                <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-2.5">
                  <div className="flex items-center gap-1 text-[#53717F] mb-0.5">
                    <Calendar className="w-3 h-3 text-[#1B7A5E]" aria-hidden="true" />
                    <span className="text-[10px] font-mono uppercase">Harbor Stay</span>
                  </div>
                  <span className="font-bold text-[#09384E] truncate block">{port.recommendedStay}</span>
                </div>
              </div>
            </div>

            {/* Quick Berth Claim Panel */}
            <div className="w-full lg:w-64 rounded-2xl bg-[#09384E] text-[#EDF1ED] p-4 flex flex-col justify-between text-center lg:text-left shrink-0 space-y-2.5">
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#C39F58]">
                  Berths Open &bull; {port.arrivalWindow}
                </div>
                <h3 className="font-serif font-bold text-xl tracking-tight text-[#FAFBF4] leading-snug">
                  JOIN US IN {port.shortName.toUpperCase()}
                </h3>
                <p className="text-xs text-[#CBE3E6] leading-relaxed">
                  Sail this ocean leg aboard S/V Sur La Mer or fly in for harbor adventures and waterfront celebrations.
                </p>
              </div>
              <Link
                href={`/join?port=${port.slug}`}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full font-bold text-[#FAFBF4] bg-[#D84F29] hover:bg-[#BD3F1D] transition-colors text-xs uppercase tracking-wider focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09384E]"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Claim Berth Now</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Why Regret Missing + Signature Libation */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 flex items-start gap-3 shadow-sm">
            <Quote className="w-6 h-6 text-[#B08B4B] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="text-xs font-mono uppercase text-[#8C6B2C] tracking-wider font-bold block mb-1">
                Why You&apos;d Regret Missing {port.shortName}
              </span>
              <p className="text-sm text-[#09384E] leading-relaxed italic">
                &ldquo;{port.whyRegretMissing}&rdquo;
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 flex items-start gap-3 shadow-sm">
            <GlassWater className="w-6 h-6 text-[#1B576E] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1.5">
              <span className="text-xs font-mono uppercase text-[#1B576E] tracking-wider font-bold block">
                Harbor Signature Libation
              </span>
              <p className="text-sm font-bold text-[#09384E]">{port.signatureDrink}</p>
              <Link
                href={`/sundowners?port=${port.slug}#drink-locker`}
                className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#8C6B2C] hover:text-[#D84F29] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 rounded"
              >
                <span>Cockpit Sundowner Etiquette &amp; Locker</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Section Tabs */}
        <nav
          aria-label="Milestone dossier views"
          className="border-b border-[#C9CDBB] pb-3 flex items-center gap-2 overflow-x-auto no-scrollbar"
        >
          {[
            { id: 'all', href: `/ports/${port.slug}`, label: 'Full Milestone Dossier', icon: Layers },
            { id: 'anchorages', href: `/ports/${port.slug}?tab=anchorages`, label: `Anchorages (${port.anchorages.length})`, icon: Anchor },
            { id: 'sailor', href: `/ports/${port.slug}?tab=sailor`, label: 'Sailor Technical Dossier', icon: FileText },
            { id: 'family', href: `/ports/${port.slug}?tab=family`, label: 'Dining, Events & Guest Guide', icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <Link
                key={tab.id}
                href={tab.href}
                scroll={false}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-[38px] items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                  active
                    ? 'bg-[#09384E] border-[#09384E] text-[#FAFBF4] shadow-sm'
                    : 'bg-[#FAFBF4] border-[#D4D7C5] text-[#2D4E5E] hover:bg-[#E3F0F0] hover:border-[#1B576E] hover:text-[#09384E]'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Anchorages Section */}
        {(activeTab === 'all' || activeTab === 'anchorages') && (
          <section id="anchorages" className="scroll-mt-[calc(var(--nav-height)+56px)] space-y-5">
            <div className="flex items-end justify-between">
              <h2 className="font-serif font-bold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-[#09384E]">
                WHERE S/V SUR LA MER DROPS ANCHOR IN {port.shortName.toUpperCase()}
              </h2>
              <span className="font-mono text-xs text-[#53717F] hidden sm:block tabular-nums">
                {port.anchorages.length} Verified Havens
              </span>
            </div>
            <PortAnchoragesSection port={port} />

            <div className="pt-8 border-t border-[#C9CDBB]">
              <LegAnchoragesShowcase
                initialLegId={
                  port.slug === 'amalfi-italy'
                    ? 'leg-11'
                    : port.slug === 'mallorca'
                      ? 'leg-10'
                      : port.slug === 'gibraltar'
                        ? 'leg-9'
                        : port.slug === 'horta-azores'
                          ? 'leg-8'
                          : port.slug === 'bermuda'
                            ? 'leg-7'
                            : port.slug === 'exuma-cays'
                              ? 'leg-6'
                              : port.slug === 'grand-cayman'
                                ? 'leg-5'
                                : port.slug === 'panama-san-blas'
                                  ? 'leg-4'
                                  : port.slug === 'costa-rica'
                                    ? 'leg-3'
                                    : port.slug === 'zihuatanejo'
                                      ? 'leg-2'
                                      : 'leg-1'
                }
                initialStopId={
                  port.slug === 'amalfi-italy'
                    ? 'positano-vertical-cliff-bay'
                    : port.slug === 'mallorca'
                      ? 'palma-de-mallorca-la-seu'
                      : port.slug === 'gibraltar'
                        ? 'gibraltar-ocean-village-rock'
                        : port.slug === 'horta-azores'
                          ? 'horta-marina-peter-cafe'
                          : port.slug === 'bermuda'
                            ? 'st-georges-harbour-town-cut'
                            : port.slug === 'exuma-cays'
                              ? 'warderick-wells-exuma-park'
                              : port.slug === 'grand-cayman'
                                ? 'george-town-seven-mile'
                                : port.slug === 'panama-san-blas'
                                  ? 'cayos-holandeses'
                                  : port.slug === 'costa-rica'
                                    ? 'bahia-drake-corcovado'
                                    : port.slug === 'zihuatanejo'
                                      ? 'zihuatanejo-bay'
                                      : port.slug === 'cabo-san-lucas'
                                        ? 'medano-bay-cabo'
                                        : 'santa-barbara-harbor'
                }
                compactHeader
              />
            </div>
          </section>
        )}

        {/* Sailor Dossier */}
        {(activeTab === 'all' || activeTab === 'sailor') && (
          <section id="sailor-dossier" className="scroll-mt-[calc(var(--nav-height)+56px)] space-y-5 pt-6 border-t border-[#C9CDBB]">
            <h2 className="font-serif font-bold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-[#09384E]">
              SAILOR TECHNICAL PLAYBOOK FOR {port.shortName.toUpperCase()}
            </h2>
            <SailorDossier port={port} />
          </section>
        )}

        {/* Family, Festivals, Dining & Harborfront Stays */}
        {(activeTab === 'all' || activeTab === 'family') && (
          <section id="family-guide" className="scroll-mt-[calc(var(--nav-height)+56px)] space-y-5 pt-6 border-t border-[#C9CDBB]">
            <h2 className="font-serif font-bold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-[#09384E]">
              DINING, FESTIVALS, INSIDER TIPS &amp; WATERFRONT STAYS IN {port.shortName.toUpperCase()}
            </h2>
            <FamilyVisitorGuide port={port} />
          </section>
        )}

        {/* Prev / Next Milestone Navigation */}
        <div className="pt-10 border-t border-[#C9CDBB]">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            {prevPort ? (
              <Link
                href={`/ports/${prevPort.slug}`}
                className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] hover:border-[#09384E] p-4 flex items-center gap-3 group transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-[#1B576E] group-hover:-translate-x-1 transition-transform shrink-0" />
                <div className="min-w-0">
                  <span className="text-[10px] text-[#53717F] uppercase font-mono block">
                    Previous Milestone ({prevPort.orderNumber})
                  </span>
                  <span className="font-bold text-[#09384E] truncate block">{prevPort.shortName}</span>
                </div>
              </Link>
            ) : (
              <div className="rounded-xl border border-[#E5E7D8] bg-[#F2F4E7] p-4 text-[#53717F] font-mono text-xs">
                Expedition Origin Point
              </div>
            )}

            <div className="text-center">
              <Link
                href="/ports"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#FAFBF4] border border-[#C8CBB8] text-xs font-bold text-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4] transition-colors"
              >
                <Compass className="w-4 h-4" />
                <span>All 12 Milestones</span>
              </Link>
            </div>

            {nextPort ? (
              <Link
                href={`/ports/${nextPort.slug}`}
                className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] hover:border-[#09384E] p-4 flex items-center justify-between sm:justify-end gap-3 group transition-colors text-right"
              >
                <div className="min-w-0">
                  <span className="text-[10px] text-[#53717F] uppercase font-mono block">
                    Next Milestone ({nextPort.orderNumber})
                  </span>
                  <span className="font-bold text-[#09384E] truncate block">{nextPort.shortName}</span>
                </div>
                <ArrowRight className="w-5 h-5 text-[#1B576E] group-hover:translate-x-1 transition-transform shrink-0" />
              </Link>
            ) : (
              <div className="rounded-xl border border-[#E5E7D8] bg-[#F2F4E7] p-4 text-[#53717F] font-mono text-xs text-right">
                Expedition Grand Finale
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
