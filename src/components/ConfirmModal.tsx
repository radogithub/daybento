import React from 'react';
import { AlertTriangle, ArchiveRestore, Layers, RefreshCw, X } from 'lucide-react';
import { CapacityPreset, MealTemplate } from '../types/bento';
import { formatMinutes } from '../utils/time';

interface TemplateConfirmProps {
  template: MealTemplate | null;
  todayBlockCount: number;
  todaySealedCount: number;
  todayCapacity: number;
  todayPackedMinutes: number;
  onReplace: () => void;
  onAppend: (sendOverflowToPantry: boolean) => void;
  onCancel: () => void;
}

export const TemplateConfirmModal: React.FC<TemplateConfirmProps> = ({
  template,
  todayBlockCount,
  todaySealedCount,
  todayCapacity,
  todayPackedMinutes,
  onReplace,
  onAppend,
  onCancel,
}) => {
  if (!template) return null;

  const remaining = Math.max(0, todayCapacity - todayPackedMinutes);
  let used = 0;
  let fitCount = 0;
  let overflowCount = 0;
  let overflowMinutes = 0;
  for (const b of template.blocks) {
    if (used + b.minutes <= remaining) {
      used += b.minutes;
      fitCount++;
    } else {
      overflowCount++;
      overflowMinutes += b.minutes;
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tpl-confirm-title"
    >
      <div
        className="relative w-full max-w-md rounded-3xl border p-5 shadow-2xl animate-bento-pop"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <button
          type="button"
          onClick={onCancel}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl opacity-70 hover:opacity-100"
          aria-label="Cancel template load"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3 pr-8">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 id="tpl-confirm-title" className="text-base font-extrabold">
              Replace today’s {todayBlockCount} block{todayBlockCount === 1 ? '' : 's'}
              {todaySealedCount > 0 ? ` (${todaySealedCount} sealed)` : ''}?
            </h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              You’re loading <strong>{template.name}</strong>.
              {todaySealedCount > 0
                ? ' Your sealed blocks and streak history stay preserved in Journal either way.'
                : ' Choose whether to replace Today or append what fits.'}
            </p>
          </div>
        </div>

        {overflowCount > 0 && (
          <div
            className="mt-4 rounded-2xl border p-3 text-xs leading-relaxed"
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
          >
            <strong>Appending note:</strong> {formatMinutes(remaining)} open in today’s box —{' '}
            {fitCount > 0
              ? `${fitCount} block${fitCount === 1 ? '' : 's'} fit, and `
              : 'none fit directly; '}
            <strong>
              {overflowCount} block{overflowCount === 1 ? '' : 's'} ({formatMinutes(overflowMinutes)})
            </strong>{' '}
            would exceed capacity and can go to Tomorrow’s Pantry.
          </div>
        )}

        <div className="mt-5 space-y-2">
          <button
            type="button"
            onClick={onReplace}
            className="flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-bold transition active:scale-95"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Replace Today (with Undo)
          </button>

          {overflowCount === 0 ? (
            <button
              type="button"
              onClick={() => onAppend(false)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border py-2.5 text-xs font-bold transition active:scale-95"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
            >
              <Layers className="h-3.5 w-3.5" />
              Append to Today ({fitCount} blocks fit)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onAppend(true)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border py-2.5 text-xs font-bold transition active:scale-95"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
            >
              <ArchiveRestore className="h-3.5 w-3.5" />
              {fitCount > 0
                ? `Append ${fitCount} & Send ${overflowCount} to Pantry`
                : `Send All ${overflowCount} Blocks to Pantry`}
            </button>
          )}

          <button
            type="button"
            onClick={onCancel}
            className="w-full rounded-2xl py-2 text-xs font-semibold opacity-75 hover:opacity-100"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

interface ShrinkConfirmProps {
  targetCapacity: CapacityPreset | null;
  excessCount: number;
  excessMinutes: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ShrinkCapacityModal: React.FC<ShrinkConfirmProps> = ({
  targetCapacity,
  excessCount,
  excessMinutes,
  onConfirm,
  onCancel,
}) => {
  if (!targetCapacity) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shrink-confirm-title"
    >
      <div
        className="relative w-full max-w-sm rounded-3xl border p-5 shadow-2xl animate-bento-pop"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <h2 id="shrink-confirm-title" className="text-base font-extrabold">
          Shrink box to {formatMinutes(targetCapacity)}?
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {excessCount > 0 ? (
            <>
              <strong>
                {excessCount} unsealed block{excessCount === 1 ? '' : 's'} ({formatMinutes(excessMinutes)})
              </strong>{' '}
              exceed the smaller box and will move safely to <strong>Tomorrow’s Pantry</strong>.
              Sealed blocks stay in Today.
            </>
          ) : (
            'Your sealed blocks already exceed this capacity. Only unsealed blocks can move to Pantry.'
          )}
        </p>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-2xl border py-2.5 text-xs font-bold"
            style={{ borderColor: 'var(--border)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 rounded-2xl py-2.5 text-xs font-bold transition active:scale-95"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            Move Excess & Shrink
          </button>
        </div>
      </div>
    </div>
  );
};
