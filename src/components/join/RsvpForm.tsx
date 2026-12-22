'use client';

import React, { useState, useEffect } from 'react';
import { CANONICAL_PORTS } from '@/data/ports';
import { CanonicalPortSlug } from '@/types/ports';
import {
  RosterEntry,
  ParticipationType,
  SailingExperience,
  RsvpSubmissionResponse,
} from '@/types/rsvp';
import {
  PARTICIPATION_LABELS,
  EXPERIENCE_LABELS,
  RsvpSubmissionSchema,
} from '@/lib/rsvp-schema';
import {
  Compass,
  CheckCircle2,
  Anchor,
  Calendar,
  AlertCircle,
  ChevronRight,
  Sailboat,
  HeartHandshake,
  ShieldCheck,
  Check,
} from 'lucide-react';

interface RsvpFormProps {
  initialPortSlug?: CanonicalPortSlug | null;
  initialParticipationType?: ParticipationType | null;
  onSuccess?: (entry: RosterEntry) => void;
}

export default function RsvpForm({
  initialPortSlug,
  initialParticipationType,
  onSuccess,
}: RsvpFormProps) {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [participationType, setParticipationType] = useState<ParticipationType>(
    initialParticipationType || 'both'
  );
  const [portSlugs, setPortSlugs] = useState<CanonicalPortSlug[]>(() => {
    if (initialPortSlug && CANONICAL_PORTS.some((p) => p.slug === initialPortSlug)) {
      return [initialPortSlug];
    }
    return ['santa-barbara'];
  });
  const [partySize, setPartySize] = useState<number>(1);
  const [sailingExperience, setSailingExperience] = useState<SailingExperience>('coastal_sailor');
  const [hypeNote, setHypeNote] = useState('');
  const [privateNotes, setPrivateNotes] = useState('');
  const [website, setWebsite] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submittedEntry, setSubmittedEntry] = useState<RosterEntry | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  useEffect(() => {
    if (initialPortSlug && CANONICAL_PORTS.some((p) => p.slug === initialPortSlug)) {
      setPortSlugs((prev) => (prev.includes(initialPortSlug) ? prev : [...prev, initialPortSlug]));
    }
  }, [initialPortSlug]);

  useEffect(() => {
    if (initialParticipationType) {
      setParticipationType(initialParticipationType);
    }
  }, [initialParticipationType]);

  const togglePort = (slug: CanonicalPortSlug) => {
    setPortSlugs((prev) => {
      if (prev.includes(slug)) {
        if (prev.length === 1) return prev;
        return prev.filter((s) => s !== slug);
      }
      return [...prev, slug];
    });
  };

  const selectAllPorts = () => setPortSlugs(CANONICAL_PORTS.map((p) => p.slug));
  const selectPacificPorts = () =>
    setPortSlugs(['santa-barbara', 'cabo-san-lucas', 'zihuatanejo', 'costa-rica', 'panama-san-blas']);
  const selectAtlanticMedPorts = () =>
    setPortSlugs(['grand-cayman', 'exuma-cays', 'bermuda', 'horta-azores', 'gibraltar', 'mallorca', 'amalfi-italy']);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);
    setFormErrors({});

    const payload = {
      displayName,
      email,
      phone,
      participationType,
      portSlugs,
      partySize,
      sailingExperience,
      hypeNote,
      privateNotes,
      website,
    };

    const validation = RsvpSubmissionSchema.safeParse(payload);
    if (!validation.success) {
      const errorsMap: Record<string, string> = {};
      for (const issue of validation.error.issues) {
        const field = issue.path[0] as string;
        if (!errorsMap[field]) errorsMap[field] = issue.message;
      }
      setFormErrors(errorsMap);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data: RsvpSubmissionResponse = await res.json();

      if (!res.ok || !data.success) {
        if (data.errors) {
          const formatted: Record<string, string> = {};
          for (const [key, msgs] of Object.entries(data.errors)) {
            formatted[key] = Array.isArray(msgs) ? msgs[0] : String(msgs);
          }
          setFormErrors(formatted);
        } else {
          setGeneralError(data.message || 'Submission failed. Please check your inputs and try again.');
        }
        setIsSubmitting(false);
        return;
      }

      if (data.entry) {
        setSubmittedEntry(data.entry);
        setIsDemoMode(Boolean(data.fallback));
        onSuccess?.(data.entry);
      }
    } catch (err) {
      console.error('Error submitting RSVP:', err);
      setGeneralError('Network error connecting to voyage server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmittedEntry(null);
    setDisplayName('');
    setEmail('');
    setPhone('');
    setHypeNote('');
    setPrivateNotes('');
    setWebsite('');
  };

  if (submittedEntry) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-2xl border-2 border-[#1B7A5E] bg-[#FAFBF4] p-6 sm:p-10 shadow-sm"
      >
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#1B7A5E]/15 text-[#1B7A5E] border border-[#1B7A5E]/40">
            <CheckCircle2 className="h-9 w-9" />
          </div>

          <h3 className="font-display text-4xl sm:text-5xl tracking-[0.03em] text-[#09384E]">
            WELCOME ABOARD, {submittedEntry.display_name.toUpperCase()}!
          </h3>

          <p className="mt-3 max-w-xl text-[#2D4E5E] text-sm sm:text-base leading-relaxed">
            Your berth request is logged on the official S/V Sur La Mer manifest for a party of{' '}
            <strong className="text-[#09384E]">{submittedEntry.party_size}</strong> across{' '}
            <strong className="text-[#D84F29]">
              {submittedEntry.port_slugs.length}{' '}
              {submittedEntry.port_slugs.length === 1 ? 'milestone' : 'milestones'}
            </strong>
            .
          </p>

          {isDemoMode && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#C8B484] bg-[#F2F4E7] px-3.5 py-1.5 font-mono text-xs text-[#8C6B2C]">
              <Compass className="h-3.5 w-3.5" />
              <span>Local Manifest Mode: Entry added directly to the live session roster below.</span>
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-xl text-left">
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4">
              <div className="font-mono text-[10px] uppercase text-[#53717F]">Role</div>
              <div className="mt-1 text-sm font-bold text-[#09384E]">
                {PARTICIPATION_LABELS[submittedEntry.participation_type].short}
              </div>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4">
              <div className="font-mono text-[10px] uppercase text-[#53717F]">Party Size</div>
              <div className="mt-1 text-sm font-bold text-[#D84F29]">
                {submittedEntry.party_size} {submittedEntry.party_size === 1 ? 'Voyager' : 'Voyagers'}
              </div>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4">
              <div className="font-mono text-[10px] uppercase text-[#53717F]">Status</div>
              <div className="mt-1 text-sm font-bold text-[#1B7A5E] capitalize">
                {submittedEntry.status}
              </div>
            </div>
          </div>

          <div className="mt-6 w-full max-w-xl rounded-xl border border-[#CBE3E6] bg-[#E3F0F0]/70 p-4 text-left">
            <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#09384E] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1B7A5E]" /> Next Steps &amp; Privacy Guarantee
            </h4>
            <ul className="mt-2 text-xs text-[#2D4E5E] space-y-1 list-disc list-inside">
              <li>Your email and phone stay strictly private (never exposed on the public roster).</li>
              <li>The skipper will confirm berth allocation and watch assignments directly via email.</li>
              <li>You will receive harbor rendezvous coordinates, festival dates, and packing checklists.</li>
            </ul>
          </div>

          <button
            type="button"
            onClick={resetForm}
            className="mt-7 inline-flex items-center gap-2 rounded-full border border-[#09384E] bg-[#09384E] px-6 py-2.5 text-sm font-bold text-[#FAFBF4] hover:bg-[#0E465F] transition-colors"
          >
            Submit Another Crew RSVP
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 sm:p-9 shadow-sm"
    >
      {/* Hidden Honeypot */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="rsvp-website">Do not fill this field</label>
        <input
          id="rsvp-website"
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className="border-b border-[#E5E7D8] pb-5 mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl tracking-[0.03em] text-[#09384E]">
            VOYAGE BOARDING APPLICATION
          </h2>
          <p className="mt-1 text-sm text-[#2D4E5E] max-w-2xl">
            Pick your participation style and milestones below. Your display name and hype note appear on the live roster; contact details remain private.
          </p>
        </div>
        <div className="font-mono text-xs text-[#8C6B2C] font-bold shrink-0">
          FORM 01 &bull; S/V SUR LA MER
        </div>
      </div>

      {generalError && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-6 flex items-start gap-3 rounded-xl border border-[#D84F29] bg-[#D84F29]/10 p-4 text-[#8F290E] text-sm"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Unable to submit application</div>
            <div>{generalError}</div>
          </div>
        </div>
      )}

      {/* 1. ROLE */}
      <div className="mb-8">
        <label className="block text-sm font-bold text-[#09384E] mb-1">
          1. Choose Your Expedition Role <span className="text-[#D84F29]">*</span>
        </label>
        <p className="text-xs text-[#53717F] mb-3">
          Select whether you want to sail offshore legs, meet us in harbor, or both:
        </p>
        <div
          role="radiogroup"
          aria-label="Expedition Role"
          className="grid grid-cols-1 md:grid-cols-3 gap-3"
        >
          {(['sail_leg', 'port_visit', 'both'] as ParticipationType[]).map((type) => {
            const isSelected = participationType === type;
            const meta = PARTICIPATION_LABELS[type];
            return (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setParticipationType(type)}
                className={`flex flex-col items-start p-4 rounded-xl border text-left transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] ${
                  isSelected
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:border-[#987B48]'
                }`}
              >
                <div className="flex items-center justify-between w-full mb-2">
                  <div className="flex items-center gap-2">
                    {type === 'sail_leg' && <Sailboat className={`h-5 w-5 ${isSelected ? 'text-[#C39F58]' : 'text-[#1B576E]'}`} />}
                    {type === 'port_visit' && <Anchor className={`h-5 w-5 ${isSelected ? 'text-[#C39F58]' : 'text-[#1B7A5E]'}`} />}
                    {type === 'both' && <HeartHandshake className={`h-5 w-5 ${isSelected ? 'text-[#C39F58]' : 'text-[#D84F29]'}`} />}
                    <span className="text-sm font-bold">{meta.short}</span>
                  </div>
                  {isSelected && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#D84F29] text-[#FAFBF4]">
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <p className={`text-xs leading-snug ${isSelected ? 'text-[#CBE3E6]' : 'text-[#2D4E5E]'}`}>
                  {meta.description}
                </p>
              </button>
            );
          })}
        </div>
        {formErrors.participationType && (
          <p role="alert" className="mt-2 text-xs text-[#BD3F1D] flex items-center gap-1">
            <AlertCircle className="h-3.5 w-3.5" />
            {formErrors.participationType}
          </p>
        )}
      </div>

      {/* 2. MILESTONES */}
      <div className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
          <label className="block text-sm font-bold text-[#09384E]">
            2. Select Desired Milestones / Legs <span className="text-[#D84F29]">*</span>{' '}
            <span className="font-mono text-xs font-semibold text-[#1B576E]">
              ({portSlugs.length} selected)
            </span>
          </label>
          <div className="flex flex-wrap gap-2.5 text-xs font-semibold">
            <button type="button" onClick={selectAllPorts} className="text-[#1B576E] hover:text-[#D84F29] underline">
              All 12 Milestones
            </button>
            <button type="button" onClick={selectPacificPorts} className="text-[#2D4E5E] hover:text-[#09384E] underline">
              Pacific Legs
            </button>
            <button type="button" onClick={selectAtlanticMedPorts} className="text-[#2D4E5E] hover:text-[#09384E] underline">
              Atlantic &amp; Med
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {CANONICAL_PORTS.map((port) => {
            const isChecked = portSlugs.includes(port.slug);
            return (
              <div
                key={port.slug}
                role="checkbox"
                aria-checked={isChecked}
                tabIndex={0}
                aria-label={`Milestone ${port.orderNumber}: ${port.name}`}
                onClick={() => togglePort(port.slug)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    togglePort(port.slug);
                  }
                }}
                className={`cursor-pointer flex flex-col justify-between p-3 rounded-xl border text-left transition select-none focus:outline-none focus:ring-2 focus:ring-[#C39F58] ${
                  isChecked
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:border-[#987B48]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-[10px] font-mono font-bold ${isChecked ? 'text-[#C39F58]' : 'text-[#8C6B2C]'}`}>
                      #{port.orderNumber}
                    </span>
                    <span
                      className={`h-4 w-4 rounded border flex items-center justify-center ${
                        isChecked ? 'border-[#D84F29] bg-[#D84F29] text-[#FAFBF4]' : 'border-[#9DB4BE]'
                      }`}
                    >
                      {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                  </div>
                  <div className="text-xs font-bold">{port.shortName}</div>
                </div>
                <div
                  className={`mt-2 pt-2 border-t flex items-center justify-between text-[10px] font-mono ${
                    isChecked ? 'border-[#1B576E] text-[#CBE3E6]' : 'border-[#D4D7C5] text-[#53717F]'
                  }`}
                >
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {port.arrivalWindow.split(' ')[0]}
                  </span>
                  <span>{port.legNM} NM</span>
                </div>
              </div>
            );
          })}
        </div>
        {formErrors.portSlugs && (
          <p role="alert" className="mt-2 text-xs text-[#BD3F1D] flex items-center gap-1">
            <AlertCircle className="h-3.5 w-3.5" />
            {formErrors.portSlugs}
          </p>
        )}
      </div>

      {/* 3 & 4. PARTY SIZE & EXPERIENCE */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div>
          <label id="rsvp-party-size-label" className="block text-sm font-bold text-[#09384E] mb-1">
            3. Party Size (Berths Requested) <span className="text-[#D84F29]">*</span>
          </label>
          <p className="text-xs text-[#53717F] mb-3">
            Total travelers in your group:
          </p>
          <div
            role="group"
            aria-labelledby="rsvp-party-size-label"
            className="flex items-center gap-2"
          >
            {[1, 2, 3, 4, 5, 6].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setPartySize(num)}
                aria-pressed={partySize === num}
                className={`flex-1 py-2.5 rounded-full border text-sm font-bold font-mono transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] ${
                  partySize === num
                    ? 'border-[#D84F29] bg-[#D84F29] text-[#FAFBF4] shadow-sm'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:border-[#987B48]'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
          {formErrors.partySize && <p role="alert" className="mt-2 text-xs text-[#BD3F1D]">{formErrors.partySize}</p>}
        </div>

        <div>
          <label htmlFor="rsvp-sailing-experience" className="block text-sm font-bold text-[#09384E] mb-1">
            4. Sailing Experience Level
          </label>
          <p className="text-xs text-[#53717F] mb-3">
            Zero sailing experience needed for harbor visits:
          </p>
          <select
            id="rsvp-sailing-experience"
            value={sailingExperience}
            onChange={(e) => setSailingExperience(e.target.value as SailingExperience)}
            className="w-full rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm font-semibold text-[#09384E] focus:border-[#C39F58] focus:ring-1 focus:ring-[#C39F58] focus:outline-none"
          >
            {(Object.keys(EXPERIENCE_LABELS) as SailingExperience[]).map((exp) => (
              <option key={exp} value={exp}>
                {EXPERIENCE_LABELS[exp].label}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[11px] text-[#53717F]">{EXPERIENCE_LABELS[sailingExperience].hint}</p>
        </div>
      </div>

      {/* CONTACT DETAILS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div>
          <label htmlFor="rsvp-display-name" className="block text-sm font-bold text-[#09384E] mb-1">
            Public Display Name <span className="text-[#D84F29]">*</span>
          </label>
          <input
            id="rsvp-display-name"
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Elena Rostova or The Millers"
            className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-[#09384E] bg-[#F2F4E7] placeholder:text-[#78929E] focus:outline-none ${
              formErrors.displayName ? 'border-[#D84F29] focus:ring-1 focus:ring-[#D84F29]' : 'border-[#D4D7C5] focus:border-[#C39F58] focus:ring-1 focus:ring-[#C39F58]'
            }`}
          />
          <span className="mt-1 block text-[11px] text-[#53717F]">Shown on the public manifest below.</span>
          {formErrors.displayName && <p role="alert" className="mt-1 text-xs text-[#BD3F1D]">{formErrors.displayName}</p>}
        </div>

        <div>
          <label htmlFor="rsvp-email" className="block text-sm font-bold text-[#09384E] mb-1">
            Email Address <span className="text-[#D84F29]">*</span>
          </label>
          <input
            id="rsvp-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="captain@example.com"
            className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-[#09384E] bg-[#F2F4E7] placeholder:text-[#78929E] focus:outline-none ${
              formErrors.email ? 'border-[#D84F29] focus:ring-1 focus:ring-[#D84F29]' : 'border-[#D4D7C5] focus:border-[#C39F58] focus:ring-1 focus:ring-[#C39F58]'
            }`}
          />
          <span className="mt-1 block text-[11px] text-[#1B7A5E] font-semibold">
            Strictly Private &bull; Never displayed publicly.
          </span>
          {formErrors.email && <p role="alert" className="mt-1 text-xs text-[#BD3F1D]">{formErrors.email}</p>}
        </div>

        <div>
          <label htmlFor="rsvp-phone" className="block text-sm font-bold text-[#09384E] mb-1">
            Phone / WhatsApp <span className="text-xs font-normal text-[#53717F]">(Optional)</span>
          </label>
          <input
            id="rsvp-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 (805) 555-0199"
            className="w-full rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#78929E] focus:border-[#C39F58] focus:ring-1 focus:ring-[#C39F58] focus:outline-none"
          />
          <span className="mt-1 block text-[11px] text-[#53717F]">For harbor rendezvous WhatsApp messages.</span>
        </div>
      </div>

      {/* HYPE NOTE & PRIVATE NOTES */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="rsvp-hype-note" className="block text-sm font-bold text-[#09384E]">Public Hype Note / Shoutout</label>
            <span className="text-[11px] font-mono text-[#53717F] tabular-nums">{hypeNote.length}/280</span>
          </div>
          <textarea
            id="rsvp-hype-note"
            rows={3}
            maxLength={280}
            value={hypeNote}
            onChange={(e) => setHypeNote(e.target.value)}
            placeholder="e.g. Fired up for the Panama Canal locks and San Blas lobster dinners!"
            className="w-full rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] p-3 text-sm text-[#09384E] placeholder:text-[#78929E] focus:border-[#C39F58] focus:ring-1 focus:ring-[#C39F58] focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="rsvp-private-notes" className="block text-sm font-bold text-[#09384E]">Private Notes to Skipper</label>
            <span className="text-[11px] font-mono text-[#53717F] tabular-nums">{privateNotes.length}/500</span>
          </div>
          <textarea
            id="rsvp-private-notes"
            rows={3}
            maxLength={500}
            value={privateNotes}
            onChange={(e) => setPrivateNotes(e.target.value)}
            placeholder="Sailing certifications, dietary notes, exact arrival flight windows."
            className="w-full rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] p-3 text-sm text-[#09384E] placeholder:text-[#78929E] focus:border-[#C39F58] focus:ring-1 focus:ring-[#C39F58] focus:outline-none"
          />
          <span className="text-[11px] text-[#1B7A5E] font-semibold">Strictly Private &bull; Skipper eyes only.</span>
        </div>
      </div>

      {/* SUBMIT */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-6 border-t border-[#E5E7D8]">
        <div className="flex items-center gap-2 text-xs text-[#53717F]">
          <ShieldCheck className="h-4 w-4 text-[#1B7A5E] shrink-0" />
          <span>Encrypted Submission &bull; Zero PII Publicly Exposed</span>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#D84F29] px-8 py-3.5 text-sm font-bold text-[#FAFBF4] shadow-sm hover:bg-[#BD3F1D] disabled:opacity-50 transition-colors cursor-pointer"
        >
          {isSubmitting ? (
            <span>Registering Berth...</span>
          ) : (
            <>
              <span>Join the Voyage Manifest</span>
              <ChevronRight className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
