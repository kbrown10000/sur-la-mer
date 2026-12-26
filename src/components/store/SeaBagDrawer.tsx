'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Lock,
  Anchor,
  Compass,
  Package,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import ChartSelect from '@/components/shared/ChartSelect';
import { CANONICAL_PORTS } from '@/data/ports';
import {
  calculateSeaBagTotals,
  formatSizeLabel,
  getProductColorway,
  getStoreProductBySlug,
} from '@/data/store-products';
import type { CanonicalPortSlug } from '@/types/ports';
import type {
  PublicStoreReservation,
  SeaBagItem,
  StoreHandoffMethod,
  StoreOrderResponse,
} from '@/types/store';

interface SeaBagDrawerProps {
  open: boolean;
  items: SeaBagItem[];
  onClose: () => void;
  onUpdateQuantity: (lineId: string, delta: number) => void;
  onRemoveItem: (lineId: string) => void;
  onClearBag: () => void;
  onOrderSuccess: (reservation: PublicStoreReservation) => void;
}

const HANDOFF_OPTIONS: Array<{
  id: StoreHandoffMethod;
  label: string;
  sublabel: string;
  icon: 'anchor' | 'compass' | 'package';
}> = [
  {
    id: 'santa_barbara',
    label: 'Santa Barbara Send-Off',
    sublabel: 'Grab at Harbor Dock / Oct 2027',
    icon: 'anchor',
  },
  {
    id: 'milestone_port',
    label: 'Bring to My Milestone Port',
    sublabel: 'We stow it aboard until we meet',
    icon: 'compass',
  },
  {
    id: 'ship_home',
    label: 'Ship Straight Home',
    sublabel: 'Mailed at cost when Batch 01 prints',
    icon: 'package',
  },
];

export default function SeaBagDrawer({
  open,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearBag,
  onOrderSuccess,
}: SeaBagDrawerProps) {
  const { crew } = useCrew();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [handoffMethod, setHandoffMethod] =
    useState<StoreHandoffMethod>('santa_barbara');
  const [handoffPortSlug, setHandoffPortSlug] =
    useState<CanonicalPortSlug>('cabo-san-lucas');
  const [crewNote, setCrewNote] = useState('');
  const [shippingNotes, setShippingNotes] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmedReservation, setConfirmedReservation] =
    useState<PublicStoreReservation | null>(null);

  useEffect(() => {
    if (crew && !displayName) {
      setDisplayName(crew.displayName);
    }
  }, [crew, displayName]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const { totalItems, estimatedTotalUsd } = calculateSeaBagTotals(items);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (items.length === 0) {
      setErrorMessage('Pack at least one item in your Sea Bag before reserving.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/store/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName,
          email,
          handoffMethod,
          handoffPortSlug:
            handoffMethod === 'milestone_port' ? handoffPortSlug : null,
          crewNote: crewNote.trim() || undefined,
          shippingNotes:
            handoffMethod === 'ship_home' && shippingNotes.trim()
              ? shippingNotes.trim()
              : undefined,
          items: items.map((item) => ({
            itemSlug: item.itemSlug,
            size: item.size,
            colorwayId: item.colorwayId,
            quantity: item.quantity,
            ...(item.customTee ? { customTee: item.customTee } : {}),
          })),
          website,
        }),
      });

      const data = (await res.json()) as StoreOrderResponse;
      if (!res.ok || !data.success) {
        const firstFieldErr = data.errors
          ? Object.values(data.errors).flat()[0]
          : undefined;
        setErrorMessage(
          firstFieldErr || data.message || 'Unable to lock in your reservation.'
        );
        return;
      }

      if (data.reservation) {
        setConfirmedReservation(data.reservation);
        onOrderSuccess(data.reservation);
      }
      onClearBag();
      setCrewNote('');
      setShippingNotes('');
    } catch {
      setErrorMessage('Network hiccup — please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#062535]/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sea-bag-drawer-title"
      onClick={onClose}
    >
      <div
        className="relative flex h-full w-full max-w-lg flex-col border-l border-[#C8B484] bg-[#FAFBF4] text-[#09384E] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#D4D7C5] bg-[#F2F4E7] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#D84F29]" />
            <div>
              <h2
                id="sea-bag-drawer-title"
                className="font-display text-2xl tracking-[0.05em] text-[#09384E] leading-none uppercase"
              >
                YOUR SEA BAG
              </h2>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C] mt-0.5 tabular-nums">
                BATCH 01 CREW RESERVATION &bull; {totalItems} ITEM
                {totalItems === 1 ? '' : 'S'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sea Bag drawer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Embossed Brass Confirmation State */}
          {confirmedReservation && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl border-2 border-[#C39F58] bg-[#09384E] p-5 text-[#EDF1ED] space-y-4 shadow-md"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#1B576E] pb-3.5">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-6 w-6 text-[#C39F58] shrink-0" />
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
                      BATCH 01 LOCKED IN &bull; $0 CHARGED TODAY
                    </div>
                    <h3 className="font-display text-2xl tracking-[0.04em] text-[#FAFBF4] mt-0.5 leading-none">
                      {confirmedReservation.reservationCode}
                    </h3>
                  </div>
                </div>
                <span className="rounded-full border border-[#C39F58]/70 bg-[#062535] px-3 py-1 font-mono text-xs font-bold text-[#C39F58] tabular-nums">
                  ~${confirmedReservation.estimatedTotalUsd}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-[#CBE3E6] leading-relaxed">
                Nice work, <strong className="text-[#FAFBF4]">{confirmedReservation.displayName}</strong>! Your{' '}
                {confirmedReservation.totalItems} piece
                {confirmedReservation.totalItems === 1 ? '' : 's'} are now tallied on the Batch 01
                Crew Print-Run Board. Jeff &amp; Kevin will reach out privately when the screens go
                to press.
              </p>

              <ul className="space-y-1.5 border-t border-[#1B576E] pt-3 text-xs text-[#FAFBF4]">
                {confirmedReservation.items.map((line, idx) => (
                  <li key={`${line.itemSlug}-${idx}`} className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      {line.quantity}&times; {line.itemName} ({formatSizeLabel(line.size)})
                    </span>
                    <span className="font-mono text-[#C39F58] tabular-nums shrink-0">
                      ${line.unitPriceUsd * line.quantity}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href="#crew-batch-board"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#D84F29] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4] hover:bg-[#BD3F1D]"
                >
                  <span>View on Crew Board &rarr;</span>
                </a>
                <button
                  type="button"
                  onClick={() => setConfirmedReservation(null)}
                  className="rounded-full border border-[#1B576E] bg-[#062535] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#CBE3E6] hover:text-[#FAFBF4]"
                >
                  Keep Browsing
                </button>
              </div>
            </div>
          )}

          {/* Empty Sea Bag State */}
          {items.length === 0 && !confirmedReservation && (
            <div className="rounded-2xl border border-dashed border-[#C8B484] bg-[#F2F4E7] p-8 text-center space-y-3">
              <ShoppingBag className="mx-auto h-9 w-9 text-[#8C6B2C]" />
              <h3 className="font-serif text-xl font-bold text-[#09384E]">
                Your Sea Bag Is Empty
              </h3>
              <p className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed">
                Toss in the flagship <em>Tethered by Starlink</em> tee, a hand-woven Mexican straw
                hat, or stamp your own custom crew shirt to reserve your sizes for Batch 01.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 rounded-full bg-[#09384E] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] hover:bg-[#1B576E]"
              >
                <span>Explore the Rack</span>
              </button>
            </div>
          )}

          {/* Packed Sea Bag Line Items */}
          {items.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  PACKED GEAR ({totalItems})
                </span>
                <button
                  type="button"
                  onClick={onClearBag}
                  className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] hover:text-[#BD3F1D]"
                >
                  Empty Bag
                </button>
              </div>

              <div className="divide-y divide-[#E5E7D8] rounded-2xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5">
                {items.map((item) => {
                  const product = getStoreProductBySlug(item.itemSlug);
                  if (!product) return null;
                  const colorway = getProductColorway(product, item.colorwayId);
                  return (
                    <div key={item.lineId} className="flex gap-3 py-3.5">
                      <img
                        src={product.imageSrc}
                        alt={product.shortTitle}
                        className="h-16 w-20 shrink-0 rounded-xl border border-[#D4D7C5] object-cover bg-[#FAFBF4]"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-xs sm:text-sm font-bold text-[#09384E] leading-snug">
                            {product.shortTitle}
                          </h3>
                          <span className="font-mono text-xs font-bold text-[#09384E] tabular-nums shrink-0">
                            ${product.estimatedPriceUsd * item.quantity}
                          </span>
                        </div>
                        <div className="font-mono text-[10px] text-[#53717F]">
                          {colorway.name} &bull; {formatSizeLabel(item.size)}
                        </div>
                        {item.customTee && (
                          <div className="inline-flex items-center gap-1 rounded-md border border-[#C8B484] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] font-bold text-[#8C6B2C]">
                            <Sparkles className="h-3 w-3 shrink-0" />
                            <span className="truncate max-w-[200px]">
                              Custom: {item.customTee.crewHandle} &bull;{' '}
                              {item.customTee.milestoneSlug}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-1">
                          <div className="inline-flex items-center rounded-full border border-[#D4D7C5] bg-[#FAFBF4]">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.lineId, -1)}
                              aria-label={`Decrease quantity for ${product.shortTitle}`}
                              className="p-1.5 text-[#09384E] hover:text-[#D84F29]"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="px-2.5 font-mono text-xs font-bold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.lineId, 1)}
                              aria-label={`Increase quantity for ${product.shortTitle}`}
                              className="p-1.5 text-[#09384E] hover:text-[#1B7A5E]"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.lineId)}
                            aria-label={`Remove ${product.shortTitle} from Sea Bag`}
                            className="inline-flex items-center gap-1 font-mono text-[10px] text-[#53717F] hover:text-[#BD3F1D]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* At-Cost Estimate Box */}
              <div className="rounded-xl border border-[#C8B484] bg-[#E3F0F0] p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#09384E]">
                    Batch 01 At-Cost Estimate ({totalItems} piece{totalItems === 1 ? '' : 's'})
                  </span>
                  <span className="font-display text-2xl text-[#09384E] tabular-nums leading-none">
                    ~${estimatedTotalUsd}
                  </span>
                </div>
                <p className="text-[11px] text-[#1B576E] leading-relaxed">
                  <strong>$0 due today.</strong> This reserves your sizes for Jeff &amp; Kevin&apos;s
                  first friends-and-family print batch. We settle up at cost once printed.
                </p>
              </div>

              {/* Reservation Form */}
              <form onSubmit={handleSubmit} className="space-y-4 border-t border-[#D4D7C5] pt-4">
                <div className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  LOCK IN YOUR BATCH 01 RESERVATION
                </div>

                {/* Hidden Honeypot Anti-Spam Field */}
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="store-website">Website</label>
                  <input
                    id="store-website"
                    name="website"
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 block">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                      Name / Crew Handle *
                    </span>
                    <input
                      id="store-display-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Capt. Elena"
                      className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                    />
                  </label>

                  <label className="space-y-1 block">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                      Private Email *
                    </span>
                    <input
                      id="store-email"
                      type="email"
                      required
                      maxLength={120}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                    />
                  </label>
                </div>

                <p className="flex items-center gap-1.5 text-[11px] text-[#53717F]">
                  <Lock className="h-3.5 w-3.5 text-[#1B7A5E] shrink-0" />
                  <span>
                    Email &amp; shipping details are stored privately for skippers only&mdash;never
                    shown on the public Crew Board.
                  </span>
                </p>

                {/* Handoff Method Radio Cards */}
                <fieldset className="space-y-2">
                  <legend className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                    Where Should We Hand Off Your Gear?
                  </legend>
                  <div className="grid grid-cols-1 gap-2">
                    {HANDOFF_OPTIONS.map((opt) => {
                      const active = handoffMethod === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setHandoffMethod(opt.id)}
                          aria-pressed={active}
                          className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                            active
                              ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                              : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                          }`}
                        >
                          {opt.icon === 'anchor' && (
                            <Anchor className="h-4 w-4 text-[#C39F58] shrink-0" />
                          )}
                          {opt.icon === 'compass' && (
                            <Compass className="h-4 w-4 text-[#C39F58] shrink-0" />
                          )}
                          {opt.icon === 'package' && (
                            <Package className="h-4 w-4 text-[#C39F58] shrink-0" />
                          )}
                          <div>
                            <div className="text-xs font-bold">{opt.label}</div>
                            <div
                              className={`text-[11px] ${
                                active ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                              }`}
                            >
                              {opt.sublabel}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {handoffMethod === 'milestone_port' && (
                  <label className="space-y-1 block">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                      Select Milestone Port *
                    </span>
                    <ChartSelect
                      id="seabag-handoff-port"
                      value={handoffPortSlug}
                      onChange={(e) =>
                        setHandoffPortSlug(e.target.value as CanonicalPortSlug)
                      }
                    >
                      {CANONICAL_PORTS.map((port) => (
                        <option key={port.slug} value={port.slug}>
                          {port.orderNumber} &middot; {port.name}
                        </option>
                      ))}
                    </ChartSelect>
                  </label>
                )}

                {handoffMethod === 'ship_home' && (
                  <label className="space-y-1 block">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                      Private Shipping City / Notes (Optional)
                    </span>
                    <input
                      type="text"
                      maxLength={300}
                      value={shippingNotes}
                      onChange={(e) => setShippingNotes(e.target.value)}
                      placeholder="City/State or shipping instructions (kept private)"
                      className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                    />
                  </label>
                )}

                <label className="space-y-1 block">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                    Public Crew Note (Optional — Shown on Crew Board)
                  </span>
                  <textarea
                    rows={2}
                    maxLength={240}
                    value={crewNote}
                    onChange={(e) => setCrewNote(e.target.value)}
                    placeholder="e.g. Saving my Baja Sol straw hat for Playa La Ropa!"
                    className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                  />
                </label>

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-[#D84F29] bg-[#D84F29]/10 p-3 text-xs font-semibold text-[#BD3F1D]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#D84F29] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#FAFBF4] shadow-sm transition-colors hover:bg-[#BD3F1D] disabled:opacity-60"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>
                    {submitting
                      ? 'Saving Batch 01 Reservation...'
                      : `Reserve ${totalItems} Piece${totalItems === 1 ? '' : 's'} ($0 Today)`}
                  </span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
