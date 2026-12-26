'use client';

import React, { useEffect, useState } from 'react';
import {
  Anchor,
  Compass,
  Send,
  Shuffle,
  Wine,
} from 'lucide-react';
import {
  BOTTLE_CATEGORIES,
  SEEDED_BOTTLES,
  type BottleCategory,
  type MessageBottle,
} from '@/data/cockpit-arcade';
import { createClientBottle } from '@/lib/cockpit-arcade';

const STORAGE_KEY = 'sur-la-mer:message-bottles:v1';

function mergeBottles(primary: MessageBottle[], secondary: readonly MessageBottle[]): MessageBottle[] {
  const seen = new Set<string>();
  const merged: MessageBottle[] = [];
  for (const item of [...primary, ...secondary]) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export default function MessageBottleWall() {
  const [bottles, setBottles] = useState<MessageBottle[]>([...SEEDED_BOTTLES]);
  const [activeCategory, setActiveCategory] = useState<'All' | BottleCategory>('All');
  const [spotlightId, setSpotlightId] = useState<string | null>(null);

  // Form state
  const [author, setAuthor] = useState('');
  const [homePort, setHomePort] = useState('');
  const [category, setCategory] = useState<BottleCategory>('Cockpit Toast');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formNotice, setFormNotice] = useState('');

  useEffect(() => {
    let localSaved: MessageBottle[] = [];
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          localSaved = parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }

    if (localSaved.length > 0) {
      setBottles((prev) => mergeBottles(localSaved, prev));
    }

    fetch('/api/bottles')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.bottles && Array.isArray(data.bottles)) {
          setBottles((prev) => mergeBottles(localSaved, mergeBottles(data.bottles, prev)));
        }
      })
      .catch(() => {
        // Seeded + local bottles already available
      });
  }, []);

  const visibleBottles =
    activeCategory === 'All'
      ? bottles
      : bottles.filter((b) => b.category === activeCategory);

  const spotlightBottle =
    bottles.find((b) => b.id === spotlightId) ?? bottles[0] ?? null;

  function handlePullRandomBottle() {
    if (bottles.length === 0) return;
    const pool = bottles.length > 1 ? bottles.filter((b) => b.id !== spotlightId) : bottles;
    const picked = pool[Math.floor(Math.random() * pool.length)] ?? bottles[0];
    setSpotlightId(picked.id);
    setFormNotice(`Pulled a bottle from ${picked.author} (${picked.homePort}).`);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setFormNotice('');

    const localAttempt = createClientBottle({ author, homePort, category, message });
    if (!localAttempt.ok) {
      setFormError(localAttempt.error);
      return;
    }

    setIsSubmitting(true);
    let savedBottle = localAttempt.bottle;

    try {
      const response = await fetch('/api/bottles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author: savedBottle.author,
          homePort: savedBottle.homePort,
          category: savedBottle.category,
          message: savedBottle.message,
        }),
      });
      if (response.ok) {
        const payload = await response.json();
        if (payload?.bottle) {
          savedBottle = payload.bottle;
        }
      }
    } catch {
      // Fall back smoothly to local persistence
    } finally {
      setIsSubmitting(false);
    }

    setBottles((prev) => {
      const next = mergeBottles([savedBottle], prev);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next.slice(0, 30)));
      } catch {
        // Ignore quota errors
      }
      return next;
    });

    setSpotlightId(savedBottle.id);
    setAuthor('');
    setHomePort('');
    setMessage('');
    setFormNotice('Your Message in a Bottle is afloat in the cockpit!');
  }

  return (
    <div id="message-bottle" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 5 Cols: Toss a Bottle Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 text-[#09384E] space-y-4"
      >
        <div className="border-b border-[#D4D7C5] pb-3.5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            COCKPIT GUESTBOOK &bull; FRIENDS &amp; FAMILY
          </p>
          <h3 className="font-display text-3xl tracking-[0.04em] uppercase leading-none mt-1">
            TOSS A MESSAGE IN A BOTTLE
          </h3>
          <p className="text-xs text-[#53717F] mt-1">
            Drop a sunset toast, Jimmy Buffett song request, voyage dare, or a &ldquo;save me a bunk in Horta&rdquo; note.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label
              htmlFor="bottle-author"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]"
            >
              YOUR NAME
            </label>
            <input
              id="bottle-author"
              name="author"
              type="text"
              required
              autoComplete="name"
              maxLength={50}
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Sarah M.…"
              className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 text-sm text-[#09384E] placeholder:text-[#53717F] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="bottle-homeport"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]"
            >
              HOME PORT
            </label>
            <input
              id="bottle-homeport"
              name="homePort"
              type="text"
              autoComplete="off"
              maxLength={50}
              value={homePort}
              onChange={(e) => setHomePort(e.target.value)}
              placeholder="San Diego, CA…"
              className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 text-sm text-[#09384E] placeholder:text-[#53717F] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="bottle-category"
            className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]"
          >
            BOTTLE TAG
          </label>
          <select
            id="bottle-category"
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as BottleCategory)}
            className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2.5 text-sm text-[#09384E] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
          >
            {BOTTLE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label
              htmlFor="bottle-message"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]"
            >
              YOUR NOTE TO THE CREW
            </label>
            <span className="font-mono text-[10px] tabular-nums text-[#53717F]">
              {message.length}/280
            </span>
          </div>
          <textarea
            id="bottle-message"
            name="message"
            required
            rows={3}
            maxLength={280}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Save me a bunk in the Exumas—and keep the limeade cold…"
            className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 text-sm text-[#09384E] placeholder:text-[#53717F] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
          />
        </div>

        {formError && (
          <p role="alert" className="text-xs font-semibold text-[#BD3F1D]">
            {formError}
          </p>
        )}

        {formNotice && (
          <p aria-live="polite" className="text-xs font-semibold text-[#1B7A5E]">
            {formNotice}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#D84F29] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#BD3F1D] disabled:opacity-60"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isSubmitting ? 'Corking Bottle…' : 'Toss Bottle Into the Sea'}</span>
        </button>
      </form>

      {/* Right 7 Cols: Spotlight + Floating Toast Wall */}
      <div className="lg:col-span-7 space-y-4">
        {/* Pull a Random Bottle Spotlight */}
        {spotlightBottle && (
          <div
            className="rounded-2xl border border-[#1B576E] bg-[#09384E] p-5 text-[#FAFBF4] space-y-3"
            aria-live="polite"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
                <Wine className="h-3.5 w-3.5" aria-hidden="true" />
                <span>FEATURED BOTTLE &bull; {spotlightBottle.category.toUpperCase()}</span>
              </div>
              <button
                type="button"
                onClick={handlePullRandomBottle}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#C39F58]/70 bg-[#062535] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#C39F58] transition-colors hover:bg-[#1B576E] hover:text-[#FAFBF4]"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pull Random Bottle</span>
              </button>
            </div>

            <p className="font-editorial italic text-lg sm:text-xl text-[#FAFBF4] leading-snug">
              &ldquo;{spotlightBottle.message}&rdquo;
            </p>

            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#CBE3E6]">
              <span className="font-bold text-[#FAFBF4]">&mdash; {spotlightBottle.author}</span>
              <span className="inline-flex items-center gap-1 text-[#A5CED4]">
                <Compass className="h-3 w-3 text-[#C39F58]" aria-hidden="true" />
                {spotlightBottle.homePort}
              </span>
            </div>
          </div>
        )}

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter bottles by category">
          {(['All', ...BOTTLE_CATEGORIES] as const).map((cat) => {
            const selected = cat === activeCategory;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={selected}
                onClick={() => setActiveCategory(cat)}
                className={`rounded-full border px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors ${
                  selected
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                    : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Bottle Cards Grid */}
        {visibleBottles.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visibleBottles.map((bottle) => (
              <article
                key={bottle.id}
                className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                    {bottle.category}
                  </span>
                  <Anchor className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                </div>
                <p className="text-sm text-[#2D4E5E] leading-relaxed">{bottle.message}</p>
                <p className="border-t border-[#D4D7C5] pt-2 font-mono text-[11px] text-[#53717F]">
                  <strong className="text-[#09384E]">{bottle.author}</strong> &bull; {bottle.homePort}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 text-center space-y-2">
            <p className="text-sm font-bold text-[#09384E]">
              No bottles drifting under &ldquo;{activeCategory}&rdquo; yet.
            </p>
            <p className="text-xs text-[#53717F]">
              Be the first to toss one in using the form on the left!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
