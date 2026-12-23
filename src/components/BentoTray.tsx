import React, { useState } from 'react';
import { ArchiveRestore, Sparkles, Wand2 } from 'lucide-react';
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
    patch: Partial<Pick<BentoBlockType, 'title' | 'minutes' | 'flavor' | 'project'>>
  ) => { ok: boolean };
  onMoveStep: (id: string, delta: -1 | 1) => void;
  onReorder: (fromId: string, toId: string) => void;
  onLoadSample: () => void;
  onRepackDay: () => void;
  hasPantryItems: boolean;
  onAutoPack: () => void;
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
  onRepackDay,
  hasPantryItems,
  onAutoPack,
}) => {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const remaining = Math.max(0, capacityMinutes - packedMinutes);

  if (blocks.length === 0) {
    return (
      <div
        className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed px-5 py-7 text-center"
        style={{ backgroundColor: 'var(--tray-bg)', borderColor: 'var(--border)' }}
      >
        <div className="text-3xl">🍱</div>
        <h2 className="mt-2 text-base font-bold">Your {formatMinutes(capacityMinutes)} Bento is ready</h2>
        <p className="mt-1 max-w-md text-xs font-semibold">
          Pack blocks into your day → Focus on one → Seal it when done.
        </p>
        <p className="mt-1 max-w-md text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Tag blocks by energy flavor (Deep, Admin, Creative, Recharge). A smaller honest box
          beats a large fantasy box — overflow waits guilt-free in Pantry.
        </p>
        <button
          type="button"
          onClick={onLoadSample}
          className="mt-3.5 inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold shadow-sm transition active:scale-95"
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

      {(blocks.some((b) => !b.sealed) || (hasPantryItems && remaining >= 15)) && (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          {hasPantryItems && remaining >= 15 && (
            <button
              type="button"
              onClick={onAutoPack}
              className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition hover:opacity-85 active:scale-95"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
              title="Automatically pack fitting Pantry items into remaining space"
            >
              <Wand2 className="h-3 w-3 text-amber-500" />
              Auto-Pack from Pantry
            </button>
          )}
          {blocks.some((b) => !b.sealed) && (
            <button
              type="button"
              onClick={onRepackDay}
              className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition hover:opacity-85 active:scale-95"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text-muted)',
              }}
              title="Move unsealed blocks to Tomorrow’s Pantry (keeps sealed blocks)"
            >
              <ArchiveRestore className="h-3 w-3" />
              Re-pack unsealed to Pantry
            </button>
          )}
        </div>
      )}
    </div>
  );
};
