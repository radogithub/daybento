import React from 'react';
import { BentoBlock, CapacityPreset, FLAVOR_META } from '../types/bento';
import { formatMinutes } from '../utils/time';

interface CapacityMeterProps {
  blocks: BentoBlock[];
  capacityMinutes: CapacityPreset;
  packedMinutes: number;
  sealedMinutes: number;
  overflowShake: boolean;
}

export const CapacityMeter: React.FC<CapacityMeterProps> = ({
  blocks,
  capacityMinutes,
  packedMinutes,
  sealedMinutes,
  overflowShake,
}) => {
  const remaining = Math.max(0, capacityMinutes - packedMinutes);
  const pct = Math.min(100, Math.round((packedMinutes / capacityMinutes) * 100));

  return (
    <section
      className={`rounded-2xl border p-3.5 shadow-sm transition ${
        overflowShake ? 'animate-bento-shake ring-2 ring-rose-500/50' : ''
      }`}
      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm">
            {formatMinutes(packedMinutes)}{' '}
            <span className="font-normal" style={{ color: 'var(--text-muted)' }}>
              / {formatMinutes(capacityMinutes)} packed
            </span>
          </span>
          {sealedMinutes > 0 && (
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              {formatMinutes(sealedMinutes)} sealed
            </span>
          )}
        </div>
        <span className="font-medium" style={{ color: 'var(--text-muted)' }}>
          {remaining > 0 ? `${formatMinutes(remaining)} breathing room` : 'Box packed full ✨'}
        </span>
      </div>

      {/* Segmented Bento Bar */}
      <div
        className="mt-2.5 flex h-3.5 w-full overflow-hidden rounded-full border p-0.5"
        style={{ backgroundColor: 'var(--tray-bg)', borderColor: 'var(--border)' }}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Daily Bento capacity"
      >
        {blocks.map((block) => {
          const widthPct = (block.minutes / capacityMinutes) * 100;
          const flavor = FLAVOR_META[block.flavor];
          return (
            <div
              key={block.id}
              title={`${block.title} (${block.minutes}m)`}
              className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
              style={{
                width: `${widthPct}%`,
                backgroundColor: flavor.color,
                opacity: block.sealed ? 1 : 0.72,
                borderRight: '1px solid var(--surface)',
              }}
            />
          );
        })}
      </div>
    </section>
  );
};
