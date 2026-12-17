import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { BentoStateSnapshot } from '../types/bento';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  CloudRow,
  SyncStatus,
  fetchCloudSnapshot,
  getDeviceId,
  getLastSyncedAt,
  hasPendingSync,
  pushCloudSnapshot,
  setLastSyncedAt,
  setPendingSync,
} from '../store/sync';

interface UseCloudSyncOptions {
  hydrated: boolean;
  state: BentoStateSnapshot;
  stateRef: React.MutableRefObject<BentoStateSnapshot>;
  applyRemoteSnapshot: (snapshot: BentoStateSnapshot) => void;
  onNotify?: (msg: string) => void;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (
    err &&
    typeof err === 'object' &&
    'message' in err &&
    typeof (err as { message: unknown }).message === 'string'
  ) {
    const e = err as { message: string; code?: string };
    return e.code ? `${e.message} (${e.code})` : e.message;
  }
  return 'Sync failed';
}

export function useCloudSync({
  hydrated,
  state,
  stateRef,
  applyRemoteSnapshot,
  onNotify,
}: UseCloudSyncOptions) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isSupabaseConfigured ? 'local-only' : 'local-only'
  );
  const [lastSyncedAt, setLastSyncedAtState] = useState<string | null>(getLastSyncedAt);
  const [syncError, setSyncError] = useState<string | null>(null);

  const skipNextPushRef = useRef(false);
  const pushTimerRef = useRef<number | null>(null);
  const initialSyncDoneForUserRef = useRef<string | null>(null);
  const initialSyncCompletedRef = useRef<string | null>(null);
  const lastSyncedLocalTimeRef = useRef<number>(0);
  const isSyncingRef = useRef(false);

  const updateLastSynced = useCallback((iso: string | null) => {
    setLastSyncedAt(iso);
    setLastSyncedAtState(iso);
  }, []);

  const pushNow = useCallback(
    async (userId: string, snapshot: BentoStateSnapshot) => {
      if (!supabase) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setPendingSync(true);
        setSyncStatus('offline');
        return;
      }
      isSyncingRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const updatedAt = await pushCloudSnapshot(userId, snapshot);
        lastSyncedLocalTimeRef.current = Math.max(
          lastSyncedLocalTimeRef.current,
          snapshot.localUpdatedAt ?? 0
        );
        updateLastSynced(updatedAt);
        setSyncStatus('synced');
      } catch (err) {
        setPendingSync(true);
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setSyncStatus('offline');
        } else {
          setSyncStatus('error');
          setSyncError(getErrorMessage(err));
        }
      } finally {
        isSyncingRef.current = false;
      }
    },
    [updateLastSynced]
  );

  const pullOrMerge = useCallback(
    async (userId: string, isInitial: boolean) => {
      if (!supabase) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline');
        return;
      }
      if (isSyncingRef.current) return;
      isSyncingRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);

      try {
        const cloudRow = await fetchCloudSnapshot(userId);
        const local = stateRef.current;

        if (!cloudRow) {
          // First time this user syncs: upload local IndexedDB state
          const updatedAt = await pushCloudSnapshot(userId, local);
          updateLastSynced(updatedAt);
          setSyncStatus('synced');
          if (isInitial) {
            onNotify?.('Cloud sync enabled — your Bento is backed up.');
          }
          return;
        }

        const deviceId = getDeviceId();
        const lastSynced = getLastSyncedAt();
        const localTime = local.localUpdatedAt ?? 0;
        const cloudTime =
          cloudRow.snapshot.localUpdatedAt ?? new Date(cloudRow.updated_at).getTime();

        if (localTime > cloudTime && hasPendingSync()) {
          // This device has the most recent edits -> push to cloud
          const updatedAt = await pushCloudSnapshot(userId, local);
          lastSyncedLocalTimeRef.current = Math.max(lastSyncedLocalTimeRef.current, localTime);
          updateLastSynced(updatedAt);
          setSyncStatus('synced');
          if (isInitial) {
            onNotify?.('Synced your latest edits to cloud.');
          }
        } else if (
          cloudTime > localTime ||
          (!hasPendingSync() &&
            (!lastSynced || cloudRow.updated_at > lastSynced) &&
            cloudRow.last_device_id !== deviceId)
        ) {
          // Cloud has the most recent edits -> replace local cleanly (Last-Write-Wins)
          skipNextPushRef.current = true;
          lastSyncedLocalTimeRef.current = cloudTime;
          applyRemoteSnapshot(cloudRow.snapshot);
          updateLastSynced(cloudRow.updated_at);
          setPendingSync(false);
          setSyncStatus('synced');
          if (isInitial) {
            onNotify?.('Synced with your latest cloud Bento.');
          }
        } else if (hasPendingSync()) {
          const updatedAt = await pushCloudSnapshot(userId, local);
          lastSyncedLocalTimeRef.current = Math.max(lastSyncedLocalTimeRef.current, localTime);
          updateLastSynced(updatedAt);
          setSyncStatus('synced');
        } else {
          lastSyncedLocalTimeRef.current = Math.max(lastSyncedLocalTimeRef.current, localTime);
          setSyncStatus('synced');
        }
      } catch (err) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setSyncStatus('offline');
        } else {
          setSyncStatus('error');
          setSyncError(getErrorMessage(err));
        }
      } finally {
        isSyncingRef.current = false;
        if (isInitial) {
          initialSyncCompletedRef.current = userId;
        }
      }
    },
    [applyRemoteSnapshot, onNotify, stateRef, updateLastSynced]
  );

  // Initialize Supabase Auth listener
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setUser(data.session?.user ?? null);
        setAuthLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setAuthLoading(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (!nextUser) {
        initialSyncDoneForUserRef.current = null;
        initialSyncCompletedRef.current = null;
        lastSyncedLocalTimeRef.current = 0;
        setSyncStatus('local-only');
        setSyncError(null);
        setPendingSync(false);
        updateLastSynced(null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [updateLastSynced]);

  // Run initial sync once both IndexedDB hydration & auth user are ready
  useEffect(() => {
    if (!hydrated || !user || !supabase) return;
    if (initialSyncDoneForUserRef.current === user.id) return;
    initialSyncDoneForUserRef.current = user.id;
    void pullOrMerge(user.id, true);
  }, [hydrated, user, pullOrMerge]);

  // Debounced push on local state changes while signed in
  useEffect(() => {
    if (!hydrated || !user || !supabase) return;
    if (initialSyncCompletedRef.current !== user.id) return;

    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    const currentLocalTime = state.localUpdatedAt ?? 0;
    if (currentLocalTime <= lastSyncedLocalTimeRef.current) {
      return;
    }

    setPendingSync(true);
    if (pushTimerRef.current) {
      window.clearTimeout(pushTimerRef.current);
    }
    pushTimerRef.current = window.setTimeout(() => {
      void pushNow(user.id, stateRef.current);
    }, 800);

    return () => {
      if (pushTimerRef.current) {
        window.clearTimeout(pushTimerRef.current);
      }
    };
  }, [state, hydrated, user, pushNow, stateRef]);

  // Realtime subscription for multi-device instant updates
  useEffect(() => {
    if (!supabase || !user) return;

    const channel = supabase
      .channel(`bento-sync-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_bento_state',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const row = payload.new as CloudRow | undefined;
          if (!row || !row.snapshot) return;
          if (row.last_device_id === getDeviceId()) return;

          const localTime = stateRef.current.localUpdatedAt ?? 0;
          const remoteTime = row.snapshot.localUpdatedAt ?? new Date(row.updated_at).getTime();

          if (!hasPendingSync() || remoteTime >= localTime) {
            skipNextPushRef.current = true;
            lastSyncedLocalTimeRef.current = Math.max(
              lastSyncedLocalTimeRef.current,
              remoteTime
            );
            applyRemoteSnapshot(row.snapshot);
            updateLastSynced(row.updated_at);
            setPendingSync(false);
            setSyncStatus('synced');
          } else {
            void pushNow(user.id, stateRef.current);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [user, applyRemoteSnapshot, pushNow, stateRef, updateLastSynced]);

  // Sync on reconnect or tab focus
  useEffect(() => {
    if (!user || !supabase) return;

    const handleOnlineOrFocus = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline');
        return;
      }
      // Always check cloud first so stale pending flags never overwrite newer edits from another device
      void pullOrMerge(user.id, false);
    };

    const handleOffline = () => {
      setSyncStatus('offline');
    };

    window.addEventListener('online', handleOnlineOrFocus);
    window.addEventListener('focus', handleOnlineOrFocus);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnlineOrFocus);
      window.removeEventListener('focus', handleOnlineOrFocus);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user, pushNow, pullOrMerge, stateRef]);

  const sendMagicLink = useCallback(async (email: string): Promise<{ error?: string }> => {
    if (!supabase) return { error: 'Cloud sync is not configured.' };
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<{ error?: string }> => {
    if (!supabase) return { error: 'Cloud sync is not configured.' };
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    onNotify?.('Signed out. Your local Bento stays saved on this device.');
  }, [onNotify]);

  const syncNow = useCallback(async () => {
    if (!user) return;
    await pullOrMerge(user.id, false);
  }, [user, pullOrMerge]);

  return {
    isConfigured: isSupabaseConfigured,
    user,
    authLoading,
    syncStatus,
    lastSyncedAt,
    syncError,
    sendMagicLink,
    signInWithGoogle,
    signOut,
    syncNow,
  };
}
