'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { CrewAuthResponse, CrewProfile } from '@/types/crew';
import CrewAuthModal from '@/components/crew/CrewAuthModal';

export interface OpenAuthModalOptions {
  mode?: 'login' | 'signup' | 'account';
  reason?: string;
  onAuthenticated?: (crew: CrewProfile) => void;
}

export interface CrewContextValue {
  crew: CrewProfile | null;
  isLoading: boolean;
  refreshCrew: () => Promise<void>;
  openAuthModal: (opts?: OpenAuthModalOptions) => void;
  logout: () => Promise<void>;
}

const DEFAULT_CREW_CONTEXT: CrewContextValue = {
  crew: null,
  isLoading: false,
  refreshCrew: async () => {},
  openAuthModal: () => {},
  logout: async () => {},
};

const CrewContext = createContext<CrewContextValue>(DEFAULT_CREW_CONTEXT);

export function CrewProvider({ children }: { children: React.ReactNode }) {
  const [crew, setCrew] = useState<CrewProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'login' | 'signup' | 'account'>('login');
  const [modalReason, setModalReason] = useState<string | undefined>(undefined);
  const pendingAuthCallbackRef = useRef<((crew: CrewProfile) => void) | undefined>(
    undefined
  );

  const refreshCrew = useCallback(async () => {
    try {
      const res = await fetch('/api/crew/me', { cache: 'no-store' });
      if (!res.ok) {
        setCrew(null);
        return;
      }
      const data = (await res.json()) as CrewAuthResponse;
      if (data.success) {
        setCrew(data.crew ?? null);
      }
    } catch {
      // Keep current state cleanly if offline/interrupted
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCrew();
  }, [refreshCrew]);

  const openAuthModal = useCallback(
    (opts?: OpenAuthModalOptions) => {
      const requestedMode = opts?.mode ?? (crew ? 'account' : 'login');
      setModalMode(requestedMode);
      setModalReason(opts?.reason);
      pendingAuthCallbackRef.current = opts?.onAuthenticated;
      setModalOpen(true);
    },
    [crew]
  );

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setModalReason(undefined);
    pendingAuthCallbackRef.current = undefined;
  }, []);

  const handleAuthenticated = useCallback((authenticatedCrew: CrewProfile) => {
    setCrew(authenticatedCrew);
    setIsLoading(false);
    const cb = pendingAuthCallbackRef.current;
    pendingAuthCallbackRef.current = undefined;
    setModalOpen(false);
    setModalReason(undefined);
    if (cb) {
      cb(authenticatedCrew);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/crew/logout', {
        method: 'POST',
        cache: 'no-store',
      });
    } finally {
      setCrew(null);
      pendingAuthCallbackRef.current = undefined;
    }
  }, []);

  const contextValue = useMemo<CrewContextValue>(
    () => ({
      crew,
      isLoading,
      refreshCrew,
      openAuthModal,
      logout,
    }),
    [crew, isLoading, refreshCrew, openAuthModal, logout]
  );

  return (
    <CrewContext.Provider value={contextValue}>
      {children}
      <CrewAuthModal
        isOpen={modalOpen}
        initialMode={modalMode}
        reason={modalReason}
        crew={crew}
        onClose={closeModal}
        onAuthenticated={handleAuthenticated}
        onLogout={logout}
      />
    </CrewContext.Provider>
  );
}

export function useCrew(): CrewContextValue {
  return useContext(CrewContext);
}
