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
  mergeSnapshots,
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
        const remoteIsNewer = !lastSynced || cloudRow.updated_at > lastSynced;

        if (!lastSynced || hasPendingSync()) {
          // First-time sign-in on this device, or local has unsynced offline changes
          const merged = mergeSnapshots(local, cloudRow.snapshot);
          skipNextPushRef.current = true;
          applyRemoteSnapshot(merged);
          const updatedAt = await pushCloudSnapshot(userId, merged);
          updateLastSynced(updatedAt);
          setSyncStatus('synced');
          if (isInitial) {
            onNotify?.('Synced with your cloud Bento.');
          }
        } else if (remoteIsNewer && cloudRow.last_device_id !== deviceId) {
          // No local pending edits and cloud is newer: accept cloud, but still
          // guard against an older client that didn't send deletedIds.
          const mergedDeleted = {
            ...(stateRef.current.deletedIds ?? {}),
            ...(cloudRow.snapshot.deletedIds ?? {}),
          };
          const cleaned =
            Object.keys(mergedDeleted).length > 0
              ? mergeSnapshots(
                  { ...cloudRow.snapshot, deletedIds: mergedDeleted },
                  cloudRow.snapshot
                )
              : cloudRow.snapshot;
          skipNextPushRef.current = true;
          applyRemoteSnapshot(cleaned);
          updateLastSynced(cloudRow.updated_at);
          setSyncStatus('synced');
        } else {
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
    if (initialSyncDoneForUserRef.current !== user.id) return;

    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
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

          if (hasPendingSync()) {
            const merged = mergeSnapshots(stateRef.current, row.snapshot);
            skipNextPushRef.current = true;
            applyRemoteSnapshot(merged);
            void pushNow(user.id, merged);
          } else {
            const mergedDeleted = {
              ...(stateRef.current.deletedIds ?? {}),
              ...(row.snapshot.deletedIds ?? {}),
            };
            const cleaned =
              Object.keys(mergedDeleted).length > 0
                ? mergeSnapshots(
                    { ...row.snapshot, deletedIds: mergedDeleted },
                    row.snapshot
                  )
                : row.snapshot;
            skipNextPushRef.current = true;
            applyRemoteSnapshot(cleaned);
            updateLastSynced(row.updated_at);
            setSyncStatus('synced');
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
      if (hasPendingSync()) {
        void pushNow(user.id, stateRef.current);
      } else {
        void pullOrMerge(user.id, false);
      }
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
    if (hasPendingSync()) {
      await pushNow(user.id, stateRef.current);
    } else {
      await pullOrMerge(user.id, false);
    }
  }, [user, pushNow, pullOrMerge, stateRef]);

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
