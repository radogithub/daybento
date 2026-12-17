import {
  BentoBlock,
  BentoStateSnapshot,
  DayBox,
  MealTemplate,
  PantryItem,
  RoutineItem,
} from '../types/bento';
import { supabase } from '../lib/supabase';

const DEVICE_ID_KEY = 'daybento_device_id';
const LAST_SYNCED_KEY = 'daybento_last_synced_at';
const PENDING_SYNC_KEY = 'daybento_pending_sync';

export type SyncStatus =
  | 'local-only' // Not signed in or Supabase not configured
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export interface CloudRow {
  user_id: string;
  snapshot: BentoStateSnapshot;
  updated_at: string;
  last_device_id: string | null;
}

export function getDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return 'dev-ephemeral';
  }
}

export function getLastSyncedAt(): string | null {
  try {
    return localStorage.getItem(LAST_SYNCED_KEY);
  } catch {
    return null;
  }
}

export function setLastSyncedAt(iso: string | null): void {
  try {
    if (iso) localStorage.setItem(LAST_SYNCED_KEY, iso);
    else localStorage.removeItem(LAST_SYNCED_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function hasPendingSync(): boolean {
  try {
    return localStorage.getItem(PENDING_SYNC_KEY) === '1';
  } catch {
    return false;
  }
}

export function setPendingSync(pending: boolean): void {
  try {
    if (pending) localStorage.setItem(PENDING_SYNC_KEY, '1');
    else localStorage.removeItem(PENDING_SYNC_KEY);
  } catch {
    // Ignore storage errors
  }
}

function mergeBlocks(localBlocks: BentoBlock[], remoteBlocks: BentoBlock[]): BentoBlock[] {
  const map = new Map<string, BentoBlock>();
  for (const b of remoteBlocks) {
    map.set(b.id, b);
  }
  for (const b of localBlocks) {
    const existing = map.get(b.id);
    if (!existing) {
      map.set(b.id, b);
    } else {
      // Prefer sealed if either is sealed; prefer newer sealedAt or higher bouncedCount
      const sealed = existing.sealed || b.sealed;
      const sealedAt =
        existing.sealedAt && b.sealedAt
          ? Math.max(existing.sealedAt, b.sealedAt)
          : existing.sealedAt ?? b.sealedAt;
      map.set(b.id, {
        ...existing,
        ...b,
        sealed,
        sealedAt,
        bouncedCount: Math.max(existing.bouncedCount, b.bouncedCount),
      });
    }
  }
  // Keep remote order first, then any local-only blocks appended
  const seen = new Set<string>();
  const ordered: BentoBlock[] = [];
  for (const b of remoteBlocks) {
    const merged = map.get(b.id);
    if (merged && !seen.has(b.id)) {
      ordered.push(merged);
      seen.add(b.id);
    }
  }
  for (const b of localBlocks) {
    const merged = map.get(b.id);
    if (merged && !seen.has(b.id)) {
      ordered.push(merged);
      seen.add(b.id);
    }
  }
  return ordered;
}

function mergeById<T extends { id: string }>(localItems: T[], remoteItems: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of remoteItems) map.set(item.id, item);
  for (const item of localItems) {
    if (!map.has(item.id)) map.set(item.id, item);
  }
  return Array.from(map.values());
}

const TOMBSTONE_TTL_MS = 14 * 24 * 60 * 60 * 1000;

function mergeDeletedIds(
  localIds?: Record<string, number>,
  remoteIds?: Record<string, number>
): Record<string, number> {
  const cutoff = Date.now() - TOMBSTONE_TTL_MS;
  const merged: Record<string, number> = {};
  for (const src of [remoteIds, localIds]) {
    if (!src) continue;
    for (const [id, ts] of Object.entries(src)) {
      if (ts >= cutoff) {
        merged[id] = Math.max(merged[id] ?? 0, ts);
      }
    }
  }
  return merged;
}

/**
 * Merges a local offline snapshot with a remote cloud snapshot without losing
 * blocks, pantry items, templates, or Pro status from either device, while
 * respecting deletions via tombstones.
 */
export function mergeSnapshots(
  local: BentoStateSnapshot,
  remote: BentoStateSnapshot
): BentoStateSnapshot {
  const deletedIds = mergeDeletedIds(local.deletedIds, remote.deletedIds);
  const isDeleted = (id: string) => Boolean(deletedIds[id]);

  const allDates = new Set([...Object.keys(local.days), ...Object.keys(remote.days)]);
  const mergedDays: Record<string, DayBox> = {};

  for (const date of allDates) {
    const lDay = local.days[date];
    const rDay = remote.days[date];
    if (lDay && rDay) {
      mergedDays[date] = {
        date,
        capacityMinutes:
          lDay.blocks.length >= rDay.blocks.length ? lDay.capacityMinutes : rDay.capacityMinutes,
        blocks: mergeBlocks(lDay.blocks, rDay.blocks).filter((b) => !isDeleted(b.id)),
        routinesApplied: Boolean(lDay.routinesApplied || rDay.routinesApplied),
      };
    } else if (lDay) {
      mergedDays[date] = {
        ...lDay,
        blocks: lDay.blocks.filter((b) => !isDeleted(b.id)),
      };
    } else if (rDay) {
      mergedDays[date] = {
        ...rDay,
        blocks: rDay.blocks.filter((b) => !isDeleted(b.id)),
      };
    }
  }

  const mergedPantry = mergeById<PantryItem>(local.pantry, remote.pantry).filter(
    (p) => !isDeleted(p.id)
  );
  const mergedRoutines = mergeById<RoutineItem>(
    local.routines ?? [],
    remote.routines ?? []
  ).filter((r) => !isDeleted(r.id));
  const mergedTemplates = mergeById<MealTemplate>(local.templates, remote.templates).filter(
    (t) => !isDeleted(t.id)
  );

  const pro = local.pro.unlocked
    ? local.pro
    : remote.pro.unlocked
      ? remote.pro
      : local.pro;

  const settings = {
    ...remote.settings,
    ...local.settings,
    // Keep rest shield if used in either
    restShieldWeekKey: local.settings.restShieldWeekKey ?? remote.settings.restShieldWeekKey,
    restShieldUsedDate: local.settings.restShieldUsedDate ?? remote.settings.restShieldUsedDate,
  };

  return {
    version: 1,
    days: mergedDays,
    pantry: mergedPantry,
    routines: mergedRoutines,
    templates: mergedTemplates,
    deletedIds,
    settings,
    pro,
    activeTimer: local.activeTimer ?? remote.activeTimer,
    lastActiveDate:
      local.lastActiveDate >= remote.lastActiveDate
        ? local.lastActiveDate
        : remote.lastActiveDate,
  };
}

export async function fetchCloudSnapshot(userId: string): Promise<CloudRow | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_bento_state')
    .select('user_id, snapshot, updated_at, last_device_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return (data as CloudRow | null) ?? null;
}

export async function pushCloudSnapshot(
  userId: string,
  snapshot: BentoStateSnapshot
): Promise<string> {
  if (!supabase) throw new Error('Supabase not configured');
  const deviceId = getDeviceId();
  const { data, error } = await supabase
    .from('user_bento_state')
    .upsert(
      {
        user_id: userId,
        snapshot,
        last_device_id: deviceId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
    .select('updated_at')
    .single();

  if (error) throw error;
  const updatedAt = (data as { updated_at: string }).updated_at;
  setLastSyncedAt(updatedAt);
  setPendingSync(false);
  return updatedAt;
}
