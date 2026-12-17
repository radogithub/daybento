import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  BLOCK_SIZE_META,
  BlockFlavor,
  BlockSize,
  FLAVOR_META,
  RoutineItem,
} from '../types/bento';
import { formatMinutes } from '../utils/time';

interface RoutinesViewProps {
  routines: RoutineItem[];
  todayRoutineIds: Set<string>;
  onAddRoutine: (
    title: string,
    minutes: BlockSize,
    flavor: BlockFlavor
  ) => { ok: boolean; packedToday: boolean };
  onToggleRoutine: (id: string) => void;
  onDeleteRoutine: (id: string) => void;
  onPackToToday: (id: string) => { ok: boolean; reason?: 'full' };
  onNotify: (msg: string) => void;
}

const SIZES: BlockSize[] = [15, 30, 60, 90];
const FLAVORS: BlockFlavor[] = ['deep', 'admin', 'creative', 'recharge'];

const STARTER_ROUTINES: Array<{ title: string; minutes: BlockSize; flavor: BlockFlavor }> = [
  { title: 'Check emails & messages', minutes: 15, flavor: 'admin' },
  { title: 'Gym / Workout', minutes: 60, flavor: 'recharge' },
  { title: 'Meditation & breathwork', minutes: 15, flavor: 'recharge' },
  { title: 'Focused reading', minutes: 30, flavor: 'deep' },
];

export const RoutinesView: React.FC<RoutinesViewProps> = ({
  routines,
  todayRoutineIds,
  onAddRoutine,
  onToggleRoutine,
  onDeleteRoutine,
  onPackToToday,
  onNotify,
}) => {
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState<BlockSize>(30);
  const [flavor, setFlavor] = useState<BlockFlavor>('admin');

  const activeRoutines = routines.filter((r) => r.enabled);
  const totalDailyMinutes = activeRoutines.reduce((sum, r) => sum + r.minutes, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const res = onAddRoutine(title, minutes, flavor);
    if (res.ok) {
      setTitle('');
      onNotify(
        res.packedToday
          ? 'Added to Routines & packed into Today’s Bento!'
          : 'Added to Routines! Today’s Bento is full — it will auto-pack tomorrow.'
      );
    }
  };

  const handleQuickStarter = (item: {
    title: string;
    minutes: BlockSize;
    flavor: BlockFlavor;
  }) => {
    const res = onAddRoutine(item.title, item.minutes, item.flavor);
    if (res.ok) {
      onNotify(
        res.packedToday
          ? `"${item.title}" added to Routines & Today’s Bento!`
          : `"${item.title}" added to Routines!`
      );
    }
  };

  const handlePack = (id: string) => {
    const res = onPackToToday(id);
    if (res.ok) {
      onNotify('Packed into Today’s Bento!');
    } else if (res.reason === 'full') {
      onNotify('Today’s Bento is full — expand your box capacity to pack it.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-base font-bold flex items-center gap-1.5">
            <Repeat className="h-4 w-4" />
            Daily Routines
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Define your everyday tasks once. Enabled routines are automatically packed into
            Today’s Bento each day.
          </p>
        </div>
        {routines.length > 0 && (
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-bold"
            style={{ backgroundColor: 'var(--surface-2)' }}
          >
            {activeRoutines.length} active • {formatMinutes(totalDailyMinutes)}/day
          </span>
        )}
      </div>

      {/* Add Routine Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border p-4 shadow-sm space-y-3"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a daily routine (e.g. Check emails, Gym, Meditation)..."
            maxLength={80}
            className="flex-1 rounded-2xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2"
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold transition active:scale-95 disabled:opacity-40"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <Plus className="h-4 w-4" />
            Add Routine
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Duration Pills */}
          <div className="flex items-center gap-1">
            {SIZES.map((sz) => {
              const active = minutes === sz;
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setMinutes(sz)}
                  className="rounded-xl border px-2.5 py-1 text-xs font-bold transition"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--surface-2)',
                    color: active ? 'var(--accent-text)' : 'var(--text-muted)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  {BLOCK_SIZE_META[sz].label}
                </button>
              );
            })}
          </div>

          {/* Flavor Pills */}
          <div className="flex flex-wrap items-center gap-1">
            {FLAVORS.map((fl) => {
              const meta = FLAVOR_META[fl];
              const active = flavor === fl;
              return (
                <button
                  key={fl}
                  type="button"
                  onClick={() => setFlavor(fl)}
                  className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-semibold transition"
                  style={{
                    backgroundColor: active ? meta.softBg : 'var(--surface-2)',
                    borderColor: active ? meta.color : 'var(--border)',
                    color: active ? meta.color : 'var(--text-muted)',
                  }}
                >
                  <span>{meta.emoji}</span>
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </form>

      {/* Starter Suggestions when empty */}
      {routines.length === 0 && (
        <div
          className="rounded-2xl border border-dashed p-4 space-y-3"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          <p className="inline-flex items-center gap-1.5 text-xs font-bold">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Quick-add common daily routines:
          </p>
          <div className="flex flex-wrap gap-2">
            {STARTER_ROUTINES.map((item) => {
              const meta = FLAVOR_META[item.flavor];
              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => handleQuickStarter(item)}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:opacity-85 active:scale-95"
                  style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                >
                  <span>{meta.emoji}</span>
                  <span>{item.title}</span>
                  <span style={{ color: 'var(--text-muted)' }}>({item.minutes}m)</span>
                  <Plus className="h-3 w-3 opacity-70" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Routines List */}
      {routines.length > 0 && (
        <div className="space-y-2">
          {routines.map((item) => {
            const meta = FLAVOR_META[item.flavor];
            const inToday = todayRoutineIds.has(item.id);
            return (
              <div
                key={item.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 shadow-sm transition ${
                  item.enabled ? '' : 'opacity-60'
                }`}
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm"
                    style={{ backgroundColor: meta.softBg }}
                  >
                    {meta.emoji}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{item.title}</p>
                    <div
                      className="flex items-center gap-2 text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <span>{BLOCK_SIZE_META[item.minutes].label}</span>
                      <span>•</span>
                      <span>{meta.label}</span>
                      <span>•</span>
                      <span>{item.enabled ? 'Auto-daily' : 'Paused'}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {inToday ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400"
                      style={{ backgroundColor: 'var(--surface-2)' }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      In Today
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePack(item.id)}
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition active:scale-95"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                    >
                      <ArrowRight className="h-3 w-3" />
                      Pack Today
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onToggleRoutine(item.id)}
                    className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition hover:opacity-80"
                    style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                    title={item.enabled ? 'Pause daily auto-add' : 'Resume daily auto-add'}
                  >
                    {item.enabled ? (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Pause</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-3.5 w-3.5 text-emerald-500" />
                        <span className="hidden sm:inline">Enable</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteRoutine(item.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border transition hover:text-rose-500"
                    style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                    title="Delete routine"
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
