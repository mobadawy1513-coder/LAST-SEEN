import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';

export interface PresenceStateValue {
  onlineNow: number;
  webOnline: number;
  androidOnline: number;
  usersOnline: number;
  guestsOnline: number;
  isConnected: boolean;
}

const PresenceContext = createContext<PresenceStateValue>({
  onlineNow: 0,
  webOnline: 0,
  androidOnline: 0,
  usersOnline: 0,
  guestsOnline: 0,
  isConnected: false,
});

function getOrCreateSessionKey(): string {
  const storageKey = 'lastseen_presence_sid';
  try {
    const existing = sessionStorage.getItem(storageKey);
    if (existing) return existing;
    const fresh =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(storageKey, fresh);
    return fresh;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

interface PresenceMeta {
  platform?: 'web' | 'android';
  kind?: 'user' | 'guest';
  joinedAt?: string;
}

export function PresenceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [state, setState] = useState<PresenceStateValue>({
    onlineNow: 0,
    webOnline: 0,
    androidOnline: 0,
    usersOnline: 0,
    guestsOnline: 0,
    isConnected: false,
  });

  const lastReportedPeakRef = useRef<number>(0);
  const lastReportTsRef = useRef<number>(0);

  // Record a visit once per session
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const visitKey = 'lastseen_visit_recorded';
    try {
      if (sessionStorage.getItem(visitKey)) return;
      sessionStorage.setItem(visitKey, '1');
    } catch {
      // continue
    }
    void supabase.rpc('record_site_visit').then(() => {}, () => {});
  }, []);

  // Join Supabase Realtime Presence channel
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const sessionKey = getOrCreateSessionKey();
    const platform: 'web' | 'android' = Capacitor.isNativePlatform() ? 'android' : 'web';
    const kind: 'user' | 'guest' = user ? 'user' : 'guest';

    const channel = supabase.channel('last-seen-online', {
      config: {
        presence: { key: sessionKey },
      },
    });

    const syncCounts = () => {
      const presenceState = channel.presenceState<PresenceMeta>();
      const keys = Object.keys(presenceState);
      let webOnline = 0;
      let androidOnline = 0;
      let usersOnline = 0;
      let guestsOnline = 0;

      for (const k of keys) {
        const entries = presenceState[k];
        const latest = entries?.[entries.length - 1];
        if (latest?.platform === 'android') androidOnline += 1;
        else webOnline += 1;

        if (latest?.kind === 'user') usersOnline += 1;
        else guestsOnline += 1;
      }

      const onlineNow = keys.length;
      setState({
        onlineNow,
        webOnline,
        androidOnline,
        usersOnline,
        guestsOnline,
        isConnected: true,
      });

      // Persist peak online count atomically (debounced unless it's a new session high)
      const now = Date.now();
      if (
        onlineNow > 0 &&
        (onlineNow > lastReportedPeakRef.current || now - lastReportTsRef.current > 30000)
      ) {
        lastReportedPeakRef.current = Math.max(lastReportedPeakRef.current, onlineNow);
        lastReportTsRef.current = now;
        void supabase.rpc('record_presence_peak', { p_online_count: onlineNow }).then(() => {}, () => {});
      }
    };

    channel
      .on('presence', { event: 'sync' }, syncCounts)
      .on('presence', { event: 'join' }, syncCounts)
      .on('presence', { event: 'leave' }, syncCounts)
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            platform,
            kind,
            joinedAt: new Date().toISOString(),
          });
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user]);

  return <PresenceContext.Provider value={state}>{children}</PresenceContext.Provider>;
}

export function usePresence(): PresenceStateValue {
  return useContext(PresenceContext);
}
