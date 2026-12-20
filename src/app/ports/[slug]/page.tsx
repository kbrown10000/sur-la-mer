import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { CANONICAL_PORTS } from '@/data/ports';
import PassportStampSVG from '@/components/ports/PassportStampSVG';
import AnchorageCard from '@/components/ports/AnchorageCard';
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
  UserPlus,
  Sparkles,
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
    return {
      title: 'Port Dossier Not Found • S/V Sur La Mer',
    };
  }

  return {
    title: `${port.name} (${port.orderNumber}/12) • S/V Sur La Mer Voyage Hub`,
    description: `${port.tagline} Detailed sailor dossier, 3+ anchorages, seasonal events, and family visitor guide for ${port.shortName}.`,
  };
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
    <div className="min-h-screen bg-[#081726] text-slate-100 pb-24">
      {/* Top Breadcrumb & Route Progress Nav */}
      <div className="bg-[#0b2239]/90 border-b border-[#1e3a54] backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between text-xs">
          <Link
            href="/ports"
            className="inline-flex items-center gap-1.5 text-slate-400 hover:text-sky-300 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All 12 Ports</span>
          </Link>

          <div className="flex items-center gap-2 font-mono">
            <span className="text-sky-400 font-bold">PORT {port.orderNumber} OF 12</span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-300">{port.cumNM} NM Logged</span>
          </div>

          <Link
            href={`/join?port=${port.slug}`}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold text-slate-950 bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 transition-all shadow-sm shadow-amber-500/20"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Claim Berth</span>
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-10">
        {/* Bespoke Port Header Banner */}
        <div className="relative bg-[#0b2239] border border-[#1e3a54] rounded-3xl p-6 sm:p-8 lg:p-10 shadow-2xl overflow-hidden">
          {/* Subtle Ambient Background Gradient */}
          <div
            className="absolute top-0 right-0 w-96 h-96 rounded-full blur-3xl opacity-15 pointer-events-none -mr-20 -mt-20"
            style={{ backgroundColor: port.palette.primary }}
          />

          <div className="relative z-10 flex flex-col lg:flex-row items-center lg:items-start justify-between gap-8">
            {/* Left: Port Passport Stamp */}
            <div className="shrink-0 flex flex-col items-center">
              <PassportStampSVG slug={port.slug} size={190} />
              <span className="mt-3 text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                Official Expedition Stamp
              </span>
            </div>

            {/* Middle: Port Identity & Metadata */}
            <div className="flex-1 text-center lg:text-left space-y-4">
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2">
                <span
                  className="px-3 py-1 rounded-lg text-xs font-mono font-bold border"
                  style={{
                    backgroundColor: `${port.palette.primary}15`,
                    color: port.palette.primary,
                    borderColor: `${port.palette.primary}40`,
                  }}
                >
                  PORT {port.orderNumber}
                </span>

                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-300">
                  <MapPin className="w-3 h-3 text-sky-400" />
                  <span>{port.coordinates.formatted}</span>
                </span>

                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-950/70 border border-amber-600/40 text-xs font-medium text-amber-300">
                  <Calendar className="w-3 h-3 text-amber-400" />
                  <span>{port.arrivalWindow}</span>
                </span>
              </div>

              <div>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
                  {port.name}
                </h1>
                <p className="text-sm sm:text-base font-semibold text-sky-400 mt-1">
                  {port.region}
                </p>
              </div>

              <p className="text-sm sm:text-base text-slate-200 max-w-2xl leading-relaxed">
                {port.tagline}
              </p>

              {/* Badges Bar: Wind, Sea, Temp, Recommended Stay */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-xs">
                <div className="bg-[#081726] border border-[#1e3a54] rounded-xl p-2.5">
                  <div className="flex items-center gap-1 text-slate-400 mb-0.5">
                    <Wind className="w-3 h-3 text-sky-400" />
                    <span className="text-[10px] font-mono uppercase">Prevailing Wind</span>
                  </div>
                  <span className="font-bold text-slate-100 font-mono truncate block" title={port.prevailingWind}>
                    {port.prevailingWind}
                  </span>
                </div>

                <div className="bg-[#081726] border border-[#1e3a54] rounded-xl p-2.5">
                  <div className="flex items-center gap-1 text-slate-400 mb-0.5">
                    <Waves className="w-3 h-3 text-cyan-400" />
                    <span className="text-[10px] font-mono uppercase">Sea State</span>
                  </div>
                  <span className="font-bold text-slate-100 truncate block" title={port.seaState}>
                    {port.seaState}
                  </span>
                </div>

                <div className="bg-[#081726] border border-[#1e3a54] rounded-xl p-2.5">
                  <div className="flex items-center gap-1 text-slate-400 mb-0.5">
                    <Thermometer className="w-3 h-3 text-amber-400" />
                    <span className="text-[10px] font-mono uppercase">Water / Air</span>
                  </div>
                  <span className="font-bold text-slate-100 font-mono">
                    {port.waterAirTemp}
                  </span>
                </div>

                <div className="bg-[#081726] border border-[#1e3a54] rounded-xl p-2.5">
                  <div className="flex items-center gap-1 text-slate-400 mb-0.5">
                    <Calendar className="w-3 h-3 text-emerald-400" />
                    <span className="text-[10px] font-mono uppercase">Port Stay</span>
                  </div>
                  <span className="font-bold text-slate-100 truncate block" title={port.recommendedStay}>
                    {port.recommendedStay}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Quick Action Claim Box */}
            <div className="w-full lg:w-72 bg-[#081726] border border-[#1e3a54] rounded-2xl p-5 flex flex-col justify-between text-center lg:text-left shrink-0 shadow-lg">
              <div className="space-y-3 mb-4">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-600/40 text-emerald-300 text-[11px] font-semibold">
                  <Sparkles className="w-3 h-3 text-emerald-400" />
                  <span>Berths Open</span>
                </span>
                <h3 className="text-base font-bold text-white">
                  Join S/V Sur La Mer in {port.shortName}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Sail this leg or meet the yacht in port for harbor adventures and celebrations.
                </p>
              </div>

              <Link
                href={`/join?port=${port.slug}`}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-slate-950 bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 transition-all duration-200 shadow-md shadow-amber-500/20 text-xs uppercase tracking-wider"
              >
                <UserPlus className="w-4 h-4" />
                <span>Claim Berth Now</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Why Regret Missing & Signature Libation Banner */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-[#0b2239] border border-[#1e3a54] rounded-2xl p-6 flex items-start gap-4">
            <Quote className="w-8 h-8 text-amber-400 shrink-0 mt-1 opacity-70" />
            <div>
              <span className="text-xs font-mono uppercase text-amber-400 tracking-wider font-bold block mb-1">
                Why You&apos;d Regret Missing {port.shortName}
              </span>
              <p className="text-sm text-slate-200 leading-relaxed italic">
                &ldquo;{port.whyRegretMissing}&rdquo;
              </p>
            </div>
          </div>

          <div className="bg-[#0b2239] border border-[#1e3a54] rounded-2xl p-6 flex items-center gap-4">
            <GlassWater className="w-8 h-8 text-sky-400 shrink-0 opacity-80" />
            <div>
              <span className="text-xs font-mono uppercase text-sky-400 tracking-wider font-bold block mb-1">
                Harbor Signature Libation
              </span>
              <p className="text-sm font-bold text-slate-100">
                {port.signatureDrink}
              </p>
            </div>
          </div>
        </div>

        {/* Section Navigation Tabs */}
        <div className="border-b border-[#1e3a54] pb-4 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2">
            <Link
              href={`/ports/${port.slug}`}
              scroll={false}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                activeTab === 'all'
                  ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/20'
                  : 'bg-[#0b2239] text-slate-400 hover:text-slate-200 border border-[#1e3a54]'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Full Port Dossier</span>
            </Link>

            <Link
              href={`/ports/${port.slug}?tab=anchorages`}
              scroll={false}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                activeTab === 'anchorages'
                  ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/20'
                  : 'bg-[#0b2239] text-slate-400 hover:text-slate-200 border border-[#1e3a54]'
              }`}
            >
              <Anchor className="w-4 h-4" />
              <span>Anchorages & Stops ({port.anchorages.length})</span>
            </Link>

            <Link
              href={`/ports/${port.slug}?tab=sailor`}
              scroll={false}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                activeTab === 'sailor'
                  ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/20'
                  : 'bg-[#0b2239] text-slate-400 hover:text-slate-200 border border-[#1e3a54]'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Sailor Technical Dossier</span>
            </Link>

            <Link
              href={`/ports/${port.slug}?tab=family`}
              scroll={false}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                activeTab === 'family'
                  ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/20'
                  : 'bg-[#0b2239] text-slate-400 hover:text-slate-200 border border-[#1e3a54]'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Family & Visitor Guide</span>
            </Link>
          </div>
        </div>

        {/* Tab 1 / Section: Curated Anchorages */}
        {(activeTab === 'all' || activeTab === 'anchorages') && (
          <section id="anchorages" className="space-y-6 pt-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 text-sky-400 font-mono text-xs uppercase tracking-widest mb-1">
                  <Anchor className="w-4 h-4 text-sky-400" />
                  <span>Curated Anchorages & Sailor Stops</span>
                </div>
                <h2 className="text-2xl font-bold text-white">
                  Where S/V Sur La Mer Drops Anchor in {port.shortName}
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-400 hidden sm:block">
                {port.anchorages.length} Verified Havens
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {port.anchorages.map((anchorage, idx) => (
                <AnchorageCard
                  key={idx}
                  anchorage={anchorage}
                  index={idx}
                  portSlug={port.slug}
                />
              ))}
            </div>
          </section>
        )}

        {/* Tab 2 / Section: Sailor Technical Dossier */}
        {(activeTab === 'all' || activeTab === 'sailor') && (
          <section id="sailor-dossier" className="space-y-6 pt-8 border-t border-[#1e3a54]">
            <div>
              <div className="flex items-center gap-2 text-sky-400 font-mono text-xs uppercase tracking-widest mb-1">
                <Compass className="w-4 h-4 text-sky-400" />
                <span>Navigational Dossier</span>
              </div>
              <h2 className="text-2xl font-bold text-white">
                Technical Passage & Harbor Playbook for {port.shortName}
              </h2>
            </div>

            <SailorDossier port={port} />
          </section>
        )}

        {/* Tab 3 / Section: Family & Guest Visitor Guide */}
        {(activeTab === 'all' || activeTab === 'family') && (
          <section id="family-guide" className="space-y-6 pt-8 border-t border-[#1e3a54]">
            <div>
              <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs uppercase tracking-widest mb-1">
                <Users className="w-4 h-4 text-emerald-400" />
                <span>Family & Guest Guide</span>
              </div>
              <h2 className="text-2xl font-bold text-white">
                Visitor Logistics, Real Festivals & Harborfront Suites
              </h2>
            </div>

            <FamilyVisitorGuide port={port} />
          </section>
        )}

        {/* Previous / Next Port Navigation Bar */}
        <div className="pt-12 border-t border-[#1e3a54]">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            {/* Prev Port */}
            {prevPort ? (
              <Link
                href={`/ports/${prevPort.slug}`}
                className="bg-[#0b2239] border border-[#1e3a54] hover:border-sky-500/50 rounded-2xl p-4 flex items-center gap-3 group transition-all"
              >
                <ArrowLeft className="w-5 h-5 text-sky-400 group-hover:-translate-x-1 transition-transform shrink-0" />
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 uppercase font-mono block">
                    ← Previous Port ({prevPort.orderNumber})
                  </span>
                  <span className="font-bold text-slate-100 group-hover:text-sky-300 transition-colors truncate block">
                    {prevPort.shortName}
                  </span>
                </div>
              </Link>
            ) : (
              <div className="bg-[#0b2239]/40 border border-slate-800 rounded-2xl p-4 text-slate-500 text-xs">
                Expedition Departure Point
              </div>
            )}

            {/* Middle: Back to Directory */}
            <div className="text-center">
              <Link
                href="/ports"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b2239] border border-[#1e3a54] text-xs font-semibold text-slate-300 hover:text-white hover:border-sky-400 transition-all"
              >
                <Compass className="w-4 h-4 text-sky-400" />
                <span>All 12 Expedition Ports</span>
              </Link>
            </div>

            {/* Next Port */}
            {nextPort ? (
              <Link
                href={`/ports/${nextPort.slug}`}
                className="bg-[#0b2239] border border-[#1e3a54] hover:border-sky-500/50 rounded-2xl p-4 flex items-center justify-between sm:justify-end gap-3 group transition-all text-right"
              >
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 uppercase font-mono block">
                    Next Port ({nextPort.orderNumber}) →
                  </span>
                  <span className="font-bold text-slate-100 group-hover:text-sky-300 transition-colors truncate block">
                    {nextPort.shortName}
                  </span>
                </div>
                <ArrowRight className="w-5 h-5 text-sky-400 group-hover:translate-x-1 transition-transform shrink-0" />
              </Link>
            ) : (
              <div className="bg-[#0b2239]/40 border border-slate-800 rounded-2xl p-4 text-slate-500 text-xs text-right">
                Expedition Grand Finale
              </div>
            )}
          </div>
        </div>

        {/* Sticky Berth Claim Footer Strip */}
        <div className="fixed bottom-4 left-4 right-4 max-w-4xl mx-auto z-40 bg-[#081726]/95 backdrop-blur-md border border-amber-500/50 rounded-2xl p-4 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-center sm:text-left">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
              <Anchor className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-white">
                Want to join S/V Sur La Mer in {port.shortName}?
              </p>
              <p className="text-[11px] text-slate-300">
                Berths are available for the offshore leg or leisurely port visits.
              </p>
            </div>
          </div>

          <Link
            href={`/join?port=${port.slug}`}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-slate-950 bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 transition-all duration-200 shadow-md shadow-amber-500/20 text-xs uppercase tracking-wider whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>Claim Berth in {port.shortName}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
