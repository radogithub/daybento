import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  Crown,
  Scissors,
  Search,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  BLOCK_SIZE_META,
  FLAVOR_META,
  MealTemplate,
  PantryItem,
} from '../types/bento';
import { BUILT_IN_TEMPLATES } from '../store/useBentoStore';
import { isTemplatePro } from '../config/pro';
import { buildShareTemplateUrl } from '../utils/growth';

interface PantryViewProps {
  pantry: PantryItem[];
  customTemplates: MealTemplate[];
  hasTodayBlocks: boolean;
  proUnlocked: boolean;
  onPackToToday: (id: string) => { ok: boolean; reason?: 'full' };
  onSplitItem: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onApplyTemplate: (template: MealTemplate) => void;
  onSaveTodayAsTemplate: (name: string) => void;
  onDeleteTemplate: (id: string) => void;
  onOpenPro: () => void;
  onNotify: (msg: string) => void;
}

export const PantryView: React.FC<PantryViewProps> = ({
  pantry,
  customTemplates,
  hasTodayBlocks,
  proUnlocked,
  onPackToToday,
  onSplitItem,
  onDeleteItem,
  onApplyTemplate,
  onSaveTodayAsTemplate,
  onDeleteTemplate,
  onOpenPro,
  onNotify,
}) => {
  const [templateName, setTemplateName] = useState('');
  const [search, setSearch] = useState('');
  const allTemplates = [...customTemplates, ...BUILT_IN_TEMPLATES];
  const bouncedMagnets = pantry.filter((p) => p.bouncedCount >= 3);

  const filteredPantry = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pantry;
    return pantry.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        FLAVOR_META[p.flavor].label.toLowerCase().includes(q)
    );
  }, [pantry, search]);

  const handlePack = (id: string) => {
    const res = onPackToToday(id);
    if (res.ok) {
      onNotify('Packed into Today’s Bento!');
    } else if (res.reason === 'full') {
      onNotify('Today’s Bento is full—try splitting this task or expanding your box.');
    }
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!proUnlocked) {
      onOpenPro();
      return;
    }
    if (!templateName.trim()) return;
    onSaveTodayAsTemplate(templateName);
    setTemplateName('');
    onNotify('Saved Today’s layout as a Meal Prep template!');
  };

  return (
    <div className="space-y-6">
      {/* Pro Procrastination Magnet Insight */}
      {bouncedMagnets.length > 0 && (
        <div
          className="rounded-2xl border p-3.5"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400">
                <Sparkles className="h-3.5 w-3.5" />
                Pantry Rollover Insight
              </p>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {proUnlocked ? (
                  <>
                    You’ve bounced <strong>{bouncedMagnets.length}</strong> task
                    {bouncedMagnets.length > 1 ? 's' : ''} 3+ times. Try hitting{' '}
                    <strong>Split</strong> below to shrink them into bite-sized 15m or 30m wins!
                  </>
                ) : (
                  <>
                    {bouncedMagnets.length} task{bouncedMagnets.length > 1 ? 's have' : ' has'}{' '}
                    bounced 3+ times. Unlock Pro Insights or split them into smaller blocks.
                  </>
                )}
              </p>
            </div>
            {!proUnlocked && (
              <button
                type="button"
                onClick={onOpenPro}
                className="shrink-0 rounded-xl bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400"
              >
                Pro
              </button>
            )}
          </div>
        </div>
      )}

      {/* Overflow Shelf */}
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <div>
            <h2 className="text-base font-bold">Tomorrow’s Pantry</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Guilt-free overflow shelf. Pull items in only when your box has room.
            </p>
          </div>
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-bold"
            style={{ backgroundColor: 'var(--surface-2)' }}
          >
            {pantry.length}
          </span>
        </div>

        {pantry.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed px-4 py-8 text-center text-xs"
            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
          >
            Pantry is clear! Anything that overflows Today’s Bento lands safely here.
          </div>
        ) : (
          <div className="space-y-2">
            {pantry.length >= 3 && (
              <div className="relative mb-2">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 opacity-50" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search pantry…"
                  className="w-full rounded-xl border py-2 pl-8 pr-3 text-xs outline-none"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                />
              </div>
            )}
            {filteredPantry.map((item) => {
              const flavor = FLAVOR_META[item.flavor];
              const daysWaiting = Math.max(
                0,
                Math.floor((Date.now() - item.createdAt) / 86_400_000)
              );
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 shadow-sm"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm"
                      style={{ backgroundColor: flavor.softBg }}
                    >
                      {flavor.emoji}
                    </span>
                    <div className="min-w-0">
                      <p className="line-clamp-2 break-words text-sm font-semibold leading-snug">
                        {item.title}
                      </p>
                      <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        <span className="font-bold" style={{ color: flavor.color }}>
                          {BLOCK_SIZE_META[item.minutes].label}
                        </span>
                        {item.bouncedCount > 0 && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.2 font-semibold text-amber-600 dark:text-amber-400">
                            Bounced {item.bouncedCount}×
                          </span>
                        )}
                        {daysWaiting >= 1 && (
                          <span>• {daysWaiting}d waiting</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {item.minutes > 15 && (
                      <button
                        type="button"
                        onClick={() => onSplitItem(item.id)}
                        className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition active:scale-95"
                        style={{ borderColor: 'var(--border)' }}
                        title="Split into two smaller blocks"
                      >
                        <Scissors className="h-3.5 w-3.5" />
                        <span>Split</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handlePack(item.id)}
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition active:scale-95"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                    >
                      <span>Pack Today</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-xl text-rose-500 hover:bg-rose-500/10"
                      aria-label="Delete pantry item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Meal Prep Templates */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-1.5 text-base font-bold">
              Meal Prep Templates
              {!proUnlocked && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                  <Crown className="h-2.5 w-2.5" /> Pro
                </span>
              )}
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              1-tap reusable day layouts for Maker Days, Study Sprints, or Recovery.
            </p>
          </div>
        </div>

        {/* Save Today as Template */}
        {hasTodayBlocks && (
          <form onSubmit={handleSaveTemplate} className="mb-3 flex gap-2">
            <input
              type="text"
              value={templateName}
              maxLength={60}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="Name this day template…"
              className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs font-medium outline-none"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              <span>Save</span>
              {!proUnlocked && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                  <Crown className="h-2.5 w-2.5" /> Pro
                </span>
              )}
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {allTemplates.map((tpl, idx) => {
            const locked = !proUnlocked && isTemplatePro(idx); // First template free to try!
            return (
              <div
                key={tpl.id}
                className="flex flex-col justify-between rounded-2xl border p-3.5 shadow-sm"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold">{tpl.name}</h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          const url = buildShareTemplateUrl(tpl);
                          try {
                            await navigator.clipboard.writeText(url);
                            onNotify(`Copied share link for "${tpl.name}"!`);
                          } catch {
                            onNotify('Copy failed — link ready in address bar.');
                          }
                        }}
                        className="opacity-65 hover:opacity-100"
                        title="Copy shareable template link"
                        aria-label={`Share ${tpl.name}`}
                      >
                        <Share2 className="h-3.5 w-3.5" />
                      </button>
                      {!tpl.isBuiltIn && (
                        <button
                          type="button"
                          onClick={() => onDeleteTemplate(tpl.id)}
                          className="text-rose-500 opacity-70 hover:opacity-100"
                          aria-label="Delete template"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {tpl.description}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {tpl.blocks.map((b, i) => (
                      <span
                        key={i}
                        className="rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: FLAVOR_META[b.flavor].softBg,
                          color: FLAVOR_META[b.flavor].color,
                        }}
                      >
                        {b.minutes}m
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (locked) {
                      onOpenPro();
                    } else {
                      onApplyTemplate(tpl);
                    }
                  }}
                  className="mt-3 w-full rounded-xl py-2 text-xs font-bold transition active:scale-95"
                  style={{
                    backgroundColor: locked ? 'var(--surface-2)' : 'var(--accent)',
                    color: locked ? 'var(--text)' : 'var(--accent-text)',
                  }}
                >
                  {locked ? 'Unlock with Pro' : 'Load into Today'}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
