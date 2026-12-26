'use client';

import React, { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Anchor,
  ArrowRight,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
  X,
  AlertCircle,
  Info,
} from 'lucide-react';
import type {
  CrewAuthResponse,
  CrewMembersResponse,
  CrewProfile,
} from '@/types/crew';
import ChartSelect from '@/components/shared/ChartSelect';

export type AuthModalTab = 'login' | 'signup' | 'account' | 'skipper';

export interface CrewAuthModalProps {
  isOpen: boolean;
  initialMode: 'login' | 'signup' | 'account';
  reason?: string;
  crew: CrewProfile | null;
  onClose: () => void;
  onAuthenticated: (crew: CrewProfile) => void;
  onLogout: () => Promise<void>;
}

function getInitials(displayName: string, handle: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  const source = parts[0] || handle || 'C';
  return source.slice(0, 2).toUpperCase();
}

export default function CrewAuthModal({
  isOpen,
  initialMode,
  reason,
  crew,
  onClose,
  onAuthenticated,
  onLogout,
}: CrewAuthModalProps) {
  const [activeTab, setActiveTab] = useState<AuthModalTab>(
    crew ? (initialMode === 'login' && reason ? 'login' : 'account') : initialMode === 'account' ? 'login' : initialMode
  );

  // Sign In state
  const [loginHandle, setLoginHandle] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Join Crew state
  const [signupDisplayName, setSignupDisplayName] = useState('');
  const [signupHandle, setSignupHandle] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [inviteCode, setInviteCode] = useState('');

  // Shared auth submit status
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  // Skipper Tools state
  const [members, setMembers] = useState<CrewProfile[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [resetTargetHandle, setResetTargetHandle] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Reset form errors and pick appropriate tab whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);
    setFieldErrors({});
    setResetFeedback(null);

    if (crew) {
      if (initialMode === 'login' && reason) {
        setActiveTab('login');
      } else {
        setActiveTab('account');
      }
    } else {
      setActiveTab(initialMode === 'signup' ? 'signup' : 'login');
    }
  }, [isOpen, initialMode, reason, crew]);

  // Escape key & scroll lock while open
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const loadCrewMembers = useCallback(async () => {
    if (!crew?.isSkipper) return;
    setLoadingMembers(true);
    setMembersError(null);
    try {
      const res = await fetch('/api/crew/members', { cache: 'no-store' });
      const data = (await res.json()) as CrewMembersResponse;
      if (!res.ok || !data.success || !Array.isArray(data.members)) {
        setMembersError(data.message || 'Unable to load crew directory.');
        return;
      }
      setMembers(data.members);
      setResetTargetHandle((prev) => {
        if (prev && data.members!.some((m) => m.handle === prev)) return prev;
        const firstNonSelf = data.members!.find((m) => m.handle !== crew.handle);
        return firstNonSelf?.handle || data.members![0]?.handle || '';
      });
    } catch {
      setMembersError('Network error while loading crew directory.');
    } finally {
      setLoadingMembers(false);
    }
  }, [crew]);

  useEffect(() => {
    if (isOpen && activeTab === 'skipper' && crew?.isSkipper) {
      loadCrewMembers();
    }
  }, [isOpen, activeTab, crew, loadCrewMembers]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      const res = await fetch('/api/crew/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handle: loginHandle,
          password: loginPassword,
        }),
      });
      const data = (await res.json()) as CrewAuthResponse;
      if (!res.ok || !data.success || !data.crew) {
        setErrorMessage(data.message || 'Unable to sign in. Check your handle and password.');
        if (data.errors) setFieldErrors(data.errors);
        return;
      }
      setLoginPassword('');
      onAuthenticated(data.crew);
    } catch {
      setErrorMessage('Network error while signing in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      const res = await fetch('/api/crew/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: signupDisplayName,
          handle: signupHandle,
          password: signupPassword,
          inviteCode,
        }),
      });
      const data = (await res.json()) as CrewAuthResponse;
      if (!res.ok || !data.success || !data.crew) {
        const firstFieldErr = data.errors
          ? Object.values(data.errors).flat()[0]
          : undefined;
        setErrorMessage(
          firstFieldErr || data.message || 'Could not create your crew handle. Please check all fields.'
        );
        if (data.errors) setFieldErrors(data.errors);
        return;
      }
      setSignupPassword('');
      onAuthenticated(data.crew);
    } catch {
      setErrorMessage('Network error while creating crew account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setResettingPassword(true);
    setResetFeedback(null);

    try {
      const res = await fetch('/api/crew/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handle: resetTargetHandle,
          newPassword: resetNewPassword,
        }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || !data.success) {
        setResetFeedback({
          type: 'error',
          text: data.message || 'Could not update crew password.',
        });
        return;
      }
      setResetNewPassword('');
      setResetFeedback({
        type: 'success',
        text:
          data.message ||
          `Password updated in place for @${resetTargetHandle}. All saved routes, pins, votes, and leg registrations remain intact.`,
      });
    } catch {
      setResetFeedback({
        type: 'error',
        text: 'Network error while resetting password. Please try again.',
      });
    } finally {
      setResettingPassword(false);
    }
  };

  const handleSignOutClick = async () => {
    setSubmitting(true);
    try {
      await onLogout();
      setActiveTab('login');
    } finally {
      setSubmitting(false);
    }
  };

  const normalizedPreviewHandle = signupHandle
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#062535]/55 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="crew-auth-modal-title"
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#C8B484] bg-[#FAFBF4] text-[#09384E] shadow-[0_24px_60px_rgba(9,56,78,0.28)]"
      >
        {/* Modal Header */}
        <div className="bg-[#09384E] px-6 py-5 text-[#FAFBF4] border-b border-[#1B576E]">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
                <Compass className="h-3.5 w-3.5" />
                <span>S/V SUR LA MER &bull; CREW QUARTERS</span>
              </div>
              <h2
                id="crew-auth-modal-title"
                className="font-display text-2xl sm:text-3xl tracking-[0.04em] leading-none text-[#FAFBF4]"
              >
                {crew ? `WELCOME ABOARD, ${crew.displayName.toUpperCase()}` : 'FRIENDS & FAMILY CREW ACCESS'}
              </h2>
              <p className="text-xs text-[#CBE3E6] leading-relaxed">
                {crew
                  ? 'Save anchorage drafts, vote on favorite coves, drop custom chart pins, and claim legs.'
                  : 'Light crew handle & password — no email confirmations or formal forms required.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close crew dialog"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#1B576E] bg-[#062535] text-[#CBE3E6] hover:bg-[#1B576E] hover:text-[#FAFBF4] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Contextual Reason Callout */}
        {reason && (
          <div className="mx-6 mt-5 flex items-start gap-2.5 rounded-xl border border-[#A5CED4] bg-[#E3F0F0] px-4 py-3 text-xs text-[#09384E]">
            <Info className="h-4 w-4 shrink-0 text-[#1B576E] mt-0.5" />
            <span className="leading-relaxed font-medium">{reason}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="px-6 pt-5">
          <div
            role="tablist"
            aria-label="Crew account views"
            className="flex flex-wrap gap-1.5 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-1"
          >
            {!crew ? (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'login'}
                  onClick={() => {
                    setActiveTab('login');
                    setErrorMessage(null);
                    setFieldErrors({});
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                    activeTab === 'login'
                      ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                      : 'text-[#2D4E5E] hover:text-[#09384E]'
                  }`}
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'signup'}
                  onClick={() => {
                    setActiveTab('signup');
                    setErrorMessage(null);
                    setFieldErrors({});
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                    activeTab === 'signup'
                      ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                      : 'text-[#2D4E5E] hover:text-[#09384E]'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Join Crew</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'account'}
                  onClick={() => {
                    setActiveTab('account');
                    setErrorMessage(null);
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                    activeTab === 'account'
                      ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                      : 'text-[#2D4E5E] hover:text-[#09384E]'
                  }`}
                >
                  <Anchor className="h-3.5 w-3.5" />
                  <span>My Crew Card</span>
                </button>
                {crew.isSkipper && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'skipper'}
                    onClick={() => {
                      setActiveTab('skipper');
                      setResetFeedback(null);
                    }}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                      activeTab === 'skipper'
                        ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                        : 'text-[#2D4E5E] hover:text-[#09384E]'
                    }`}
                  >
                    <KeyRound className="h-3.5 w-3.5 text-[#C39F58]" />
                    <span>Skipper Tools</span>
                  </button>
                )}
                {!crew.isSkipper && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'login'}
                    onClick={() => {
                      setActiveTab('login');
                      setErrorMessage(null);
                    }}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                      activeTab === 'login'
                        ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                        : 'text-[#2D4E5E] hover:text-[#09384E]'
                    }`}
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Switch Handle</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Body Content */}
        <div className="p-6">
          {/* Error Banner */}
          {errorMessage && (activeTab === 'login' || activeTab === 'signup') && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border border-[#D84F29]/40 bg-[#D84F29]/10 px-3.5 py-2.5 text-xs font-medium text-[#9B2F12]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* TAB 1: SIGN IN */}
          {activeTab === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="crew-login-handle"
                  className="block font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1.5"
                >
                  Crew Handle
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-[#8C6B2C]">
                    @
                  </span>
                  <input
                    id="crew-login-handle"
                    type="text"
                    required
                    autoComplete="username"
                    value={loginHandle}
                    onChange={(e) => setLoginHandle(e.target.value)}
                    placeholder="sarah"
                    className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] pl-8 pr-4 py-2.5 text-sm font-medium text-[#09384E] placeholder:text-[#78929E] focus:border-[#09384E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="crew-login-password"
                  className="block font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="crew-login-password"
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Your crew password"
                    className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] pl-4 pr-11 py-2.5 text-sm font-medium text-[#09384E] placeholder:text-[#78929E] focus:border-[#09384E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#53717F] hover:text-[#09384E]"
                  >
                    {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#D84F29] px-5 py-3 text-sm font-bold text-[#FAFBF4] shadow-sm hover:bg-[#BD3F1D] transition-colors disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" />
                <span>{submitting ? 'Signing In...' : 'Sign In to Crew Quarters'}</span>
              </button>

              <p className="text-[11px] text-[#53717F] leading-relaxed text-center pt-1">
                Forgot your password? Text Kevin or Jeff &mdash; a skipper can set a fresh temporary password without losing any of your saved routes, votes, or legs.
              </p>

              {!crew && (
                <div className="border-t border-[#E5E7D8] pt-3 text-center text-xs text-[#2D4E5E]">
                  First time aboard?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('signup');
                      setErrorMessage(null);
                    }}
                    className="font-bold text-[#09384E] underline decoration-[#C39F58] underline-offset-2 hover:text-[#D84F29]"
                  >
                    Create a handle with the boat code
                  </button>
                </div>
              )}
            </form>
          )}

          {/* TAB 2: JOIN CREW */}
          {activeTab === 'signup' && (
            <form onSubmit={handleSignupSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="crew-signup-name"
                    className="block font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1.5"
                  >
                    Display Name
                  </label>
                  <input
                    id="crew-signup-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    value={signupDisplayName}
                    onChange={(e) => setSignupDisplayName(e.target.value)}
                    placeholder="Sarah Mitchell"
                    className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm font-medium text-[#09384E] placeholder:text-[#78929E] focus:border-[#09384E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                  />
                  {fieldErrors.displayName?.[0] && (
                    <p className="mt-1 text-[11px] text-[#9B2F12]">{fieldErrors.displayName[0]}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="crew-signup-handle"
                    className="block font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1.5"
                  >
                    Handle
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-[#8C6B2C]">
                      @
                    </span>
                    <input
                      id="crew-signup-handle"
                      type="text"
                      required
                      minLength={2}
                      maxLength={24}
                      autoComplete="username"
                      value={signupHandle}
                      onChange={(e) => setSignupHandle(e.target.value)}
                      placeholder="sarah"
                      className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] pl-7 pr-3 py-2.5 text-sm font-medium text-[#09384E] placeholder:text-[#78929E] focus:border-[#09384E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                    />
                  </div>
                  {normalizedPreviewHandle && (
                    <p className="mt-1 font-mono text-[10px] text-[#53717F]">
                      Saved as <span className="font-bold text-[#09384E]">@{normalizedPreviewHandle}</span>
                    </p>
                  )}
                  {fieldErrors.handle?.[0] && (
                    <p className="mt-1 text-[11px] text-[#9B2F12]">{fieldErrors.handle[0]}</p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="crew-signup-password"
                  className="block font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1.5"
                >
                  Password <span className="font-normal text-[#78929E]">(min 6 characters)</span>
                </label>
                <div className="relative">
                  <input
                    id="crew-signup-password"
                    type={showSignupPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    maxLength={128}
                    autoComplete="new-password"
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="Choose a simple crew password"
                    className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] pl-3.5 pr-11 py-2.5 text-sm font-medium text-[#09384E] placeholder:text-[#78929E] focus:border-[#09384E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignupPassword((prev) => !prev)}
                    aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#53717F] hover:text-[#09384E]"
                  >
                    {showSignupPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.password?.[0] && (
                  <p className="mt-1 text-[11px] text-[#9B2F12]">{fieldErrors.password[0]}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="crew-signup-invite"
                  className="block font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#8C6B2C] mb-1.5"
                >
                  Boat Invite Code
                </label>
                <input
                  id="crew-signup-invite"
                  type="text"
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Ask Kevin or Jeff for the boat invite code"
                  className="w-full rounded-xl border border-[#C8B484] bg-[#F2F4E7] px-3.5 py-2.5 font-mono text-sm font-semibold text-[#09384E] placeholder:font-sans placeholder:font-normal placeholder:text-[#78929E] focus:border-[#09384E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                />
                <p className="mt-1 text-[11px] text-[#53717F]">
                  Friends-and-family boat code shared by the skippers. Keeps random internet bots out of our voyage charts.
                </p>
                {fieldErrors.inviteCode?.[0] && (
                  <p className="mt-1 text-[11px] text-[#9B2F12]">{fieldErrors.inviteCode[0]}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#D84F29] px-5 py-3 text-sm font-bold text-[#FAFBF4] shadow-sm hover:bg-[#BD3F1D] transition-colors disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                <span>{submitting ? 'Creating Handle...' : 'Join the Crew'}</span>
              </button>

              <div className="border-t border-[#E5E7D8] pt-3 text-center text-xs text-[#2D4E5E]">
                Already have a handle?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('login');
                    setErrorMessage(null);
                  }}
                  className="font-bold text-[#09384E] underline decoration-[#C39F58] underline-offset-2 hover:text-[#D84F29]"
                >
                  Sign in here
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: MY CREW CARD */}
          {activeTab === 'account' && crew && (
            <div className="space-y-5">
              <div className="flex items-center gap-4 rounded-2xl border border-[#D4D7C5] bg-[#F2F4E7] p-4">
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#FAFBF4] font-display text-2xl tracking-wider text-[#FAFBF4] shadow-sm"
                  style={{ backgroundColor: crew.avatarColor || '#1B576E' }}
                  aria-hidden="true"
                >
                  {getInitials(crew.displayName, crew.handle)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-lg font-bold text-[#09384E] truncate">
                      {crew.displayName}
                    </span>
                    {crew.isSkipper && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#C39F58] bg-[#09384E] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#C39F58]">
                        <ShieldCheck className="h-3 w-3" />
                        Skipper
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-xs font-semibold text-[#1B576E]">
                    @{crew.handle}
                  </div>
                  {crew.privateNote && (
                    <div className="mt-1.5 text-[11px] text-[#53717F] truncate">
                      Private skipper note on file &bull; editable on /join
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Link
                  href="/passages"
                  onClick={onClose}
                  className="group flex items-center justify-between rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3.5 hover:border-[#09384E] hover:bg-[#E3F0F0] transition-colors"
                >
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                      Chartroom
                    </div>
                    <div className="text-sm font-bold text-[#09384E] mt-0.5">
                      Plan Anchorages
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#1B576E] transition-transform group-hover:translate-x-0.5" />
                </Link>

                <Link
                  href="/join"
                  onClick={onClose}
                  className="group flex items-center justify-between rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3.5 hover:border-[#09384E] hover:bg-[#E3F0F0] transition-colors"
                >
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1B7A5E]">
                      Voyage Legs
                    </div>
                    <div className="text-sm font-bold text-[#09384E] mt-0.5">
                      My Leg Signups
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#1B576E] transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#E5E7D8] pt-4">
                <span className="text-xs text-[#53717F]">
                  Signed in on this browser for 30 days.
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSignOutClick}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-4 py-2 text-xs font-bold text-[#09384E] hover:border-[#D84F29] hover:text-[#D84F29] transition-colors disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{submitting ? 'Signing Out...' : 'Sign Out'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: SKIPPER TOOLS (ONLY WHEN crew.isSkipper === true) */}
          {activeTab === 'skipper' && crew?.isSkipper && (
            <div className="space-y-5">
              <div className="rounded-xl border border-[#C8B484] bg-[#F2F4E7] p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                    <ShieldCheck className="h-4 w-4" />
                    <span>In-Place Crew Password Reset</span>
                  </div>
                  <button
                    type="button"
                    onClick={loadCrewMembers}
                    disabled={loadingMembers}
                    className="inline-flex items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-2.5 py-1 font-mono text-[10px] font-bold text-[#09384E] hover:bg-[#E3F0F0] transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingMembers ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>
                <p className="text-xs text-[#2D4E5E] leading-relaxed">
                  Set a temporary replacement password for any friend who forgot theirs.{' '}
                  <strong className="text-[#09384E]">
                    All saved routes, custom pins, anchorage votes, notes, and leg registrations stay 100% intact.
                  </strong>
                </p>
              </div>

              {membersError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#D84F29]/40 bg-[#D84F29]/10 px-3.5 py-2.5 text-xs text-[#9B2F12]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{membersError}</span>
                </div>
              )}

              {resetFeedback && (
                <div
                  role="status"
                  className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    resetFeedback.type === 'success'
                      ? 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#11523E]'
                      : 'border-[#D84F29]/40 bg-[#D84F29]/10 text-[#9B2F12]'
                  }`}
                >
                  {resetFeedback.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  )}
                  <span>{resetFeedback.text}</span>
                </div>
              )}

              <form onSubmit={handlePasswordResetSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="skipper-reset-member"
                    className="block font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1.5"
                  >
                    Crew Member Handle ({members.length} registered)
                  </label>
                  {members.length > 0 ? (
                    <ChartSelect
                      id="skipper-reset-member"
                      value={resetTargetHandle}
                      onChange={(e) => setResetTargetHandle(e.target.value)}
                      required
                    >
                      {members.map((member) => (
                        <option key={member.id} value={member.handle}>
                          {member.displayName} (@{member.handle})
                          {member.isSkipper ? ' — Skipper' : ''}
                        </option>
                      ))}
                    </ChartSelect>
                  ) : (
                    <input
                      id="skipper-reset-member"
                      type="text"
                      required
                      value={resetTargetHandle}
                      onChange={(e) => setResetTargetHandle(e.target.value)}
                      placeholder={loadingMembers ? 'Loading crew handles...' : 'Enter crew handle (e.g. sarah)'}
                      className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm font-medium text-[#09384E] placeholder:text-[#78929E] focus:border-[#09384E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                    />
                  )}
                </div>

                <div>
                  <label
                    htmlFor="skipper-reset-password"
                    className="block font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1.5"
                  >
                    Temporary Replacement Password{' '}
                    <span className="font-normal text-[#78929E]">(min 6 characters)</span>
                  </label>
                  <div className="relative">
                    <input
                      id="skipper-reset-password"
                      type={showResetPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      maxLength={128}
                      value={resetNewPassword}
                      onChange={(e) => setResetNewPassword(e.target.value)}
                      placeholder="e.g. tradewinds27"
                      className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] pl-3.5 pr-11 py-2.5 text-sm font-medium text-[#09384E] placeholder:text-[#78929E] focus:border-[#09384E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((prev) => !prev)}
                      aria-label={showResetPassword ? 'Hide replacement password' : 'Show replacement password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#53717F] hover:text-[#09384E]"
                    >
                      {showResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={resettingPassword || !resetTargetHandle}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#D84F29] px-5 py-3 text-sm font-bold text-[#FAFBF4] shadow-sm hover:bg-[#BD3F1D] transition-colors disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>
                    {resettingPassword
                      ? 'Updating Password...'
                      : `Set New Password for @${resetTargetHandle || 'handle'}`}
                  </span>
                </button>
              </form>

              {/* Skipper Crew Directory Quick Peek */}
              {members.length > 0 && (
                <div className="border-t border-[#E5E7D8] pt-4 space-y-2">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                    <Users className="h-3.5 w-3.5 text-[#1B576E]" />
                    <span>Crew Directory &amp; Private Skipper Notes</span>
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                    {members.map((member) => (
                      <div
                        key={member.id}
                        className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#09384E]">
                            {member.displayName}{' '}
                            <span className="font-mono font-normal text-[#1B576E]">
                              @{member.handle}
                            </span>
                          </span>
                          {member.isSkipper && (
                            <span className="font-mono text-[10px] font-bold uppercase text-[#8C6B2C]">
                              Skipper
                            </span>
                          )}
                        </div>
                        {member.privateNote && (
                          <p className="mt-1 text-[11px] text-[#2D4E5E]">
                            Note: {member.privateNote}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
