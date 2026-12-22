import React, { useMemo, useRef, useState } from 'react';
import { ArchiveRestore, Coffee, Plus } from 'lucide-react';
import {
  BLOCK_SIZE_META,
  BlockFlavor,
  BlockSize,
  FLAVOR_META,
} from '../types/bento';
import { parseQuickPack } from '../utils/quickParse';

interface QuickPackBarProps {
  onPack: (title: string, minutes: BlockSize, flavor: BlockFlavor) => { ok: boolean; reason?: 'full' };
  onSendToPantry: (title: string, minutes: BlockSize, flavor: BlockFlavor) => void;
}

const SIZES: BlockSize[] = [15, 30, 60, 90];
const FLAVORS: BlockFlavor[] = ['deep', 'admin', 'creative', 'recharge'];

export const QuickPackBar: React.FC<QuickPackBarProps> = ({ onPack, onSendToPantry }) => {
  const [title, setTitle] = useState('');
  const [size, setSize] = useState<BlockSize>(30);
  const [flavor, setFlavor] = useState<BlockFlavor>('deep');
  const [overflowNotice, setOverflowNotice] = useState(false);
  const [emptyHint, setEmptyHint] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseQuickPack(title), [title]);
  const effectiveSize = parsed.minutes ?? size;
  const effectiveFlavor = parsed.flavor ?? flavor;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setEmptyHint(true);
      inputRef.current?.focus();
      return;
    }
    setEmptyHint(false);
    const res = onPack(parsed.title, effectiveSize, effectiveFlavor);
    if (res.ok) {
      setTitle('');
      setOverflowNotice(false);
    } else if (res.reason === 'full') {
      setOverflowNotice(true);
    }
  };

  const handleAddBuffer = () => {
    const res = onPack('Breathing Room / Break', 15, 'recharge');
    if (!res.ok && res.reason === 'full') {
      setOverflowNotice(true);
    }
  };

  const handleStashInPantry = () => {
    if (!title.trim()) return;
    onSendToPantry(title, size, flavor);
    setTitle('');
    setOverflowNotice(false);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border p-3 shadow-sm"
      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          value={title}
          maxLength={120}
          onChange={(e) => {
            setTitle(e.target.value);
            if (overflowNotice) setOverflowNotice(false);
            if (emptyHint) setEmptyHint(false);
          }}
          placeholder="Add a task block…"
          className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm font-medium outline-none transition focus:ring-2 ${
            emptyHint ? 'animate-bento-shake border-rose-500' : ''
          }`}
          style={{
            backgroundColor: 'var(--bg)',
            borderColor: emptyHint ? '#f43f5e' : 'var(--border)',
          }}
        />
        <button
          type="submit"
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold shadow-sm transition active:scale-95"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
        >
          <Plus className="h-4 w-4" />
          <span>Pack</span>
        </button>
      </div>

      {(emptyHint || title.length >= 90 || (parsed.hasTokens && title.trim().length > 0)) && (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          {emptyHint ? (
            <span className="font-semibold text-rose-500">Enter a task title first.</span>
          ) : parsed.hasTokens ? (
            <span style={{ color: 'var(--text-muted)' }}>
              Parsed: <strong>{parsed.title}</strong> • {effectiveSize}m •{' '}
              {FLAVOR_META[effectiveFlavor].emoji} {FLAVOR_META[effectiveFlavor].label}
            </span>
          ) : (
            <span />
          )}
          {title.length >= 90 && (
            <span style={{ color: 'var(--text-muted)' }}>{title.length}/120</span>
          )}
        </div>
      )}

      {/* Size & Flavor Chips */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {SIZES.map((s) => {
            const active = size === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSize(s);
                  setOverflowNotice(false);
                }}
                className="rounded-lg px-2.5 py-1 text-xs font-bold transition active:scale-95"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--surface-2)',
                  color: active ? 'var(--accent-text)' : 'var(--text)',
                }}
                title={BLOCK_SIZE_META[s].tag}
              >
                {BLOCK_SIZE_META[s].label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {FLAVORS.map((f) => {
            const meta = FLAVOR_META[f];
            const active = flavor === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFlavor(f)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition active:scale-95"
                style={{
                  backgroundColor: active ? meta.softBg : 'transparent',
                  color: active ? meta.color : 'var(--text-muted)',
                  outline: active ? `1.5px solid ${meta.color}` : 'none',
                }}
                title={meta.label}
              >
                <span>{meta.emoji}</span>
                <span className="hidden sm:inline">{meta.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleAddBuffer}
            className="ml-1 inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition hover:opacity-85 active:scale-95"
            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
            title="Add a 15m Recharge break block"
          >
            <Coffee className="h-3 w-3 text-emerald-500" />
            <span>+15m Break</span>
          </button>
        </div>
      </div>

      {/* Playful Overflow Guardrail */}
      {overflowNotice && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400 animate-bento-pop">
          <span className="font-semibold">
            Box is full! Protect your focus—save this for Tomorrow’s Pantry?
          </span>
          <button
            type="button"
            onClick={handleStashInPantry}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 font-bold text-white transition active:scale-95"
          >
            <ArchiveRestore className="h-3.5 w-3.5" />
            Send to Pantry
          </button>
        </div>
      )}
    </form>
  );
};
