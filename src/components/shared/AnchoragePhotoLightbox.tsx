'use client';

import React, { useEffect, useRef } from 'react';
import Image from 'next/image';
import { Camera, MapPin, X } from 'lucide-react';

export interface AnchoragePhotoLightboxProps {
  isOpen: boolean;
  onClose: () => void;
  src: string;
  alt: string;
  title: string;
  subtitle?: string;
  formattedCoords?: string;
  credit?: string;
}

/**
 * Strip any redundant leading "Photo:" prefix so attributions never print "Photo: Photo: ...".
 */
export function normalizePhotoCredit(credit?: string): string | null {
  if (!credit) return null;
  const cleaned = credit.trim().replace(/^(?:photo:\s*)+/i, '').trim();
  return cleaned.length > 0 ? cleaned : null;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export default function AnchoragePhotoLightbox({
  isOpen,
  onClose,
  src,
  alt,
  title,
  subtitle,
  formattedCoords,
  credit,
}: AnchoragePhotoLightboxProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    if (typeof document !== 'undefined') {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab') {
        const container = dialogRef.current;
        if (!container) return;
        const focusable = Array.from(
          container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);

        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (event.shiftKey) {
          if (!active || active === first || !container.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else {
          if (!active || active === last || !container.contains(active)) {
            event.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      const toRestore = previousFocusRef.current;
      if (toRestore && typeof toRestore.focus === 'function') {
        requestAnimationFrame(() => {
          toRestore.focus();
        });
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const cleanCredit = normalizePhotoCredit(credit);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-pelagic-950/90 backdrop-blur-sm p-4 sm:p-6 overscroll-contain"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full max-w-5xl rounded-2xl border border-[#1B576E] bg-[#09384E] text-[#FAFBF4] shadow-2xl overflow-hidden overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-[#1B576E] px-4 sm:px-5 py-3">
          <div className="min-w-0 space-y-0.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
              Anchorage Photograph
            </p>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#FAFBF4] truncate">
              {title}
            </h3>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close photo lightbox"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#1B576E] bg-[#05202E] text-[#CBE3E6] hover:border-[#C39F58] hover:text-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09384E] transition-colors shrink-0 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Full Uncropped Image Stage */}
        <div className="relative h-[60vh] sm:h-[68vh] w-full bg-[#05202E] overflow-hidden">
          <Image
            src={src}
            alt={alt}
            fill
            sizes="(max-width: 1024px) 95vw, 1024px"
            unoptimized
            priority
            className="object-contain"
          />
          {/* Light 32% bottom caption scrim (never heavy opaque dark mask) */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[32%] bg-gradient-to-t from-pelagic-950/35 via-pelagic-950/15 to-transparent"
            aria-hidden="true"
          />
        </div>

        {/* Caption & Attribution Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#1B576E] bg-[#09384E] px-4 sm:px-5 py-3.5">
          <div className="min-w-0 space-y-1">
            {subtitle && (
              <p className="text-xs sm:text-sm text-[#CBE3E6] leading-relaxed">
                {subtitle}
              </p>
            )}
            {cleanCredit && (
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#A5CED4]">
                <Camera className="h-3.5 w-3.5 text-[#C39F58] shrink-0" aria-hidden="true" />
                <span className="truncate">Photo: {cleanCredit}</span>
              </p>
            )}
          </div>

          {formattedCoords && (
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#C39F58] tabular-nums shrink-0">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{formattedCoords}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
