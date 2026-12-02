import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { BentoBlock as BentoBlockType, CapacityPreset } from '../types/bento';
import { BentoBlock } from './BentoBlock';
import { formatMinutes } from '../utils/time';

interface BentoTrayProps {
  blocks: BentoBlockType[];
  capacityMinutes: CapacityPreset;
  packedMinutes: number;
  activeBlockId: string | null;
  onStartFocus: (id: string) => void;
  onToggleSeal: (id: string, origin?: { x: number; y: number }) => void;
  onSendToPantry: (id: string) => void;
  onDelete: (id: string) => void;
  onUpdate: (
    id: string,
    patch: Partial<Pick<BentoBlockType, 'title' | 'minutes' | 'flavor'>>
  ) => { ok: boolean };
  onMoveStep: (id: string, delta: -1 | 1) => void;
  onReorder: (fromId: string, toId: string) => void;
  onLoadSample: () => void;
}

export const BentoTray: React.FC<BentoTrayProps> = ({
  blocks,
  capacityMinutes,
  packedMinutes,
  activeBlockId,
  onStartFocus,
  onToggleSeal,
  onSendToPantry,
  onDelete,
  onUpdate,
  onMoveStep,
  onReorder,
  onLoadSample,
}) => {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const remaining = Math.max(0, capacityMinutes - packedMinutes);

  if (blocks.length === 0) {
    return (
      <div
        className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-12 text-center"
        style={{ backgroundColor: 'var(--tray-bg)', borderColor: 'var(--border)' }}
      >
        <div className="text-4xl">🍱</div>
        <h2 className="mt-3 text-base font-bold">Your {formatMinutes(capacityMinutes)} Bento is empty</h2>
        <p className="mt-1 max-w-sm text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Pack only what actually fits today. Pick a block size below and drop your first priority
          into the tray.
        </p>
        <button
          type="button"
          onClick={onLoadSample}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold shadow-sm transition active:scale-95"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          Try Sample Bento
        </button>
      </div>
    );
  }

  return (
    <div
      className="rounded-3xl border p-3 sm:p-4 shadow-inner"
      style={{ backgroundColor: 'var(--tray-bg)', borderColor: 'var(--border)' }}
    >
      <div className="grid grid-cols-12 gap-2.5 sm:gap-3">
        {blocks.map((block, index) => (
          <BentoBlock
            key={block.id}
            block={block}
            isActiveTimer={activeBlockId === block.id}
            isFirst={index === 0}
            isLast={index === blocks.length - 1}
            onStartFocus={onStartFocus}
            onToggleSeal={onToggleSeal}
            onSendToPantry={onSendToPantry}
            onDelete={onDelete}
            onUpdate={onUpdate}
            onMoveStep={onMoveStep}
            onDragStart={setDraggingId}
            onDropOn={(targetId) => {
              if (draggingId) {
                onReorder(draggingId, targetId);
                setDraggingId(null);
              }
            }}
          />
        ))}

        {/* Remaining Breathing Room Compartment */}
        {remaining > 0 && (
          <div
            className="col-span-12 sm:col-span-4 flex min-h-[84px] flex-col items-center justify-center rounded-2xl border-2 border-dashed px-3 py-3 text-center"
            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
          >
            <span className="text-xs font-bold">{formatMinutes(remaining)} Open</span>
            <span className="mt-0.5 text-[11px] opacity-75">Space left in box</span>
          </div>
        )}
      </div>
    </div>
  );
};
