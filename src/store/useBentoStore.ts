import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveTimer,
  AppSettings,
  BentoBlock,
  BentoStateSnapshot,
  BlockFlavor,
  BlockSize,
  CapacityPreset,
  DayBox,
  MealTemplate,
  PantryItem,
  ProState,
  RoutineItem,
  ThemeId,
  THEME_META,
} from '../types/bento';
import { loadSnapshot, requestPersistentStorage, saveSnapshot } from './db';
import { getTodayKey, getWeekKey, toDateKey } from '../utils/time';
import { doesRoutineMatchDate } from '../utils/schedule';
import { soundEngine } from '../utils/sound';
import { burstConfetti } from '../utils/confetti';

function uid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const TOMBSTONE_TTL_MS = 14 * 24 * 60 * 60 * 1000;

function markDeleted(
  existing: Record<string, number> | undefined,
  id: string
): Record<string, number> {
  const now = Date.now();
  const cutoff = now - TOMBSTONE_TTL_MS;
  const next: Record<string, number> = {};
  if (existing) {
    for (const [k, ts] of Object.entries(existing)) {
      if (ts >= cutoff) next[k] = ts;
    }
  }
  next[id] = now;
  return next;
}

export const BUILT_IN_TEMPLATES: MealTemplate[] = [
  {
    id: 'tpl-maker-morning',
    name: 'Maker Day',
    description: 'Deep build blocks + crisp admin cleanup',
    capacityMinutes: 360,
    isBuiltIn: true,
    blocks: [
      { title: 'Deep Build Sprint', minutes: 90, flavor: 'deep' },
      { title: 'Coffee & Walk', minutes: 15, flavor: 'recharge' },
      { title: 'Ship Core Feature', minutes: 60, flavor: 'deep' },
      { title: 'Inbox & Quick Replies', minutes: 30, flavor: 'admin' },
      { title: 'Design & Polish', minutes: 60, flavor: 'creative' },
    ],
  },
  {
    id: 'tpl-study-crunch',
    name: 'Study Crunch',
    description: 'Focused reading, practice & recall',
    capacityMinutes: 240,
    isBuiltIn: true,
    blocks: [
      { title: 'Core Reading / Lecture', minutes: 60, flavor: 'deep' },
      { title: 'Stretch & Water', minutes: 15, flavor: 'recharge' },
      { title: 'Practice Problems', minutes: 60, flavor: 'deep' },
      { title: 'Flashcards & Notes', minutes: 30, flavor: 'admin' },
    ],
  },
  {
    id: 'tpl-low-battery',
    name: 'Low-Battery Day',
    description: 'Gentle pace for low-energy days',
    capacityMinutes: 240,
    isBuiltIn: true,
    blocks: [
      { title: 'One Easy Win', minutes: 30, flavor: 'admin' },
      { title: 'Mindful Walk Outside', minutes: 30, flavor: 'recharge' },
      { title: 'Light Creative Exploration', minutes: 60, flavor: 'creative' },
      { title: 'Tidy Workspace', minutes: 15, flavor: 'admin' },
    ],
  },
];

function createDefaultSnapshot(): BentoStateSnapshot {
  const today = getTodayKey();
  return {
    version: 1,
    days: {
      [today]: {
        date: today,
        capacityMinutes: 360,
        blocks: [],
      },
    },
    pantry: [],
    routines: [],
    templates: [],
    settings: {
      theme: 'warm-paper',
      soundEnabled: true,
      defaultCapacity: 360,
    },
    pro: {
      unlocked: false,
    },
    localUpdatedAt: 0,
    activeTimer: null,
    lastActiveDate: today,
  };
}

function performRollover(state: BentoStateSnapshot): BentoStateSnapshot {
  const today = getTodayKey();
  const nextDays: Record<string, DayBox> = {};
  const rolledPantry: PantryItem[] = [];

  for (const [dateKey, day] of Object.entries(state.days)) {
    if (dateKey < today) {
      const sealedOnly = day.blocks.filter((b) => b.sealed);
      const unsealed = day.blocks.filter((b) => !b.sealed && !b.routineId);
      for (const b of unsealed) {
        rolledPantry.push({
          id: uid(),
          title: b.title,
          minutes: b.minutes,
          flavor: b.flavor,
          bouncedCount: b.bouncedCount + 1,
          createdAt: b.createdAt,
        });
      }
      if (sealedOnly.length > 0) {
        nextDays[dateKey] = { ...day, blocks: sealedOnly };
      }
    } else {
      nextDays[dateKey] = day;
    }
  }

  if (!nextDays[today]) {
    nextDays[today] = {
      date: today,
      capacityMinutes: state.settings.defaultCapacity,
      blocks: [],
    };
  }

  // Auto-pack enabled daily routines once per day
  const routines = state.routines ?? [];
  const todayBox = nextDays[today];
  if (!todayBox.routinesApplied && routines.length > 0) {
    const existingRoutineIds = new Set(
      todayBox.blocks.map((b) => b.routineId).filter((id): id is string => Boolean(id))
    );
    let usedMinutes = todayBox.blocks.reduce((sum, b) => sum + b.minutes, 0);
    const addedBlocks: BentoBlock[] = [];
    for (const r of routines) {
      if (!doesRoutineMatchDate(r, today) || existingRoutineIds.has(r.id)) continue;
      if (usedMinutes + r.minutes <= todayBox.capacityMinutes) {
        addedBlocks.push({
          id: uid(),
          title: r.title,
          minutes: r.minutes,
          flavor: r.flavor,
          sealed: false,
          createdAt: Date.now(),
          bouncedCount: 0,
          routineId: r.id,
        });
        usedMinutes += r.minutes;
      }
    }
    nextDays[today] = {
      ...todayBox,
      blocks: [...todayBox.blocks, ...addedBlocks],
      routinesApplied: true,
    };
  } else if (!todayBox.routinesApplied && routines.length === 0) {
    nextDays[today] = {
      ...todayBox,
      routinesApplied: true,
    };
  }

  // Clear stale active timer if it belonged to a rolled-over day
  const activeTimer =
    state.activeTimer && state.activeTimer.date === today ? state.activeTimer : null;

  return {
    ...state,
    days: nextDays,
    pantry: [...rolledPantry, ...state.pantry],
    activeTimer,
    lastActiveDate: today,
  };
}

export interface CapacityResult {
  ok: boolean;
  reason?: 'full';
}

export interface UndoEntry {
  label: string;
  snapshot: BentoStateSnapshot;
}

export function useBentoStore() {
  const [state, rawSetState] = useState<BentoStateSnapshot>(createDefaultSnapshot);
  const [hydrated, setHydrated] = useState(false);
  const [timerRemainingSeconds, setTimerRemainingSeconds] = useState<number>(0);
  const [undoEntry, setUndoEntry] = useState<UndoEntry | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Stamp localUpdatedAt on every user-initiated state change
  const setState: typeof rawSetState = useCallback((action) => {
    rawSetState((prev) => {
      const next = typeof action === 'function' ? action(prev) : action;
      return { ...next, localUpdatedAt: Date.now() };
    });
  }, []);

  // Hydrate from IndexedDB
  useEffect(() => {
    let mounted = true;
    (async () => {
      await requestPersistentStorage();
      const loaded = await loadSnapshot();
      if (!mounted) return;
      const base = loaded ?? createDefaultSnapshot();
      const rolled = performRollover(base);
      rawSetState(rolled);
      setHydrated(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Persist on changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    void saveSnapshot(state);
  }, [state, hydrated]);

  // Sync theme & sound engine
  useEffect(() => {
    soundEngine.setEnabled(state.settings.soundEnabled);
    const rawTheme = state.settings.theme as string;
    const theme: ThemeId =
      rawTheme in THEME_META ? (rawTheme as ThemeId) : 'cool-slate';
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', THEME_META[theme].themeColor);
    }
  }, [state.settings.soundEnabled, state.settings.theme]);

  // Rollover check when tab returns to foreground
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        const today = getTodayKey();
        if (stateRef.current.lastActiveDate !== today) {
          setState((prev) => performRollover(prev));
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const todayKey = getTodayKey();
  const todayBox: DayBox = state.days[todayKey] ?? {
    date: todayKey,
    capacityMinutes: state.settings.defaultCapacity,
    blocks: [],
  };

  const packedMinutes = useMemo(
    () => todayBox.blocks.reduce((sum, b) => sum + b.minutes, 0),
    [todayBox.blocks]
  );

  const sealedMinutes = useMemo(
    () => todayBox.blocks.filter((b) => b.sealed).reduce((sum, b) => sum + b.minutes, 0),
    [todayBox.blocks]
  );

  // Wall-clock timer loop
  useEffect(() => {
    const timer = state.activeTimer;
    if (!timer) {
      setTimerRemainingSeconds(0);
      return;
    }

    if (timer.pausedRemainingSeconds !== null) {
      setTimerRemainingSeconds(timer.pausedRemainingSeconds);
      return;
    }

    const updateTick = () => {
      if (!timer.endAt) return;
      const secsLeft = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
      setTimerRemainingSeconds(secsLeft);

      if (secsLeft <= 0) {
        soundEngine.playTimerDone();
        burstConfetti();
        setState((prev) => {
          const day = prev.days[timer.date];
          if (!day) return { ...prev, activeTimer: null };
          return {
            ...prev,
            activeTimer: null,
            days: {
              ...prev.days,
              [timer.date]: {
                ...day,
                blocks: day.blocks.map((b) =>
                  b.id === timer.blockId ? { ...b, sealed: true, sealedAt: Date.now() } : b
                ),
              },
            },
          };
        });
      }
    };

    updateTick();
    const id = window.setInterval(updateTick, 250);
    return () => window.clearInterval(id);
  }, [state.activeTimer]);

  // Streak & lifetime stats
  const stats = useMemo(() => {
    let totalSealedMinutes = 0;
    let totalSealedBlocks = 0;
    let totalBlocks = 0;

    for (const day of Object.values(state.days)) {
      for (const b of day.blocks) {
        totalBlocks++;
        if (b.sealed) {
          totalSealedBlocks++;
          totalSealedMinutes += b.minutes;
        }
      }
      for (const b of day.archivedSealed ?? []) {
        totalBlocks++;
        totalSealedBlocks++;
        totalSealedMinutes += b.minutes;
      }
    }

    const hasSealedOn = (dateKey: string) => {
      const d = state.days[dateKey];
      return Boolean(
        d && (d.blocks.some((b) => b.sealed) || (d.archivedSealed?.length ?? 0) > 0)
      );
    };

    const isRestDay = (dateKey: string) => state.settings.restShieldUsedDate === dateKey;

    let streak = 0;
    const cursor = new Date();
    const todayHasSeal = hasSealedOn(todayKey) || isRestDay(todayKey);
    if (!todayHasSeal) {
      cursor.setDate(cursor.getDate() - 1);
    }

    for (let i = 0; i < 365; i++) {
      const key = toDateKey(cursor);
      if (hasSealedOn(key) || isRestDay(key)) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }

    const currentWeekKey = getWeekKey(todayKey);
    const restShieldAvailable = state.settings.restShieldWeekKey !== currentWeekKey;

    return {
      totalSealedMinutes,
      totalSealedBlocks,
      totalBlocks,
      streak,
      restShieldAvailable,
      restShieldUsedToday: state.settings.restShieldUsedDate === todayKey,
    };
  }, [state.days, state.settings.restShieldUsedDate, state.settings.restShieldWeekKey, todayKey]);

  const setCapacity = useCallback(
    (capacityMinutes: CapacityPreset, moveExcessToPantry = false) => {
      soundEngine.playTap();
      const prevSnap = stateRef.current;
      const curDay = prevSnap.days[todayKey];
      const packed = (curDay?.blocks ?? []).reduce((s, b) => s + b.minutes, 0);
      if (moveExcessToPantry && curDay && packed > capacityMinutes) {
        setUndoEntry({ label: `Box resized to ${capacityMinutes / 60}h`, snapshot: prevSnap });
      }
      setState((prev) => {
        const day = prev.days[todayKey] ?? {
          date: todayKey,
          capacityMinutes: prev.settings.defaultCapacity,
          blocks: [],
        };
        let nextBlocks = day.blocks;
        const overflowPantry: PantryItem[] = [];
        if (moveExcessToPantry) {
          let total = day.blocks.reduce((s, b) => s + b.minutes, 0);
          if (total > capacityMinutes) {
            const kept: BentoBlock[] = [];
            // Keep sealed blocks first, then unsealed from the front while they fit
            const sealedBlocks = day.blocks.filter((b) => b.sealed);
            const unsealedBlocks = day.blocks.filter((b) => !b.sealed);
            let used = sealedBlocks.reduce((s, b) => s + b.minutes, 0);
            const keptIds = new Set(sealedBlocks.map((b) => b.id));
            for (const b of unsealedBlocks) {
              if (used + b.minutes <= capacityMinutes) {
                used += b.minutes;
                keptIds.add(b.id);
              } else {
                overflowPantry.push({
                  id: uid(),
                  title: b.title,
                  minutes: b.minutes,
                  flavor: b.flavor,
                  bouncedCount: b.bouncedCount,
                  createdAt: b.createdAt,
                });
              }
            }
            for (const b of day.blocks) {
              if (keptIds.has(b.id)) kept.push(b);
            }
            nextBlocks = kept;
          }
        }
        return {
          ...prev,
          settings: { ...prev.settings, defaultCapacity: capacityMinutes },
          pantry: overflowPantry.length > 0 ? [...overflowPantry, ...prev.pantry] : prev.pantry,
          days: {
            ...prev.days,
            [todayKey]: { ...day, capacityMinutes, blocks: nextBlocks },
          },
        };
      });
    },
    [todayKey]
  );

  const addBlock = useCallback(
    (title: string, minutes: BlockSize, flavor: BlockFlavor, project?: string): CapacityResult => {
      const trimmed = title.trim();
      if (!trimmed) return { ok: false };

      const currentBox = stateRef.current.days[todayKey] ?? {
        date: todayKey,
        capacityMinutes: stateRef.current.settings.defaultCapacity,
        blocks: [],
      };
      const used = currentBox.blocks.reduce((sum, b) => sum + b.minutes, 0);
      if (used + minutes > currentBox.capacityMinutes) {
        soundEngine.playShake();
        return { ok: false, reason: 'full' };
      }

      soundEngine.playPack();
      const newBlock: BentoBlock = {
        id: uid(),
        title: trimmed,
        minutes,
        flavor,
        sealed: false,
        createdAt: Date.now(),
        bouncedCount: 0,
        project: project?.trim() || undefined,
      };

      setState((prev) => {
        const day = prev.days[todayKey] ?? {
          date: todayKey,
          capacityMinutes: prev.settings.defaultCapacity,
          blocks: [],
        };
        return {
          ...prev,
          days: {
            ...prev.days,
            [todayKey]: {
              ...day,
              blocks: [...day.blocks, newBlock],
            },
          },
        };
      });
      return { ok: true };
    },
    [todayKey]
  );

  const addToPantry = useCallback(
    (title: string, minutes: BlockSize, flavor: BlockFlavor, project?: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      soundEngine.playWhoosh();
      const item: PantryItem = {
        id: uid(),
        title: trimmed,
        minutes,
        flavor,
        bouncedCount: 0,
        createdAt: Date.now(),
        project: project?.trim() || undefined,
      };
      setState((prev) => ({
        ...prev,
        pantry: [item, ...prev.pantry],
      }));
    },
    []
  );

  const toggleSealBlock = useCallback(
    (blockId: string, origin?: { x: number; y: number }) => {
      setState((prev) => {
        const day = prev.days[todayKey];
        if (!day) return prev;
        const target = day.blocks.find((b) => b.id === blockId);
        if (!target) return prev;

        const nextSealed = !target.sealed;
        if (nextSealed) {
          soundEngine.playSeal();
          burstConfetti(origin?.x, origin?.y);
        } else {
          soundEngine.playTap();
        }

        const shouldClearTimer =
          nextSealed && prev.activeTimer?.blockId === blockId ? null : prev.activeTimer;

        return {
          ...prev,
          activeTimer: shouldClearTimer,
          days: {
            ...prev.days,
            [todayKey]: {
              ...day,
              blocks: day.blocks.map((b) =>
                b.id === blockId
                  ? { ...b, sealed: nextSealed, sealedAt: nextSealed ? Date.now() : undefined }
                  : b
              ),
            },
          },
        };
      });
    },
    [todayKey]
  );

  const updateBlock = useCallback(
    (
      blockId: string,
      patch: Partial<Pick<BentoBlock, 'title' | 'minutes' | 'flavor' | 'project'>>
    ): CapacityResult => {
      const day = stateRef.current.days[todayKey];
      if (!day) return { ok: false };
      const target = day.blocks.find((b) => b.id === blockId);
      if (!target) return { ok: false };

      if (patch.minutes !== undefined) {
        const otherUsed = day.blocks
          .filter((b) => b.id !== blockId)
          .reduce((sum, b) => sum + b.minutes, 0);
        if (otherUsed + patch.minutes > day.capacityMinutes) {
          soundEngine.playShake();
          return { ok: false, reason: 'full' };
        }
      }

      soundEngine.playTap();
      setState((prev) => {
        const cur = prev.days[todayKey];
        if (!cur) return prev;
        return {
          ...prev,
          days: {
            ...prev.days,
            [todayKey]: {
              ...cur,
              blocks: cur.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
            },
          },
        };
      });
      return { ok: true };
    },
    [todayKey]
  );

  const deleteBlock = useCallback(
    (blockId: string) => {
      soundEngine.playTap();
      const prevSnap = stateRef.current;
      const target = prevSnap.days[todayKey]?.blocks.find((b) => b.id === blockId);
      if (target) {
        setUndoEntry({ label: `Deleted "${target.title}"`, snapshot: prevSnap });
      }
      setState((prev) => {
        const day = prev.days[todayKey];
        if (!day) return prev;
        return {
          ...prev,
          activeTimer: prev.activeTimer?.blockId === blockId ? null : prev.activeTimer,
          deletedIds: markDeleted(prev.deletedIds, blockId),
          days: {
            ...prev.days,
            [todayKey]: {
              ...day,
              blocks: day.blocks.filter((b) => b.id !== blockId),
            },
          },
        };
      });
    },
    [todayKey]
  );

  const sendToPantry = useCallback(
    (blockId: string) => {
      soundEngine.playWhoosh();
      setState((prev) => {
        const day = prev.days[todayKey];
        if (!day) return prev;
        const target = day.blocks.find((b) => b.id === blockId);
        if (!target) return prev;
        const pantryItem: PantryItem = {
          id: uid(),
          title: target.title,
          minutes: target.minutes,
          flavor: target.flavor,
          bouncedCount: target.bouncedCount + 1,
          createdAt: target.createdAt,
          project: target.project,
        };
        return {
          ...prev,
          activeTimer: prev.activeTimer?.blockId === blockId ? null : prev.activeTimer,
          deletedIds: markDeleted(prev.deletedIds, blockId),
          pantry: [pantryItem, ...prev.pantry],
          days: {
            ...prev.days,
            [todayKey]: {
              ...day,
              blocks: day.blocks.filter((b) => b.id !== blockId),
            },
          },
        };
      });
    },
    [todayKey]
  );

  const packFromPantry = useCallback(
    (pantryId: string): CapacityResult => {
      const item = stateRef.current.pantry.find((p) => p.id === pantryId);
      if (!item) return { ok: false };

      const day = stateRef.current.days[todayKey] ?? {
        date: todayKey,
        capacityMinutes: stateRef.current.settings.defaultCapacity,
        blocks: [],
      };
      const used = day.blocks.reduce((sum, b) => sum + b.minutes, 0);
      if (used + item.minutes > day.capacityMinutes) {
        soundEngine.playShake();
        return { ok: false, reason: 'full' };
      }

      soundEngine.playPack();
      const newBlock: BentoBlock = {
        id: uid(),
        title: item.title,
        minutes: item.minutes,
        flavor: item.flavor,
        sealed: false,
        createdAt: item.createdAt,
        bouncedCount: item.bouncedCount,
        project: item.project,
      };

      setState((prev) => {
        const curDay = prev.days[todayKey] ?? {
          date: todayKey,
          capacityMinutes: prev.settings.defaultCapacity,
          blocks: [],
        };
        return {
          ...prev,
          deletedIds: markDeleted(prev.deletedIds, pantryId),
          pantry: prev.pantry.filter((p) => p.id !== pantryId),
          days: {
            ...prev.days,
            [todayKey]: {
              ...curDay,
              blocks: [...curDay.blocks, newBlock],
            },
          },
        };
      });
      return { ok: true };
    },
    [todayKey]
  );

  const deletePantryItem = useCallback((pantryId: string) => {
    soundEngine.playTap();
    const prevSnap = stateRef.current;
    const target = prevSnap.pantry.find((p) => p.id === pantryId);
    if (target) {
      setUndoEntry({ label: `Removed "${target.title}"`, snapshot: prevSnap });
    }
    setState((prev) => ({
      ...prev,
      deletedIds: markDeleted(prev.deletedIds, pantryId),
      pantry: prev.pantry.filter((p) => p.id !== pantryId),
    }));
  }, []);

  const splitPantryItem = useCallback((pantryId: string) => {
    soundEngine.playPack();
    setState((prev) => {
      const idx = prev.pantry.findIndex((p) => p.id === pantryId);
      if (idx === -1) return prev;
      const item = prev.pantry[idx];
      if (item.minutes <= 15) return prev;

      const splitSizes: [BlockSize, BlockSize] =
        item.minutes === 90
          ? [60, 30]
          : item.minutes === 60
            ? [30, 30]
            : [15, 15];

      const baseTitle = item.title.replace(/^Part \d+\s*[—-]\s*/i, '');
      const part1: PantryItem = {
        id: uid(),
        title: `Part 1 — ${baseTitle}`,
        minutes: splitSizes[0],
        flavor: item.flavor,
        bouncedCount: 0,
        createdAt: Date.now(),
      };
      const part2: PantryItem = {
        id: uid(),
        title: `Part 2 — ${baseTitle}`,
        minutes: splitSizes[1],
        flavor: item.flavor,
        bouncedCount: 0,
        createdAt: Date.now(),
      };

      const next = [...prev.pantry];
      next.splice(idx, 1, part1, part2);
      return { ...prev, pantry: next };
    });
  }, []);

  const reorderBlocks = useCallback(
    (fromId: string, toId: string) => {
      if (fromId === toId) return;
      soundEngine.playTap();
      setState((prev) => {
        const day = prev.days[todayKey];
        if (!day) return prev;
        const fromIdx = day.blocks.findIndex((b) => b.id === fromId);
        const toIdx = day.blocks.findIndex((b) => b.id === toId);
        if (fromIdx === -1 || toIdx === -1) return prev;

        const next = [...day.blocks];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);

        return {
          ...prev,
          days: {
            ...prev.days,
            [todayKey]: { ...day, blocks: next },
          },
        };
      });
    },
    [todayKey]
  );

  const moveBlockStep = useCallback(
    (blockId: string, delta: -1 | 1) => {
      soundEngine.playTap();
      setState((prev) => {
        const day = prev.days[todayKey];
        if (!day) return prev;
        const idx = day.blocks.findIndex((b) => b.id === blockId);
        const targetIdx = idx + delta;
        if (idx === -1 || targetIdx < 0 || targetIdx >= day.blocks.length) return prev;
        const next = [...day.blocks];
        [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
        return {
          ...prev,
          days: {
            ...prev.days,
            [todayKey]: { ...day, blocks: next },
          },
        };
      });
    },
    [todayKey]
  );

  // Timer actions
  const startTimer = useCallback(
    (blockId: string) => {
      const day = stateRef.current.days[todayKey];
      const block = day?.blocks.find((b) => b.id === blockId);
      if (!block || block.sealed) return;
      soundEngine.playTap();
      const totalSeconds = block.minutes * 60;
      const timer: ActiveTimer = {
        blockId,
        date: todayKey,
        totalSeconds,
        endAt: Date.now() + totalSeconds * 1000,
        pausedRemainingSeconds: null,
      };
      setState((prev) => ({ ...prev, activeTimer: timer }));
    },
    [todayKey]
  );

  const pauseTimer = useCallback(() => {
    soundEngine.playTap();
    setState((prev) => {
      const t = prev.activeTimer;
      if (!t || !t.endAt) return prev;
      const remaining = Math.max(1, Math.ceil((t.endAt - Date.now()) / 1000));
      return {
        ...prev,
        activeTimer: {
          ...t,
          endAt: null,
          pausedRemainingSeconds: remaining,
        },
      };
    });
  }, []);

  const resumeTimer = useCallback(() => {
    soundEngine.playTap();
    setState((prev) => {
      const t = prev.activeTimer;
      if (!t || t.pausedRemainingSeconds === null) return prev;
      return {
        ...prev,
        activeTimer: {
          ...t,
          endAt: Date.now() + t.pausedRemainingSeconds * 1000,
          pausedRemainingSeconds: null,
        },
      };
    });
  }, []);

  const extendTimer = useCallback((extraMinutes: number) => {
    soundEngine.playTap();
    setState((prev) => {
      const t = prev.activeTimer;
      if (!t) return prev;
      const extraSecs = extraMinutes * 60;
      if (t.pausedRemainingSeconds !== null) {
        return {
          ...prev,
          activeTimer: {
            ...t,
            totalSeconds: t.totalSeconds + extraSecs,
            pausedRemainingSeconds: t.pausedRemainingSeconds + extraSecs,
          },
        };
      }
      if (t.endAt) {
        return {
          ...prev,
          activeTimer: {
            ...t,
            totalSeconds: t.totalSeconds + extraSecs,
            endAt: t.endAt + extraSecs * 1000,
          },
        };
      }
      return prev;
    });
  }, []);

  const stopTimer = useCallback(() => {
    soundEngine.playTap();
    setState((prev) => ({ ...prev, activeTimer: null }));
  }, []);

  // Sample & Templates
  const loadSampleBento = useCallback(() => {
    soundEngine.playPack();
    const sampleBlocks: BentoBlock[] = [
      {
        id: uid(),
        title: 'Ship landing page hero',
        minutes: 60,
        flavor: 'deep',
        sealed: false,
        createdAt: Date.now(),
        bouncedCount: 0,
      },
      {
        id: uid(),
        title: 'Reply to 4 client emails',
        minutes: 30,
        flavor: 'admin',
        sealed: false,
        createdAt: Date.now(),
        bouncedCount: 0,
      },
      {
        id: uid(),
        title: 'Sketch onboarding flow',
        minutes: 60,
        flavor: 'creative',
        sealed: false,
        createdAt: Date.now(),
        bouncedCount: 0,
      },
      {
        id: uid(),
        title: 'Tea & 15m sun walk',
        minutes: 15,
        flavor: 'recharge',
        sealed: false,
        createdAt: Date.now(),
        bouncedCount: 0,
      },
    ];
    setState((prev) => ({
      ...prev,
      days: {
        ...prev.days,
        [todayKey]: {
          date: todayKey,
          capacityMinutes: 360,
          blocks: sampleBlocks,
        },
      },
    }));
  }, [todayKey]);

  const applyTemplate = useCallback(
    (
      template: MealTemplate,
      mode: 'replace' | 'append' | 'append-overflow-to-pantry' = 'replace'
    ) => {
      soundEngine.playPack();
      const prevSnap = stateRef.current;
      const existingDay = prevSnap.days[todayKey];
      if (existingDay && existingDay.blocks.length > 0) {
        setUndoEntry({ label: `Loaded "${template.name}"`, snapshot: prevSnap });
      }

      const incomingBlocks: BentoBlock[] = template.blocks.map((b) => ({
        id: uid(),
        title: b.title,
        minutes: b.minutes,
        flavor: b.flavor,
        sealed: false,
        createdAt: Date.now(),
        bouncedCount: 0,
      }));

      setState((prev) => {
        const curDay = prev.days[todayKey] ?? {
          date: todayKey,
          capacityMinutes: prev.settings.defaultCapacity,
          blocks: [],
        };

        if (mode === 'replace') {
          const prevSealed = curDay.blocks.filter((b) => b.sealed);
          const existingArchived = curDay.archivedSealed ?? [];
          const archivedIds = new Set(existingArchived.map((b) => b.id));
          const nextArchived = [
            ...existingArchived,
            ...prevSealed.filter((b) => !archivedIds.has(b.id)),
          ];
          return {
            ...prev,
            days: {
              ...prev.days,
              [todayKey]: {
                ...curDay,
                capacityMinutes: template.capacityMinutes,
                blocks: incomingBlocks,
                archivedSealed: nextArchived.length > 0 ? nextArchived : undefined,
              },
            },
          };
        }

        // Append mode
        let used = curDay.blocks.reduce((s, b) => s + b.minutes, 0);
        const appended: BentoBlock[] = [];
        const overflowPantry: PantryItem[] = [];
        for (const b of incomingBlocks) {
          if (used + b.minutes <= curDay.capacityMinutes) {
            appended.push(b);
            used += b.minutes;
          } else if (mode === 'append-overflow-to-pantry') {
            overflowPantry.push({
              id: uid(),
              title: b.title,
              minutes: b.minutes,
              flavor: b.flavor,
              bouncedCount: 0,
              createdAt: Date.now(),
            });
          }
        }
        return {
          ...prev,
          pantry: overflowPantry.length > 0 ? [...overflowPantry, ...prev.pantry] : prev.pantry,
          days: {
            ...prev.days,
            [todayKey]: {
              ...curDay,
              blocks: [...curDay.blocks, ...appended],
            },
          },
        };
      });
    },
    [todayKey]
  );

  const saveTodayAsTemplate = useCallback(
    (name: string) => {
      const day = stateRef.current.days[todayKey];
      if (!day || day.blocks.length === 0 || !name.trim()) return;
      soundEngine.playSeal();
      const tpl: MealTemplate = {
        id: uid(),
        name: name.trim(),
        description: `${day.blocks.length} blocks • ${Math.round(day.capacityMinutes / 60)}h tray`,
        capacityMinutes: day.capacityMinutes,
        blocks: day.blocks.map((b) => ({
          title: b.title,
          minutes: b.minutes,
          flavor: b.flavor,
        })),
      };
      setState((prev) => ({
        ...prev,
        templates: [tpl, ...prev.templates],
      }));
    },
    [todayKey]
  );

  const deleteTemplate = useCallback((templateId: string) => {
    soundEngine.playTap();
    const prevSnap = stateRef.current;
    const target = prevSnap.templates.find((t) => t.id === templateId);
    if (target) {
      setUndoEntry({ label: `Deleted template "${target.name}"`, snapshot: prevSnap });
    }
    setState((prev) => ({
      ...prev,
      deletedIds: markDeleted(prev.deletedIds, templateId),
      templates: prev.templates.filter((t) => t.id !== templateId),
    }));
  }, []);

  // Settings, Rest Shield, Pro & Restore
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    soundEngine.playTap();
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const setTheme = useCallback((theme: ThemeId) => {
    soundEngine.playTap();
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, theme },
    }));
  }, []);

  const activateRestShield = useCallback(() => {
    const weekKey = getWeekKey(todayKey);
    if (stateRef.current.settings.restShieldWeekKey === weekKey) return;
    soundEngine.playSeal();
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        restShieldWeekKey: weekKey,
        restShieldUsedDate: todayKey,
      },
    }));
  }, [todayKey]);

  const unlockPro = useCallback((licenseKey: string) => {
    soundEngine.playSeal();
    burstConfetti();
    const pro: ProState = {
      unlocked: true,
      licenseKey: licenseKey.trim(),
      activatedAt: Date.now(),
    };
    setState((prev) => ({ ...prev, pro }));
  }, []);

  const restoreSnapshot = useCallback((snapshot: BentoStateSnapshot) => {
    soundEngine.playPack();
    setUndoEntry({ label: 'Backup restored', snapshot: stateRef.current });
    setState(performRollover(snapshot));
  }, []);

  const undoLast = useCallback(() => {
    setUndoEntry((entry) => {
      if (!entry) return null;
      soundEngine.playPack();
      setState(entry.snapshot);
      return null;
    });
  }, []);

  const clearUndo = useCallback(() => {
    setUndoEntry(null);
  }, []);

  const applyRemoteSnapshot = useCallback((snapshot: BentoStateSnapshot) => {
    rawSetState(performRollover(snapshot));
  }, []);

  // Daily & Scheduled Routines / Reminders
  const addRoutine = useCallback(
    (
      title: string,
      minutes: BlockSize,
      flavor: BlockFlavor,
      schedule?: Pick<
        RoutineItem,
        'recurrence' | 'weekdays' | 'dayOfMonth' | 'targetDate' | 'reminderTime'
      >
    ): { ok: boolean; packedToday: boolean; scheduledForLater: boolean } => {
      const clean = title.trim();
      if (!clean) return { ok: false, packedToday: false, scheduledForLater: false };

      const routine: RoutineItem = {
        id: uid(),
        title: clean,
        minutes,
        flavor,
        enabled: true,
        createdAt: Date.now(),
        recurrence: schedule?.recurrence ?? 'daily',
        weekdays: schedule?.weekdays,
        dayOfMonth: schedule?.dayOfMonth,
        targetDate: schedule?.targetDate,
        reminderTime: schedule?.reminderTime,
      };

      const matchesToday = doesRoutineMatchDate(routine, todayKey);
      const curDay = stateRef.current.days[todayKey];
      const cap = curDay?.capacityMinutes ?? stateRef.current.settings.defaultCapacity;
      const used = (curDay?.blocks ?? []).reduce((s, b) => s + b.minutes, 0);
      const canPackToday = matchesToday && used + minutes <= cap;

      if (canPackToday) soundEngine.playPack();
      else soundEngine.playTap();

      setState((prev) => {
        const day = prev.days[todayKey] ?? {
          date: todayKey,
          capacityMinutes: prev.settings.defaultCapacity,
          blocks: [],
          routinesApplied: true,
        };
        const dayUsed = day.blocks.reduce((s, b) => s + b.minutes, 0);
        const fits = matchesToday && dayUsed + minutes <= day.capacityMinutes;
        const nextBlocks = fits
          ? [
              ...day.blocks,
              {
                id: uid(),
                title: clean,
                minutes,
                flavor,
                sealed: false,
                createdAt: Date.now(),
                bouncedCount: 0,
                routineId: routine.id,
              },
            ]
          : day.blocks;

        return {
          ...prev,
          routines: [...(prev.routines ?? []), routine],
          days: {
            ...prev.days,
            [todayKey]: {
              ...day,
              blocks: nextBlocks,
              routinesApplied: true,
            },
          },
        };
      });

      return { ok: true, packedToday: canPackToday, scheduledForLater: !matchesToday };
    },
    [todayKey]
  );

  const toggleRoutine = useCallback((routineId: string) => {
    soundEngine.playTap();
    setState((prev) => ({
      ...prev,
      routines: (prev.routines ?? []).map((r) =>
        r.id === routineId ? { ...r, enabled: !r.enabled } : r
      ),
    }));
  }, []);

  const updateRoutine = useCallback(
    (
      routineId: string,
      patch: Partial<
        Pick<
          RoutineItem,
          | 'title'
          | 'minutes'
          | 'flavor'
          | 'recurrence'
          | 'weekdays'
          | 'dayOfMonth'
          | 'targetDate'
          | 'reminderTime'
        >
      >
    ) => {
      soundEngine.playTap();
      setState((prev) => {
        const nextRoutines = (prev.routines ?? []).map((r) =>
          r.id === routineId
            ? {
                ...r,
                ...patch,
                title: patch.title !== undefined ? patch.title.trim() || r.title : r.title,
              }
            : r
        );
        const day = prev.days[todayKey];
        if (!day) return { ...prev, routines: nextRoutines };

        const nextBlocks = day.blocks.map((b) => {
          if (b.routineId !== routineId || b.sealed) return b;
          const nextTitle =
            patch.title !== undefined ? patch.title.trim() || b.title : b.title;
          const nextFlavor = patch.flavor ?? b.flavor;
          let nextMinutes = b.minutes;
          if (patch.minutes !== undefined && patch.minutes !== b.minutes) {
            const otherUsed = day.blocks
              .filter((x) => x.id !== b.id)
              .reduce((s, x) => s + x.minutes, 0);
            if (otherUsed + patch.minutes <= day.capacityMinutes) {
              nextMinutes = patch.minutes;
            }
          }
          return { ...b, title: nextTitle, flavor: nextFlavor, minutes: nextMinutes };
        });

        return {
          ...prev,
          routines: nextRoutines,
          days: {
            ...prev.days,
            [todayKey]: { ...day, blocks: nextBlocks },
          },
        };
      });
    },
    [todayKey]
  );

  const deleteRoutine = useCallback((routineId: string) => {
    soundEngine.playTap();
    const prevSnap = stateRef.current;
    const target = (prevSnap.routines ?? []).find((r) => r.id === routineId);
    if (target) {
      setUndoEntry({ label: `Deleted routine "${target.title}"`, snapshot: prevSnap });
    }
    setState((prev) => ({
      ...prev,
      deletedIds: markDeleted(prev.deletedIds, routineId),
      routines: (prev.routines ?? []).filter((r) => r.id !== routineId),
    }));
  }, []);

  const packRoutineToToday = useCallback(
    (routineId: string): CapacityResult => {
      const routine = (stateRef.current.routines ?? []).find((r) => r.id === routineId);
      if (!routine) return { ok: false };

      const curDay = stateRef.current.days[todayKey];
      const cap = curDay?.capacityMinutes ?? stateRef.current.settings.defaultCapacity;
      const used = (curDay?.blocks ?? []).reduce((s, b) => s + b.minutes, 0);

      if (used + routine.minutes > cap) {
        soundEngine.playShake();
        return { ok: false, reason: 'full' };
      }

      soundEngine.playPack();
      setState((prev) => {
        const day = prev.days[todayKey] ?? {
          date: todayKey,
          capacityMinutes: prev.settings.defaultCapacity,
          blocks: [],
          routinesApplied: true,
        };
        const alreadyInToday = day.blocks.some((b) => b.routineId === routine.id);
        if (alreadyInToday) return prev;
        return {
          ...prev,
          days: {
            ...prev.days,
            [todayKey]: {
              ...day,
              blocks: [
                ...day.blocks,
                {
                  id: uid(),
                  title: routine.title,
                  minutes: routine.minutes,
                  flavor: routine.flavor,
                  sealed: false,
                  createdAt: Date.now(),
                  bouncedCount: 0,
                  routineId: routine.id,
                },
              ],
            },
          },
        };
      });
      return { ok: true };
    },
    [todayKey]
  );

  const reorderRoutines = useCallback((fromId: string, toId: string) => {
    if (fromId === toId) return;
    soundEngine.playTap();
    setState((prev) => {
      const list = prev.routines ?? [];
      const fromIdx = list.findIndex((r) => r.id === fromId);
      const toIdx = list.findIndex((r) => r.id === toId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...list];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, routines: next };
    });
  }, []);

  const moveRoutineStep = useCallback((routineId: string, delta: -1 | 1) => {
    soundEngine.playTap();
    setState((prev) => {
      const list = prev.routines ?? [];
      const idx = list.findIndex((r) => r.id === routineId);
      const targetIdx = idx + delta;
      if (idx === -1 || targetIdx < 0 || targetIdx >= list.length) return prev;
      const next = [...list];
      [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
      return { ...prev, routines: next };
    });
  }, []);

  // Midday Re-pack: keep sealed blocks, move unsealed blocks to Tomorrow's Pantry
  const repackDay = useCallback(() => {
    const prevSnap = stateRef.current;
    const day = prevSnap.days[todayKey];
    if (!day) return 0;
    const unsealed = day.blocks.filter((b) => !b.sealed);
    if (unsealed.length === 0) return 0;

    soundEngine.playWhoosh();
    setUndoEntry({
      label: `Moved ${unsealed.length} unsealed block${unsealed.length === 1 ? '' : 's'} to Pantry`,
      snapshot: prevSnap,
    });

    setState((prev) => {
      const cur = prev.days[todayKey];
      if (!cur) return prev;
      const sealedOnly = cur.blocks.filter((b) => b.sealed);
      const moved: PantryItem[] = cur.blocks
        .filter((b) => !b.sealed)
        .map((b) => ({
          id: uid(),
          title: b.title,
          minutes: b.minutes,
          flavor: b.flavor,
          bouncedCount: b.bouncedCount,
          createdAt: b.createdAt,
        }));
      return {
        ...prev,
        activeTimer:
          prev.activeTimer && sealedOnly.some((b) => b.id === prev.activeTimer?.blockId)
            ? prev.activeTimer
            : null,
        pantry: [...moved, ...prev.pantry],
        days: {
          ...prev.days,
          [todayKey]: { ...cur, blocks: sealedOnly },
        },
      };
    });
    return unsealed.length;
  }, [todayKey]);

  const startProTrial = useCallback(() => {
    if (stateRef.current.pro.unlocked || stateRef.current.pro.trialStartedAt) return;
    soundEngine.playSeal();
    burstConfetti();
    setState((prev) => ({
      ...prev,
      pro: { ...prev.pro, trialStartedAt: Date.now() },
    }));
  }, []);

  const autoPackFromPantry = useCallback((): number => {
    const prevSnap = stateRef.current;
    const day = prevSnap.days[todayKey] ?? {
      date: todayKey,
      capacityMinutes: prevSnap.settings.defaultCapacity,
      blocks: [],
    };
    let used = day.blocks.reduce((s, b) => s + b.minutes, 0);
    const remaining = day.capacityMinutes - used;
    if (remaining < 15 || prevSnap.pantry.length === 0) return 0;

    // Prioritize higher bouncedCount first, then older items
    const sorted = [...prevSnap.pantry].sort((a, b) => b.bouncedCount - a.bouncedCount);
    const packedIds = new Set<string>();
    const newBlocks: BentoBlock[] = [];

    for (const item of sorted) {
      if (used + item.minutes <= day.capacityMinutes) {
        used += item.minutes;
        packedIds.add(item.id);
        newBlocks.push({
          id: uid(),
          title: item.title,
          minutes: item.minutes,
          flavor: item.flavor,
          sealed: false,
          createdAt: item.createdAt,
          bouncedCount: item.bouncedCount,
          project: item.project,
        });
      }
    }

    if (newBlocks.length === 0) return 0;
    soundEngine.playPack();
    setUndoEntry({
      label: `Auto-packed ${newBlocks.length} block${newBlocks.length === 1 ? '' : 's'}`,
      snapshot: prevSnap,
    });

    setState((prev) => {
      const curDay = prev.days[todayKey] ?? {
        date: todayKey,
        capacityMinutes: prev.settings.defaultCapacity,
        blocks: [],
      };
      return {
        ...prev,
        pantry: prev.pantry.filter((p) => !packedIds.has(p.id)),
        days: {
          ...prev.days,
          [todayKey]: {
            ...curDay,
            blocks: [...curDay.blocks, ...newBlocks],
          },
        },
      };
    });

    return newBlocks.length;
  }, [todayKey]);

  const importBulkBlocks = useCallback(
    (
      items: Array<{ title: string; minutes: BlockSize; flavor: BlockFlavor; project?: string }>,
      target: 'today' | 'pantry' = 'today'
    ): { packed: number; pantried: number } => {
      if (items.length === 0) return { packed: 0, pantried: 0 };
      const prevSnap = stateRef.current;
      const day = prevSnap.days[todayKey] ?? {
        date: todayKey,
        capacityMinutes: prevSnap.settings.defaultCapacity,
        blocks: [],
      };

      let used = day.blocks.reduce((s, b) => s + b.minutes, 0);
      const todayAdded: BentoBlock[] = [];
      const pantryAdded: PantryItem[] = [];

      for (const it of items) {
        const clean = it.title.trim();
        if (!clean) continue;
        if (target === 'today' && used + it.minutes <= day.capacityMinutes) {
          used += it.minutes;
          todayAdded.push({
            id: uid(),
            title: clean,
            minutes: it.minutes,
            flavor: it.flavor,
            sealed: false,
            createdAt: Date.now(),
            bouncedCount: 0,
            project: it.project,
          });
        } else {
          pantryAdded.push({
            id: uid(),
            title: clean,
            minutes: it.minutes,
            flavor: it.flavor,
            bouncedCount: 0,
            createdAt: Date.now(),
            project: it.project,
          });
        }
      }

      if (todayAdded.length === 0 && pantryAdded.length === 0) {
        return { packed: 0, pantried: 0 };
      }

      soundEngine.playPack();
      setUndoEntry({
        label: `Imported ${todayAdded.length + pantryAdded.length} tasks`,
        snapshot: prevSnap,
      });

      setState((prev) => {
        const curDay = prev.days[todayKey] ?? {
          date: todayKey,
          capacityMinutes: prev.settings.defaultCapacity,
          blocks: [],
        };
        return {
          ...prev,
          pantry: pantryAdded.length > 0 ? [...pantryAdded, ...prev.pantry] : prev.pantry,
          days: {
            ...prev.days,
            [todayKey]: {
              ...curDay,
              blocks: [...curDay.blocks, ...todayAdded],
            },
          },
        };
      });

      return { packed: todayAdded.length, pantried: pantryAdded.length };
    },
    [todayKey]
  );

  const resetAllLocalData = useCallback(() => {
    soundEngine.playTap();
    setUndoEntry({ label: 'Reset local Bento data', snapshot: stateRef.current });
    setState(createDefaultSnapshot());
  }, []);

  return {
    hydrated,
    state,
    stateRef,
    undoEntry,
    undoLast,
    clearUndo,
    routines: state.routines ?? [],
    todayKey,
    todayBox,
    packedMinutes,
    sealedMinutes,
    timerRemainingSeconds,
    stats,
    setCapacity,
    addBlock,
    addToPantry,
    toggleSealBlock,
    updateBlock,
    deleteBlock,
    sendToPantry,
    packFromPantry,
    deletePantryItem,
    splitPantryItem,
    reorderBlocks,
    moveBlockStep,
    startTimer,
    pauseTimer,
    resumeTimer,
    extendTimer,
    stopTimer,
    loadSampleBento,
    applyTemplate,
    saveTodayAsTemplate,
    deleteTemplate,
    updateSettings,
    setTheme,
    activateRestShield,
    unlockPro,
    startProTrial,
    autoPackFromPantry,
    importBulkBlocks,
    restoreSnapshot,
    applyRemoteSnapshot,
    addRoutine,
    toggleRoutine,
    updateRoutine,
    deleteRoutine,
    packRoutineToToday,
    reorderRoutines,
    moveRoutineStep,
    repackDay,
    resetAllLocalData,
  };
}
