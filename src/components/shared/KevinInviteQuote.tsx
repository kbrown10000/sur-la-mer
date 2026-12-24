'use client';

import { useState, useEffect, useRef } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  KEVIN_INVITE_ATTRIBUTION,
  KEVIN_INVITE_QUOTE_PARTS,
  buildInviteShareText,
} from '@/lib/invite-quote';

interface KevinInviteQuoteProps {
  variant?: 'manifesto' | 'join';
  sharePath?: string;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy fallback
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function KevinInviteQuote({
  variant = 'manifesto',
  sharePath,
}: KevinInviteQuoteProps) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const handleCopyInvite = async () => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : undefined;
    const text = buildInviteShareText({ origin, path: sharePath });
    const ok = await copyTextToClipboard(text);
    if (!ok) return;

    setCopied(true);
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2600);
  };

  const isJoin = variant === 'join';

  return (
    <figure
      className={
        isJoin
          ? 'border-l-2 border-[#C39F58] pl-4 sm:pl-5 py-0.5 space-y-2.5 max-w-4xl'
          : 'max-w-[65ch] border-l-2 border-[#C39F58] pl-5 py-1 space-y-3'
      }
    >
      <blockquote
        className={
          isJoin
            ? 'font-serif italic text-[16px] sm:text-[17px] leading-[1.6] text-[#09384E]'
            : 'font-serif italic text-[17px] sm:text-[18px] leading-[1.62] text-[#09384E]'
        }
      >
        &ldquo;{KEVIN_INVITE_QUOTE_PARTS.beforeWhy}
        <em className="not-italic font-semibold">{KEVIN_INVITE_QUOTE_PARTS.why}</em>
        {KEVIN_INVITE_QUOTE_PARTS.afterWhy}&rdquo;
      </blockquote>

      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
          &mdash; {KEVIN_INVITE_ATTRIBUTION}
        </span>

        <button
          type="button"
          onClick={handleCopyInvite}
          aria-live="polite"
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition-colors ${
            copied
              ? 'border-[#1B7A5E] bg-[#1B7A5E] text-[#FAFBF4]'
              : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:border-[#1B576E] hover:bg-[#E3F0F0]'
          }`}
        >
          {copied ? (
            <>
              <Check className="h-3 w-3" />
              <span>Invite Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3 text-[#8C6B2C]" />
              <span>Copy Invite Text</span>
            </>
          )}
        </button>
      </figcaption>
    </figure>
  );
}
