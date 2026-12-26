'use client';

import React, { useState } from 'react';
import { CANONICAL_PORTS } from '@/data/ports';
import {
  THREE_CRUISER_QUESTIONS,
  formatGuestBoatCardText,
} from '@/data/sundowners';
import type { CanonicalPortSlug } from '@/types/ports';
import { Compass, Radio, Copy, Check, MessageCircle, Anchor } from 'lucide-react';
import ChartSelect from '@/components/shared/ChartSelect';

export default function BoatCardStudio() {
  const [guestName, setGuestName] = useState('');
  const [homePort, setHomePort] = useState('');
  const [milestoneSlug, setMilestoneSlug] = useState<CanonicalPortSlug>('exuma-cays');
  const [favoritePour, setFavoritePour] = useState('');
  const [nibble, setNibble] = useState('');
  const [copied, setCopied] = useState(false);

  const selectedPort =
    CANONICAL_PORTS.find((p) => p.slug === milestoneSlug) ?? CANONICAL_PORTS[0];

  const handleCopy = async () => {
    const text = formatGuestBoatCardText({
      guestName,
      homePort,
      milestoneSlug,
      favoritePour,
      nibble,
    });

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2400);
      }
    } catch {
      setCopied(false);
    }
  };

  return (
    <section aria-labelledby="boat-cards-heading" className="space-y-8">
      <div className="space-y-1.5">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
          CRUISER TRADITIONS · THE FLOATING SOCIAL GRAPH
        </p>
        <h2
          id="boat-cards-heading"
          className="font-display text-3xl sm:text-4xl lg:text-5xl tracking-[0.04em] text-[#09384E] leading-none uppercase"
        >
          BOAT CARDS &amp; THE THREE QUESTIONS
        </h2>
        <p className="text-sm sm:text-base text-[#2D4E5E] max-w-3xl leading-relaxed">
          In cruising culture, everyone remembers the boat&apos;s name long before the crew&apos;s—so sailors trade printed <strong>boat cards</strong> at fuel docks and sundowners to stay connected across oceans. Here is ours, plus a playful guest card you can text to the group chat.
        </p>
      </div>

      {/* Side-by-Side Vessel Card + Interactive Guest Card Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Official S/V Sur La Mer Boat Card + Three Questions */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Official Boat Card */}
          <div className="rounded-2xl border-2 border-[#B08B4B] bg-[#09384E] p-6 text-[#EDF1ED] shadow-sm relative overflow-hidden">
            <div className="flex items-start justify-between gap-3 border-b border-[#1B576E] pb-4">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#C39F58]">
                  OFFICIAL VESSEL BOAT CARD
                </p>
                <h3 className="font-display text-3xl sm:text-4xl tracking-[0.05em] text-[#FAFBF4] mt-1 leading-none">
                  S/V SUR LA MER
                </h3>
                <p className="font-mono text-xs text-[#CBE3E6] mt-1">
                  Jeanneau Sun Odyssey 49 &bull; Hail: Santa Barbara, CA
                </p>
              </div>
              <Compass className="h-9 w-9 text-[#C39F58] shrink-0" />
            </div>

            <div className="mt-4 grid grid-cols-2 rounded-xl border border-[#1B576E] bg-[#062535]/80 overflow-hidden text-xs">
              <div className="p-3 border-r border-b border-[#1B576E]">
                <div className="font-mono text-[10px] uppercase text-[#8FB3BF]">Skippers</div>
                <div className="font-bold text-[#FAFBF4] mt-0.5">Jeff Burton &amp; Kevin Brown</div>
              </div>
              <div className="p-3 border-b border-[#1B576E]">
                <div className="font-mono text-[10px] uppercase text-[#8FB3BF]">Passage Track</div>
                <div className="font-bold text-[#FAFBF4] mt-0.5 tabular-nums">9,350 NM &bull; 2027–28</div>
              </div>
              <div className="p-3 border-r border-[#1B576E]">
                <div className="font-mono text-[10px] uppercase text-[#8FB3BF]">VHF Watch</div>
                <div className="font-mono font-bold text-[#C39F58] mt-0.5 tabular-nums">CH 16 / CH 68</div>
              </div>
              <div className="p-3">
                <div className="font-mono text-[10px] uppercase text-[#8FB3BF]">Motto</div>
                <div className="font-bold text-[#C39F58] mt-0.5">Move the Blue Dot</div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#1B576E] flex items-center justify-between text-[11px] font-mono text-[#CBE3E6]">
              <span>SANTA BARBARA → AMALFI</span>
              <span className="inline-flex items-center gap-1 text-[#C39F58]">
                <Radio className="h-3.5 w-3.5" />
                <span>STARLINK MARITIME</span>
              </span>
            </div>
          </div>

          {/* The Three (plus one) Cruiser Questions — De-nested Clean Hairline List */}
          <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 space-y-3 flex-1 shadow-sm">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C] pb-2 border-b border-[#D4D7C5]/70">
              <MessageCircle className="h-4 w-4 text-[#1B576E]" />
              <span>ICEBREAKERS YOU WILL HEAR EVERY NIGHT</span>
            </div>
            <div className="divide-y divide-[#E5E7D8]">
              {THREE_CRUISER_QUESTIONS.map((item) => (
                <div
                  key={item.question}
                  className="py-3 first:pt-1 last:pb-0"
                >
                  <div className="text-sm font-bold text-[#09384E]">{item.question}</div>
                  <p className="text-xs text-[#2D4E5E] mt-1 leading-relaxed">{item.whyWeAsk}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Interactive Guest Boat Card Preview */}
        <div className="lg:col-span-7 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-sm">
          <div className="space-y-4">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                JUST FOR FUN · ZERO DATA STORED
              </p>
              <h3 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] mt-0.5 uppercase">
                DRAFT YOUR GUEST BOAT CARD
              </h3>
              <p className="text-xs sm:text-sm text-[#2D4E5E] mt-1">
                Fill in your visiting crew card below to preview how you will introduce yourself in the cockpit—then copy it straight into the trip chat.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="space-y-1.5 block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  Your Name / Crew Handle
                </span>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Capt. Elena"
                  maxLength={48}
                  className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  Home Port
                </span>
                <input
                  type="text"
                  value={homePort}
                  onChange={(e) => setHomePort(e.target.value)}
                  placeholder="e.g. Austin, TX"
                  maxLength={48}
                  className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                />
              </label>

              <label className="space-y-1.5 block sm:col-span-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  Dream Sundowner Milestone
                </span>
                <ChartSelect
                  id="boatcard-milestone"
                  value={milestoneSlug}
                  onChange={(e) => setMilestoneSlug(e.target.value as CanonicalPortSlug)}
                >
                  {CANONICAL_PORTS.map((port) => (
                    <option key={port.slug} value={port.slug}>
                      Milestone {port.orderNumber} — {port.name} ({port.arrivalWindow})
                    </option>
                  ))}
                </ChartSelect>
              </label>

              <label className="space-y-1.5 block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  Go-To Tumbler Pour
                </span>
                <input
                  type="text"
                  value={favoritePour}
                  onChange={(e) => setFavoritePour(e.target.value)}
                  placeholder="e.g. Dark 'n' Stormy or Lime Spritz"
                  maxLength={56}
                  className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  Nibble You&apos;re Bringing
                </span>
                <input
                  type="text"
                  value={nibble}
                  onChange={(e) => setNibble(e.target.value)}
                  placeholder="e.g. Mango ceviche & chips"
                  maxLength={56}
                  className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                />
              </label>
            </div>
          </div>

          {/* Live Rendered Guest Card Preview */}
          <div className="space-y-3">
            <div className="rounded-2xl border-2 border-[#B08B4B] bg-[#F2F4E7] p-5 sm:p-6 relative">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#D4D7C5] pb-3.5">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                    VISITING CREW CARD &bull; S/V SUR LA MER
                  </div>
                  <div className="font-display text-3xl tracking-[0.04em] text-[#09384E] mt-0.5 leading-none">
                    {guestName.trim() || 'VISITING CREW'}
                  </div>
                  <div className="font-mono text-xs text-[#1B576E] mt-1">
                    Hailing from: {homePort.trim() || 'Home Port TBD'}
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2.5 py-1 font-mono text-[10px] font-bold tabular-nums text-[#09384E]">
                  <Anchor className="h-3.5 w-3.5 text-[#8C6B2C]" />
                  <span>M{selectedPort.orderNumber}</span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 rounded-xl border border-[#D4D7C5] divide-y sm:divide-y-0 sm:divide-x divide-[#D4D7C5] bg-[#FAFBF4] overflow-hidden text-xs">
                <div className="p-3.5">
                  <div className="font-mono text-[10px] uppercase text-[#53717F]">Rendezvous</div>
                  <div className="font-bold text-[#09384E] mt-0.5">{selectedPort.shortName}</div>
                  <div className="font-mono text-[10px] text-[#8C6B2C]">{selectedPort.arrivalWindow}</div>
                </div>
                <div className="p-3.5">
                  <div className="font-mono text-[10px] uppercase text-[#53717F]">In My Tumbler</div>
                  <div className="font-bold text-[#09384E] mt-0.5">
                    {favoritePour.trim() || selectedPort.signatureDrink}
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="font-mono text-[10px] uppercase text-[#53717F]">Cockpit Nibble</div>
                  <div className="font-bold text-[#09384E] mt-0.5">
                    {nibble.trim() || 'Galley Surprise'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-[11px] text-[#53717F]">
                Stays strictly in your browser—ready to drop in a text thread.
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-2 rounded-full border border-[#09384E] bg-[#09384E] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] hover:bg-[#1B576E] transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#1B7A5E]" />
                    <span>Copied Text Card</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Text Boat Card</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
