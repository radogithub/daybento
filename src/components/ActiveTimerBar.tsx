import React, { useEffect, useState } from 'react';
import { ArchiveRestore, Check, Maximize2, Minimize2, Pause, Play, Plus, X } from 'lucide-react';
import { ActiveTimer, BentoBlock, FLAVOR_META } from '../types/bento';
import { formatClock } from '../utils/time';

interface ActiveTimerBarProps {
  timer: ActiveTimer;
  block: BentoBlock;
  remainingSeconds: number;
  onPause: () => void;
  onResume: () => void;
  onExtend: (mins: number) => void;
  onSeal: (blockId: string) => void;
  onStop: () => void;
  onParkThought: (title: string) => void;
}

export const ActiveTimerBar: React.FC<ActiveTimerBarProps> = ({
  timer,
  block,
  remainingSeconds,
  onPause,
  onResume,
  onExtend,
  onSeal,
  onStop,
  onParkThought,
}) => {
  const [zenOpen, setZenOpen] = useState(false);
  const [thought, setThought] = useState('');
  const [parkedNote, setParkedNote] = useState(false);
  const isPaused = timer.pausedRemainingSeconds !== null;

  // Screen Wake Lock while Zen Focus is open and running
  useEffect(() => {
    if (!zenOpen || isPaused) return;
    let sentinel: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock?.request) {
      nav.wakeLock
        .request('screen')
        .then((s) => {
          sentinel = s;
        })
        .catch(() => {});
    }
    return () => {
      void sentinel?.release().catch(() => {});
    };
  }, [zenOpen, isPaused]);

  // Keyboard shortcuts in Zen mode (Escape to exit)
  useEffect(() => {
    if (!zenOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZenOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zenOpen]);

  const handleParkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = thought.trim();
    if (!clean) return;
    onParkThought(clean);
    setThought('');
    setParkedNote(true);
    window.setTimeout(() => setParkedNote(false), 2000);
  };
  const flavor = FLAVOR_META[block.flavor];
  const progress = Math.min(
    1,
    Math.max(0, 1 - remainingSeconds / Math.max(1, timer.totalSeconds))
  );

  return (
    <>
      {/* Sticky Compact Focus Strip */}
      <div
        className="rounded-2xl border p-3 shadow-md animate-bento-pop"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: flavor.color,
          boxShadow: `0 6px 24px -8px ${flavor.color}40`,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base"
              style={{ backgroundColor: flavor.softBg }}
            >
              {flavor.emoji}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold uppercase tracking-wider" style={{ color: flavor.color }}>
                {isPaused ? 'Paused' : 'Focusing Now'}
              </p>
              <p className="truncate text-sm font-bold">{block.title}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-mono text-lg font-extrabold tabular-nums px-1.5">
              {formatClock(remainingSeconds)}
            </span>

            <button
              type="button"
              onClick={isPaused ? onResume : onPause}
              className="flex h-8 w-8 items-center justify-center rounded-xl transition active:scale-95"
              style={{ backgroundColor: 'var(--surface-2)' }}
              aria-label={isPaused ? 'Resume timer' : 'Pause timer'}
              title={isPaused ? 'Resume' : 'Pause'}
            >
              {isPaused ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => onExtend(5)}
              className="hidden sm:inline-flex items-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-bold transition active:scale-95"
              style={{ backgroundColor: 'var(--surface-2)' }}
              title="Add 5 minutes"
            >
              <Plus className="h-3 w-3" />
              5m
            </button>

            <button
              type="button"
              onClick={() => onSeal(block.id)}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-500 active:scale-95"
              title="Complete and seal block"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Seal</span>
            </button>

            <button
              type="button"
              onClick={() => setZenOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-xl transition active:scale-95"
              style={{ backgroundColor: 'var(--surface-2)' }}
              aria-label="Open Zen Focus mode"
              title="Zen Focus mode"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onStop}
              className="flex h-8 w-8 items-center justify-center rounded-xl opacity-60 hover:opacity-100"
              aria-label="Stop timer"
              title="Exit focus"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Thin Live Progress Bar */}
        <div
          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--surface-2)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${progress * 100}%`, backgroundColor: flavor.color }}
          />
        </div>
      </div>

      {/* Full-Screen Zen Focus Overlay */}
      {zenOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-between p-6 text-center animate-bento-pop"
          style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
        >
          <div className="flex w-full max-w-lg items-center justify-between">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
              style={{ backgroundColor: flavor.softBg, color: flavor.color }}
            >
              {flavor.emoji} {flavor.label}
            </span>
            <button
              type="button"
              onClick={() => setZenOpen(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <Minimize2 className="h-3.5 w-3.5" />
              Exit Zen
            </button>
          </div>

          <div className="flex flex-col items-center">
            {/* SVG Progress Ring */}
            <div className="relative flex h-64 w-64 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="6"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke={flavor.color}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 52}
                  strokeDashoffset={2 * Math.PI * 52 * (1 - progress)}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center px-6">
                <span className="font-mono text-5xl font-black tracking-tight tabular-nums">
                  {formatClock(remainingSeconds)}
                </span>
                <span className="mt-2 text-xs font-semibold uppercase tracking-widest opacity-60">
                  {isPaused ? 'Paused' : 'In Flow'}
                </span>
              </div>
            </div>

            <h2 className="mt-6 max-w-md break-words text-xl font-bold leading-snug">{block.title}</h2>
            <p className="mt-2 max-w-xs text-[11px]" style={{ color: 'var(--text-muted)' }}>
              +5m adds session time without changing your planned box capacity.
            </p>

            {/* Distraction Capture ("Park a thought") */}
            <form onSubmit={handleParkSubmit} className="mt-5 flex w-full max-w-sm items-center gap-1.5">
              <input
                type="text"
                value={thought}
                onChange={(e) => setThought(e.target.value)}
                maxLength={100}
                placeholder="Park a distracting thought to Pantry…"
                className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              />
              <button
                type="submit"
                disabled={!thought.trim()}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold transition active:scale-95 disabled:opacity-40"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                title="Save to Tomorrow’s Pantry without leaving focus"
              >
                <ArchiveRestore className="h-3.5 w-3.5" />
                <span>{parkedNote ? 'Parked!' : 'Park'}</span>
              </button>
            </form>
          </div>

          <div className="flex items-center gap-3 pb-safe">
            <button
              type="button"
              onClick={isPaused ? onResume : onPause}
              className="inline-flex items-center gap-2 rounded-2xl border px-5 py-3 text-sm font-bold transition active:scale-95"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              {isPaused ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4" />}
              {isPaused ? 'Resume' : 'Pause'}
            </button>

            <button
              type="button"
              onClick={() => onExtend(5)}
              className="rounded-2xl border px-4 py-3 text-sm font-bold transition active:scale-95"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              +5m
            </button>

            <button
              type="button"
              onClick={() => {
                setZenOpen(false);
                onSeal(block.id);
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-emerald-500 active:scale-95"
            >
              <Check className="h-4 w-4" />
              Seal Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
