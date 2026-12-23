import React, { useState } from 'react';
import {
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  MoreHorizontal,
  Play,
  Trash2,
} from 'lucide-react';
import {
  BentoBlock as BentoBlockType,
  BLOCK_SIZE_META,
  BlockFlavor,
  BlockSize,
  FLAVOR_META,
} from '../types/bento';

interface BentoBlockProps {
  block: BentoBlockType;
  isActiveTimer: boolean;
  isFirst: boolean;
  isLast: boolean;
  onStartFocus: (id: string) => void;
  onToggleSeal: (id: string, origin?: { x: number; y: number }) => void;
  onSendToPantry: (id: string) => void;
  onDelete: (id: string) => void;
  onUpdate: (
    id: string,
    patch: Partial<Pick<BentoBlockType, 'title' | 'minutes' | 'flavor' | 'project'>>
  ) => { ok: boolean };
  onMoveStep: (id: string, delta: -1 | 1) => void;
  onDragStart: (id: string) => void;
  onDropOn: (targetId: string) => void;
}

const SIZE_COL_CLASS: Record<BlockSize, string> = {
  15: 'col-span-6 sm:col-span-3',
  30: 'col-span-6 sm:col-span-4',
  60: 'col-span-12 sm:col-span-6',
  90: 'col-span-12 sm:col-span-8',
};

const SIZE_HEIGHT_CLASS: Record<BlockSize, string> = {
  15: 'min-h-[96px]',
  30: 'min-h-[108px]',
  60: 'min-h-[120px]',
  90: 'min-h-[132px]',
};

export const BentoBlock: React.FC<BentoBlockProps> = ({
  block,
  isActiveTimer,
  isFirst,
  isLast,
  onStartFocus,
  onToggleSeal,
  onSendToPantry,
  onDelete,
  onUpdate,
  onMoveStep,
  onDragStart,
  onDropOn,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(block.title);

  const flavor = FLAVOR_META[block.flavor];
  const sizeMeta = BLOCK_SIZE_META[block.minutes];

  const handleSaveTitle = () => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== block.title) {
      onUpdate(block.id, { title: trimmed });
    } else {
      setDraftTitle(block.title);
    }
    setEditingTitle(false);
  };

  return (
    <article
      draggable={!editingTitle}
      onDragStart={() => onDragStart(block.id)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => onDropOn(block.id)}
      className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 transition-all duration-200 animate-bento-pop ${
        SIZE_COL_CLASS[block.minutes]
      } ${SIZE_HEIGHT_CLASS[block.minutes]} ${
        isActiveTimer ? 'ring-2 shadow-md' : 'shadow-sm hover:shadow'
      } ${menuOpen ? 'z-30' : ''}`}
      style={{
        backgroundColor: block.sealed ? 'var(--surface-2)' : 'var(--surface)',
        borderColor: isActiveTimer ? flavor.color : 'var(--border)',
        boxShadow: isActiveTimer ? `0 0 0 2px ${flavor.color}33` : undefined,
      }}
    >
      {/* Colored Flavor Spine */}
      <div
        className="absolute left-0 top-3 bottom-3 w-1.5 rounded-r-full"
        style={{ backgroundColor: flavor.color, opacity: block.sealed ? 0.55 : 1 }}
      />

      {/* Top Row: Flavor + Size + Actions */}
      <div className="flex items-start justify-between gap-2 pl-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold"
            style={{ backgroundColor: flavor.softBg, color: flavor.color }}
          >
            <span>{flavor.emoji}</span>
            <span>{sizeMeta.label}</span>
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">
            {sizeMeta.tag}
          </span>
          {block.bouncedCount > 0 && (
            <span
              className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400"
              title="Rolled over from an earlier day"
            >
              ↻ {block.bouncedCount}×
            </span>
          )}
          {block.project && (
            <span
              className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
              style={{ backgroundColor: 'var(--surface-2)', color: 'var(--text-muted)' }}
            >
              #{block.project}
            </span>
          )}
        </div>

        <div className="relative flex items-center gap-0.5">
          <span
            className="hidden sm:inline-flex cursor-grab p-1 opacity-30 group-hover:opacity-70 active:cursor-grabbing"
            title="Drag to reorder"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </span>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="flex h-7 w-7 items-center justify-center rounded-lg transition hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Block options"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
              <div
                className="fixed inset-x-4 bottom-24 z-50 rounded-2xl border p-3 shadow-2xl animate-bento-pop sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-8 sm:w-56 sm:p-2"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                {/* Resize */}
                <p
                  className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Resize Block
                </p>
                <div className="grid grid-cols-4 gap-1 px-1 pb-2">
                  {([15, 30, 60, 90] as BlockSize[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        onUpdate(block.id, { minutes: sz });
                        setMenuOpen(false);
                      }}
                      className="rounded-lg py-1 text-[11px] font-bold transition"
                      style={{
                        backgroundColor:
                          block.minutes === sz ? 'var(--accent)' : 'var(--surface-2)',
                        color: block.minutes === sz ? 'var(--accent-text)' : 'var(--text)',
                      }}
                    >
                      {sz}m
                    </button>
                  ))}
                </div>

                {/* Flavor */}
                <p
                  className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Flavor
                </p>
                <div className="grid grid-cols-4 gap-1 px-1 pb-2">
                  {(Object.keys(FLAVOR_META) as BlockFlavor[]).map((fl) => (
                    <button
                      key={fl}
                      type="button"
                      onClick={() => {
                        onUpdate(block.id, { flavor: fl });
                        setMenuOpen(false);
                      }}
                      className="flex items-center justify-center rounded-lg py-1 text-sm transition"
                      style={{
                        backgroundColor:
                          block.flavor === fl ? FLAVOR_META[fl].softBg : 'var(--surface-2)',
                        outline:
                          block.flavor === fl ? `2px solid ${FLAVOR_META[fl].color}` : 'none',
                      }}
                      title={FLAVOR_META[fl].label}
                    >
                      {FLAVOR_META[fl].emoji}
                    </button>
                  ))}
                </div>

                <div className="my-1 border-t" style={{ borderColor: 'var(--border)' }} />

                <div className="flex gap-1 pb-1">
                  <button
                    type="button"
                    disabled={isFirst}
                    onClick={() => {
                      onMoveStep(block.id, -1);
                      setMenuOpen(false);
                    }}
                    className="flex flex-1 items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-medium disabled:opacity-30 hover:opacity-80"
                    style={{ backgroundColor: 'var(--surface-2)' }}
                  >
                    <ArrowUp className="h-3.5 w-3.5" /> Earlier
                  </button>
                  <button
                    type="button"
                    disabled={isLast}
                    onClick={() => {
                      onMoveStep(block.id, 1);
                      setMenuOpen(false);
                    }}
                    className="flex flex-1 items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-medium disabled:opacity-30 hover:opacity-80"
                    style={{ backgroundColor: 'var(--surface-2)' }}
                  >
                    <ArrowDown className="h-3.5 w-3.5" /> Later
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSendToPantry(block.id);
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium hover:opacity-80"
                >
                  <ArchiveRestore className="h-3.5 w-3.5" /> Move to Pantry
                </button>
                <div className="my-1 border-t" style={{ borderColor: 'var(--border)' }} />
                <button
                  type="button"
                  onClick={() => {
                    onDelete(block.id);
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete Block
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Title */}
      <div className="my-2 pl-2">
        {editingTitle ? (
          <input
            autoFocus
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={handleSaveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveTitle();
              if (e.key === 'Escape') {
                setDraftTitle(block.title);
                setEditingTitle(false);
              }
            }}
            className="w-full rounded-lg border px-2 py-1 text-sm font-semibold outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: flavor.color }}
          />
        ) : (
          <p
            onClick={() => {
              if (!block.sealed) {
                setDraftTitle(block.title);
                setEditingTitle(true);
              }
            }}
            className={`break-words text-sm font-semibold leading-snug ${
              block.sealed ? 'line-through opacity-55' : 'cursor-text'
            }`}
            title={block.sealed ? undefined : 'Click to edit title'}
          >
            {block.title}
          </p>
        )}
      </div>

      {/* Bottom Action Row */}
      <div className="flex items-center justify-between gap-2 pl-2">
        {block.sealed ? (
          <div className="flex w-full items-center justify-between">
            <span className="inline-flex items-center gap-1 rounded-md border-2 border-emerald-600/70 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:border-emerald-400/70 dark:text-emerald-400 animate-seal-stamp">
              ✓ Sealed
            </span>
            <button
              type="button"
              onClick={() => onToggleSeal(block.id)}
              className="text-[11px] font-medium opacity-60 hover:opacity-100"
            >
              Unseal
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onStartFocus(block.id)}
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition active:scale-95"
              style={{
                backgroundColor: isActiveTimer ? flavor.color : 'var(--surface-2)',
                color: isActiveTimer ? '#ffffff' : 'var(--text)',
              }}
            >
              <Play className="h-3 w-3 fill-current" />
              <span>{isActiveTimer ? 'Focusing…' : 'Focus'}</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                onToggleSeal(block.id, {
                  x: rect.left + rect.width / 2,
                  y: rect.top + rect.height / 2,
                });
              }}
              className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition hover:border-emerald-500 hover:text-emerald-600 active:scale-95 dark:hover:text-emerald-400"
              style={{ borderColor: 'var(--border)' }}
              title="Seal block as done"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Seal</span>
            </button>
          </>
        )}
      </div>
    </article>
  );
};
