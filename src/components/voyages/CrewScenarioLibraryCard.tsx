'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  FileText,
  Pencil,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { buildVoyageDossierUrl } from '@/lib/voyage-dossier';
import type { CorridorRef, LayoverBlock, NamingDisplayMode } from '@/types/routing';

export interface SavedScenarioLibraryItem {
  id: string;
  slug: string;
  crewId?: string;
  title: string;
  description: string;
  vesselProfileId?: string;
  authorHandle: string;
  authorDisplayName: string;
  originNodeId: string;
  destinationNodeId: string;
  corridorRefs: CorridorRef[];
  layovers: LayoverBlock[];
  startDate: string;
  namingMode: NamingDisplayMode;
  isOfficial: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CrewLibraryEditInput {
  title: string;
  description: string;
  startDate: string;
  isOfficial?: boolean;
  includeActiveRoute: boolean;
}

export interface CrewScenarioLibraryCardProps {
  savedScenarios: SavedScenarioLibraryItem[];
  activeScenarioId: string;
  currentCrew: { id: string; handle: string; isSkipper: boolean } | null;
  onLoadScenario: (scenario: SavedScenarioLibraryItem) => void;
  onEditScenario: (
    scenario: SavedScenarioLibraryItem,
    input: CrewLibraryEditInput
  ) => Promise<{ ok: boolean; message?: string }>;
  onDuplicateScenario: (
    scenario: SavedScenarioLibraryItem
  ) => Promise<{ ok: boolean; message?: string }>;
  onDeleteScenario: (
    scenario: SavedScenarioLibraryItem
  ) => Promise<{ ok: boolean; message?: string }>;
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy execCommand copy
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-9999px';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }
  return false;
}

export default function CrewScenarioLibraryCard({
  savedScenarios,
  activeScenarioId,
  currentCrew,
  onLoadScenario,
  onEditScenario,
  onDuplicateScenario,
  onDeleteScenario,
}: CrewScenarioLibraryCardProps) {
  const [showAll, setShowAll] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStartDate, setEditStartDate] = useState('');
  const [editIsOfficial, setEditIsOfficial] = useState(false);
  const [editIncludeActiveRoute, setEditIncludeActiveRoute] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const visibleScenarios = showAll
    ? savedScenarios
    : savedScenarios.slice(0, 5);

  const canManageScenario = (item: SavedScenarioLibraryItem): boolean => {
    if (!currentCrew) return false;
    if (currentCrew.isSkipper) return true;
    return Boolean(item.crewId && item.crewId === currentCrew.id);
  };

  const startInlineEdit = (item: SavedScenarioLibraryItem) => {
    const isActive = item.id === activeScenarioId;
    setConfirmDeleteId(null);
    setStatusNotice(null);
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditDescription(item.description || '');
    setEditStartDate(item.startDate.slice(0, 10));
    setEditIsOfficial(item.isOfficial);
    setEditIncludeActiveRoute(isActive);
  };

  const cancelInlineEdit = () => {
    setEditingId(null);
    setStatusNotice(null);
  };

  const handleEditSubmit = async (
    e: React.FormEvent,
    item: SavedScenarioLibraryItem
  ) => {
    e.preventDefault();
    const cleanTitle = editTitle.trim();
    if (cleanTitle.length < 2) {
      setStatusNotice({
        kind: 'error',
        text: 'Route title must be 2–100 characters.',
      });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(editStartDate.trim())) {
      setStatusNotice({
        kind: 'error',
        text: 'Enter a valid YYYY-MM-DD departure date.',
      });
      return;
    }

    const isActive = item.id === activeScenarioId;
    setBusyId(item.id);
    setStatusNotice(null);
    try {
      const result = await onEditScenario(item, {
        title: cleanTitle.slice(0, 100),
        description: editDescription.trim().slice(0, 400),
        startDate: editStartDate.trim(),
        ...(currentCrew?.isSkipper ? { isOfficial: editIsOfficial } : {}),
        includeActiveRoute: isActive && editIncludeActiveRoute,
      });
      if (result.ok) {
        setEditingId(null);
        setStatusNotice({
          kind: 'success',
          text: result.message || `Updated "${cleanTitle}".`,
        });
      } else {
        setStatusNotice({
          kind: 'error',
          text: result.message || 'Could not update saved scenario.',
        });
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (item: SavedScenarioLibraryItem) => {
    setBusyId(item.id);
    setConfirmDeleteId(null);
    setStatusNotice(null);
    try {
      const result = await onDuplicateScenario(item);
      if (result.ok) {
        setStatusNotice({
          kind: 'success',
          text: result.message || `Duplicated "${item.title}".`,
        });
      } else if (result.message) {
        setStatusNotice({ kind: 'error', text: result.message });
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async (item: SavedScenarioLibraryItem) => {
    setBusyId(item.id);
    setStatusNotice(null);
    try {
      const result = await onDeleteScenario(item);
      if (result.ok) {
        setConfirmDeleteId(null);
        if (editingId === item.id) setEditingId(null);
        setStatusNotice({
          kind: 'success',
          text: result.message || `Deleted "${item.title}".`,
        });
      } else {
        setStatusNotice({
          kind: 'error',
          text: result.message || 'Could not delete saved scenario.',
        });
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleShareLink = async (item: SavedScenarioLibraryItem) => {
    const relativeUrl = `/voyages?scenario=${encodeURIComponent(item.id)}&start=${encodeURIComponent(item.startDate.slice(0, 10))}`;
    const fullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${relativeUrl}`
        : relativeUrl;
    const copied = await copyTextWithFallback(fullUrl);
    if (copied) {
      setCopiedId(item.id);
      setStatusNotice({
        kind: 'success',
        text: `Link copied for "${item.title}".`,
      });
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          setCopiedId((prev) => (prev === item.id ? null : prev));
        }, 2200);
      }
    } else {
      setStatusNotice({
        kind: 'error',
        text: 'Clipboard unavailable in this browser context.',
      });
    }
  };

  return (
    <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 min-w-0">
      <div className="pb-3 border-b border-[#D4D7C5]">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
          CREW LIBRARY
        </p>
        <h3 className="mt-1 font-display text-xl tracking-[0.04em] text-[#09384E] uppercase leading-none flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
          <span>Saved Scenarios ({savedScenarios.length})</span>
        </h3>
      </div>

      {/* Accessible status region for Share / Edit / Duplicate / Delete feedback */}
      <div aria-live="polite" className="mt-2 min-h-[16px]">
        {statusNotice && (
          <p
            role={statusNotice.kind === 'error' ? 'alert' : 'status'}
            className={`font-mono text-[11px] font-semibold leading-snug ${
              statusNotice.kind === 'error' ? 'text-[#D84F29]' : 'text-[#1B7A5E]'
            }`}
          >
            {statusNotice.text}
          </p>
        )}
      </div>

      {savedScenarios.length === 0 ? (
        <p className="mt-2 text-xs text-[#53717F] leading-relaxed">
          No custom crew scenarios saved yet. Sign in to pin custom layover dates or multi-destination variations.
        </p>
      ) : (
        <div className="mt-2 space-y-2.5">
          {visibleScenarios.map((s) => {
            const isActive = s.id === activeScenarioId;
            const isEditing = editingId === s.id;
            const isConfirmingDelete = confirmDeleteId === s.id;
            const isBusy = busyId === s.id;
            const canManage = canManageScenario(s);
            const dossierHref = buildVoyageDossierUrl({
              scenarioIdOrSlug: s.id,
              startDateIso: s.startDate,
              vesselId: s.vesselProfileId,
            });

            return (
              <div
                key={s.id}
                className={`rounded-xl border p-3 transition-colors min-w-0 ${
                  isActive
                    ? 'border-[#09384E] bg-[#E3F0F0]/65 ring-1 ring-[#09384E] shadow-sm'
                    : 'border-[#D4D7C5] bg-[#F2F4E7]/70'
                }`}
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => handleEditSubmit(e, s)}
                    className="space-y-2.5"
                    aria-label={`Edit saved scenario ${s.title}`}
                  >
                    <div>
                      <label
                        htmlFor={`edit-title-${s.id}`}
                        className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                      >
                        Title
                      </label>
                      <input
                        id={`edit-title-${s.id}`}
                        type="text"
                        required
                        maxLength={100}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2.5 py-2 text-xs font-semibold text-[#09384E] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-desc-${s.id}`}
                        className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                      >
                        Description
                      </label>
                      <input
                        id={`edit-desc-${s.id}`}
                        type="text"
                        maxLength={400}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="w-full rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2.5 py-2 text-xs text-[#09384E] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-start-${s.id}`}
                        className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                      >
                        Departure Date
                      </label>
                      <input
                        id={`edit-start-${s.id}`}
                        type="date"
                        required
                        value={editStartDate}
                        onChange={(e) => setEditStartDate(e.target.value)}
                        className="w-full rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2.5 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>

                    {isActive && (
                      <label className="flex items-start gap-2 text-[11px] text-[#09384E] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editIncludeActiveRoute}
                          onChange={(e) =>
                            setEditIncludeActiveRoute(e.target.checked)
                          }
                          className="mt-0.5 rounded border-[#D4D7C5]"
                        />
                        <span>
                          Also save current workbench route &amp; stop edits into this scenario
                        </span>
                      </label>
                    )}

                    {currentCrew?.isSkipper && (
                      <label className="flex items-center gap-2 text-[11px] font-semibold text-[#09384E] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editIsOfficial}
                          onChange={(e) => setEditIsOfficial(e.target.checked)}
                          className="rounded border-[#D4D7C5]"
                        />
                        <span>Official Skipper Scenario</span>
                      </label>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] disabled:opacity-50 px-3.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                      >
                        <span>{isBusy ? 'Saving…' : 'Save Changes'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={cancelInlineEdit}
                        disabled={isBusy}
                        className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-3 py-1 font-mono text-[10px] font-bold uppercase text-[#2D4E5E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onLoadScenario(s)}
                      aria-pressed={isActive}
                      className="w-full text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-xs text-[#09384E] leading-snug break-words min-w-0">
                          {s.title}
                        </div>
                        {isActive && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#09384E] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#FAFBF4]">
                            <Check className="h-2.5 w-2.5 text-[#C39F58]" aria-hidden="true" />
                            <span>Loaded</span>
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-[#53717F] tabular-nums">
                        @{s.authorHandle} &bull; {s.startDate.slice(0, 10)}
                        {s.isOfficial ? ' • Official' : ''}
                      </div>
                    </button>

                    {/* Action Toolbar */}
                    <div className="mt-2 pt-2 border-t border-[#D4D7C5]/80 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleShareLink(s)}
                        aria-label={`Copy share link for ${s.title}`}
                        title="Copy Share Link"
                        className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-2 py-1 font-mono text-[10px] font-bold text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                      >
                        {copiedId === s.id ? (
                          <>
                            <Check className="h-3 w-3 text-[#1B7A5E]" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Share2 className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
                            <span>Share</span>
                          </>
                        )}
                      </button>

                      <Link
                        href={dossierHref}
                        aria-label={`Open printable dossier for ${s.title}`}
                        title="Printable Dossier"
                        className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-2 py-1 font-mono text-[10px] font-bold text-[#09384E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                      >
                        <FileText className="h-3 w-3 text-[#8C6B2C]" aria-hidden="true" />
                        <span>Dossier</span>
                      </Link>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDuplicate(s)}
                        aria-label={`Duplicate scenario ${s.title}`}
                        title="Duplicate Scenario"
                        className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] disabled:opacity-50 px-2 py-1 font-mono text-[10px] font-bold text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                      >
                        <Copy className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
                        <span>Duplicate</span>
                      </button>

                      {canManage && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => startInlineEdit(s)}
                            aria-label={`Edit scenario ${s.title}`}
                            title="Edit Scenario"
                            className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] disabled:opacity-50 px-2 py-1 font-mono text-[10px] font-bold text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                          >
                            <Pencil className="h-3 w-3 text-[#8C6B2C]" aria-hidden="true" />
                            <span>Edit</span>
                          </button>

                          {!isConfirmingDelete ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setEditingId(null);
                                setConfirmDeleteId(s.id);
                              }}
                              aria-label={`Delete scenario ${s.title}`}
                              title="Delete Scenario"
                              className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#D84F29]/10 hover:border-[#D84F29]/50 disabled:opacity-50 px-2 py-1 font-mono text-[10px] font-bold text-[#D84F29] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5 w-full pt-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleConfirmDelete(s)}
                                className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] disabled:opacity-50 px-3 py-1 font-mono text-[10px] font-bold uppercase text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                              >
                                <span>{isBusy ? 'Deleting…' : 'Confirm Delete'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#2D4E5E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                              >
                                <span>Cancel</span>
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}

          {savedScenarios.length > 5 && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="w-full inline-flex min-h-[44px] sm:min-h-[36px] items-center justify-center rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
            >
              {showAll
                ? 'Show fewer'
                : `Show all (${savedScenarios.length})`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
