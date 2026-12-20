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
  Users,
  Award,
  Sparkles,
  MapPin,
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
  onSuccess?: (entry: RosterEntry) => void;
}

export default function RsvpForm({ initialPortSlug, onSuccess }: RsvpFormProps) {
  // Form fields
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [participationType, setParticipationType] = useState<ParticipationType>('both');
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
  const [website, setWebsite] = useState(''); // honeypot

  // Status & Validation
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submittedEntry, setSubmittedEntry] = useState<RosterEntry | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Sync initialPortSlug if it changes via search params
  useEffect(() => {
    if (initialPortSlug && CANONICAL_PORTS.some((p) => p.slug === initialPortSlug)) {
      setPortSlugs((prev) => (prev.includes(initialPortSlug) ? prev : [...prev, initialPortSlug]));
    }
  }, [initialPortSlug]);

  const togglePort = (slug: CanonicalPortSlug) => {
    setPortSlugs((prev) => {
      if (prev.includes(slug)) {
        if (prev.length === 1) return prev; // Keep at least one selected
        return prev.filter((s) => s !== slug);
      } else {
        return [...prev, slug];
      }
    });
  };

  const selectAllPorts = () => {
    setPortSlugs(CANONICAL_PORTS.map((p) => p.slug));
  };

  const selectPacificPorts = () => {
    setPortSlugs(['santa-barbara', 'cabo-san-lucas', 'zihuatanejo', 'costa-rica', 'panama-san-blas']);
  };

  const selectAtlanticMedPorts = () => {
    setPortSlugs(['grand-cayman', 'exuma-cays', 'bermuda', 'horta-azores', 'gibraltar', 'mallorca', 'amalfi-italy']);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);
    setFormErrors({});

    // Client-side Zod validation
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
        if (!errorsMap[field]) {
          errorsMap[field] = issue.message;
        }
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
        if (onSuccess) {
          onSuccess(data.entry);
        }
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
      <div className="rounded-2xl border border-emerald-500/40 bg-gradient-to-b from-[#0b273d] to-[#081726] p-6 sm:p-10 shadow-2xl backdrop-blur">
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="h-10 w-10 animate-pulse text-emerald-400" />
            <Sparkles className="absolute -top-1 -right-1 h-6 w-6 text-amber-400 animate-bounce" />
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-300">
            Berth Application Confirmed
          </span>

          <h3 className="mt-3 text-2xl sm:text-3xl font-extrabold text-white">
            Welcome Aboard, {submittedEntry.display_name}!
          </h3>

          <p className="mt-3 max-w-xl text-slate-300 text-sm sm:text-base leading-relaxed">
            Your interest has been logged in the official ship manifest. We have recorded your party of{' '}
            <strong className="text-white">{submittedEntry.party_size}</strong> for{' '}
            <strong className="text-cyan-400">
              {submittedEntry.port_slugs.length}{' '}
              {submittedEntry.port_slugs.length === 1 ? 'port / leg' : 'ports & legs'}
            </strong>
            .
          </p>

          {isDemoMode && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-300">
              <Compass className="h-3.5 w-3.5" />
              <span>Offline / Local Mode: Entry added to live browser manifest.</span>
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-xl text-left">
            <div className="rounded-xl border border-white/10 bg-[#081726]/60 p-4">
              <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">Role</div>
              <div className="mt-1 text-sm font-bold text-cyan-400">
                {PARTICIPATION_LABELS[submittedEntry.participation_type].short}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#081726]/60 p-4">
              <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">Crew Size</div>
              <div className="mt-1 text-sm font-bold text-amber-400">
                {submittedEntry.party_size} {submittedEntry.party_size === 1 ? 'Sailor' : 'Sailors'}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#081726]/60 p-4">
              <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">Status</div>
              <div className="mt-1 text-sm font-bold text-emerald-400 capitalize">
                {submittedEntry.status}
              </div>
            </div>
          </div>

          <div className="mt-6 w-full max-w-xl rounded-xl border border-cyan-500/20 bg-cyan-950/20 p-4 text-left">
            <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" /> Next Steps &amp; Watch Assignment
            </h4>
            <ul className="mt-2 text-xs text-slate-300 space-y-1.5 list-disc list-inside">
              <li>Your contact info is strictly private (zero PII publicly exposed).</li>
              <li>The skipper will review the berth chart and email you berth confirmations.</li>
              <li>You will receive passage dossiers, marina rendezvous coordinates &amp; packing guidance.</li>
            </ul>
          </div>

          <button
            type="button"
            onClick={resetForm}
            className="mt-8 inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-2.5 text-sm font-semibold text-white hover:bg-white/10 hover:border-white/30 transition"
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
      className="rounded-2xl border border-[#1e3a54] bg-gradient-to-b from-[#0b2239]/95 to-[#081726]/95 p-6 sm:p-10 shadow-2xl backdrop-blur"
    >
      {/* Hidden Honeypot Field for Spam Protection */}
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

      <div className="border-b border-[#1e3a54] pb-6 mb-8">
        <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider">
          <Anchor className="h-4 w-4" />
          <span>Voyage Manifest Application</span>
        </div>
        <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          Reserve Your Berth on S/V Sur La Mer
        </h2>
        <p className="mt-2 text-slate-300 text-sm max-w-2xl">
          Whether you want to stand night watches offshore or rendezvous for harbor dinners in
          paradise, join our expedition crew. Public roster displays your name &amp; hype note;
          contact info remains strictly confidential.
        </p>
      </div>

      {generalError && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-300 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
          <div>
            <div className="font-semibold">Unable to submit application</div>
            <div>{generalError}</div>
          </div>
        </div>
      )}

      {/* SECTION 1: PARTICIPATION ROLE */}
      <div className="mb-8">
        <label className="block text-sm font-bold text-white mb-2">
          1. Choose Your Expedition Role <span className="text-cyan-400">*</span>
        </label>
        <p className="text-xs text-slate-400 mb-4">
          Select how you would like to experience the voyage:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(['sail_leg', 'port_visit', 'both'] as ParticipationType[]).map((type) => {
            const isSelected = participationType === type;
            const meta = PARTICIPATION_LABELS[type];
            return (
              <button
                key={type}
                type="button"
                onClick={() => setParticipationType(type)}
                className={`relative flex flex-col items-start p-4 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'border-cyan-400 bg-cyan-950/40 shadow-lg shadow-cyan-950/40 ring-1 ring-cyan-400'
                    : 'border-[#1e3a54] bg-[#081726]/60 hover:border-slate-500 hover:bg-[#0b2239]'
                }`}
              >
                <div className="flex items-center justify-between w-full mb-2">
                  <div className="flex items-center gap-2">
                    {type === 'sail_leg' && <Sailboat className="h-5 w-5 text-cyan-400" />}
                    {type === 'port_visit' && <Anchor className="h-5 w-5 text-emerald-400" />}
                    {type === 'both' && <HeartHandshake className="h-5 w-5 text-amber-400" />}
                    <span className="text-sm font-bold text-white">{meta.short}</span>
                  </div>
                  {isSelected && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-400 text-[#081726]">
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 leading-snug">{meta.description}</p>
              </button>
            );
          })}
        </div>
        {formErrors.participationType && (
          <p className="mt-2 text-xs text-rose-400 flex items-center gap-1">
            <AlertCircle className="h-3.5 w-3.5" />
            {formErrors.participationType}
          </p>
        )}
      </div>

      {/* SECTION 2: PORT & PASSAGE SELECTION */}
      <div className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
          <label className="block text-sm font-bold text-white">
            2. Select Desired Ports / Passages <span className="text-cyan-400">*</span>{' '}
            <span className="text-xs font-normal text-cyan-300">
              ({portSlugs.length} selected)
            </span>
          </label>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={selectAllPorts}
              className="text-cyan-400 hover:text-cyan-300 underline font-medium"
            >
              All 12 Ports
            </button>
            <span className="text-slate-600">•</span>
            <button
              type="button"
              onClick={selectPacificPorts}
              className="text-slate-300 hover:text-white underline font-medium"
            >
              Pacific Passages
            </button>
            <span className="text-slate-600">•</span>
            <button
              type="button"
              onClick={selectAtlanticMedPorts}
              className="text-slate-300 hover:text-white underline font-medium"
            >
              Atlantic &amp; Med
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-400 mb-3">
          Select one or multiple stops where you want to embark, disembark, or meet in harbor:
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-80 overflow-y-auto pr-1 custom-scrollbar">
          {CANONICAL_PORTS.map((port) => {
            const isChecked = portSlugs.includes(port.slug);
            return (
              <div
                key={port.slug}
                onClick={() => togglePort(port.slug)}
                className={`cursor-pointer group flex flex-col justify-between p-3 rounded-xl border text-left transition select-none ${
                  isChecked
                    ? 'border-cyan-400 bg-cyan-950/40 text-white'
                    : 'border-[#1e3a54] bg-[#081726]/70 text-slate-400 hover:border-slate-500 hover:bg-[#0b2239]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-mono tracking-wider font-bold text-slate-400 group-hover:text-slate-200">
                      #{port.orderNumber}
                    </span>
                    <span
                      className={`h-4 w-4 rounded border flex items-center justify-center ${
                        isChecked
                          ? 'border-cyan-400 bg-cyan-400 text-[#081726]'
                          : 'border-slate-600 bg-transparent'
                      }`}
                    >
                      {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                  </div>
                  <div
                    className={`text-xs font-bold ${
                      isChecked ? 'text-white' : 'text-slate-200'
                    }`}
                  >
                    {port.shortName}
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-white/5 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-cyan-400/80" />
                    {port.arrivalWindow.split(' ')[0]}
                  </span>
                  <span>{port.legNM} NM</span>
                </div>
              </div>
            );
          })}
        </div>
        {formErrors.portSlugs && (
          <p className="mt-2 text-xs text-rose-400 flex items-center gap-1">
            <AlertCircle className="h-3.5 w-3.5" />
            {formErrors.portSlugs}
          </p>
        )}
      </div>

      {/* SECTION 3: PARTY SIZE & SAILING EXPERIENCE */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div>
          <label className="block text-sm font-bold text-white mb-1">
            3. Party Size (Berths Requested) <span className="text-cyan-400">*</span>
          </label>
          <p className="text-xs text-slate-400 mb-3">
            Total number of crew or guests in your traveling party:
          </p>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5, 6].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setPartySize(num)}
                className={`flex-1 py-2.5 rounded-xl border text-sm font-bold transition ${
                  partySize === num
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300 ring-1 ring-amber-400'
                    : 'border-[#1e3a54] bg-[#081726]/60 text-slate-300 hover:border-slate-500'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
          {formErrors.partySize && (
            <p className="mt-2 text-xs text-rose-400 flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5" />
              {formErrors.partySize}
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-bold text-white mb-1">
            4. Sailing Experience Level
          </label>
          <p className="text-xs text-slate-400 mb-3">
            Helps skipper plan watch rotation rosters &amp; safety briefings:
          </p>
          <select
            value={sailingExperience}
            onChange={(e) => setSailingExperience(e.target.value as SailingExperience)}
            className="w-full rounded-xl border border-[#1e3a54] bg-[#081726] px-3.5 py-2.5 text-sm font-medium text-white focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
          >
            {(Object.keys(EXPERIENCE_LABELS) as SailingExperience[]).map((exp) => (
              <option key={exp} value={exp}>
                {EXPERIENCE_LABELS[exp].label}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[11px] text-slate-400">
            {EXPERIENCE_LABELS[sailingExperience].hint}
          </p>
        </div>
      </div>

      {/* SECTION 4: CONTACT & MANIFEST IDENTITY */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div>
          <label className="block text-sm font-bold text-white mb-1">
            Public Display Name <span className="text-cyan-400">*</span>
          </label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Elena Rostova or The Millers"
            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-white bg-[#081726] focus:outline-none focus:ring-1 ${
              formErrors.displayName
                ? 'border-rose-500 focus:ring-rose-500'
                : 'border-[#1e3a54] focus:border-cyan-400 focus:ring-cyan-400'
            }`}
          />
          <span className="mt-1 block text-[11px] text-slate-400">
            Visible on the live public roster board.
          </span>
          {formErrors.displayName && (
            <p className="mt-1 text-xs text-rose-400">{formErrors.displayName}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-bold text-white mb-1">
            Email Address <span className="text-cyan-400">*</span>
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="captain@example.com"
            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-white bg-[#081726] focus:outline-none focus:ring-1 ${
              formErrors.email
                ? 'border-rose-500 focus:ring-rose-500'
                : 'border-[#1e3a54] focus:border-cyan-400 focus:ring-cyan-400'
            }`}
          />
          <span className="mt-1 block text-[11px] text-emerald-400 font-medium">
            Strictly Private • Never displayed publicly.
          </span>
          {formErrors.email && (
            <p className="mt-1 text-xs text-rose-400">{formErrors.email}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-bold text-white mb-1">
            Phone / WhatsApp <span className="text-xs font-normal text-slate-400">(Optional)</span>
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 (805) 555-0199"
            className="w-full rounded-xl border border-[#1e3a54] bg-[#081726] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
          />
          <span className="mt-1 block text-[11px] text-slate-400">
            For urgent harbor coordinate SMS/WhatsApp.
          </span>
        </div>
      </div>

      {/* SECTION 5: NOTES & PUBLIC HYPE */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-sm font-bold text-white">
              Public Hype Note / Shoutout
            </label>
            <span
              className={`text-[11px] font-mono ${
                hypeNote.length > 260 ? 'text-amber-400' : 'text-slate-400'
              }`}
            >
              {hypeNote.length}/280
            </span>
          </div>
          <textarea
            rows={3}
            maxLength={280}
            value={hypeNote}
            onChange={(e) => setHypeNote(e.target.value)}
            placeholder="e.g. Stoked to cross the Panama Canal and explore the San Blas cays with the crew!"
            className="w-full rounded-xl border border-[#1e3a54] bg-[#081726] p-3 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
          />
          <span className="text-[11px] text-slate-400">
            Displays on your public roster card for other voyagers to see.
          </span>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-sm font-bold text-white">
              Private Notes to Skipper
            </label>
            <span className="text-[11px] font-mono text-slate-400">{privateNotes.length}/500</span>
          </div>
          <textarea
            rows={3}
            maxLength={500}
            value={privateNotes}
            onChange={(e) => setPrivateNotes(e.target.value)}
            placeholder="Dietary preferences, certifications (ASA, RYA), medical notes, or arrival dates."
            className="w-full rounded-xl border border-[#1e3a54] bg-[#081726] p-3 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
          />
          <span className="text-[11px] text-emerald-400 font-medium">
            Strictly Private • Only visible to the skipper.
          </span>
        </div>
      </div>

      {/* SUBMISSION FOOTER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-6 border-t border-[#1e3a54]">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>SSL Secured • PII Protected with Postgres Row-Level Security</span>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="relative inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-sky-500 to-blue-600 px-8 py-3.5 text-sm font-bold text-[#081726] shadow-lg shadow-cyan-500/25 hover:from-cyan-400 hover:to-blue-500 active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none transition cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#081726] border-t-transparent" />
              <span>Registering Berth...</span>
            </>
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
