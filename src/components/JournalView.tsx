import React, { useRef } from 'react';
import {
  CalendarPlus,
  Copy,
  Crown,
  Download,
  Flame,
  Shield,
  Smartphone,
  Upload,
} from 'lucide-react';
import { BentoStateSnapshot, DayBox, FLAVOR_META } from '../types/bento';
import {
  formatMinutes,
  formatShortDay,
  getChefRank,
  getLastNDaysKeys,
} from '../utils/time';
import {
  buildDayReceiptText,
  exportBackupJSON,
  exportDayICS,
  parseBackupJSON,
} from '../utils/export';

interface JournalViewProps {
  snapshot: BentoStateSnapshot;
  todayBox: DayBox;
  stats: {
    totalSealedMinutes: number;
    totalSealedBlocks: number;
    totalBlocks: number;
    streak: number;
    restShieldAvailable: boolean;
    restShieldUsedToday: boolean;
  };
  canInstallPWA: boolean;
  onInstallPWA: () => void;
  onActivateRestShield: () => void;
  onRestoreSnapshot: (snap: BentoStateSnapshot) => void;
  onOpenPro: () => void;
  onNotify: (msg: string) => void;
}

export const JournalView: React.FC<JournalViewProps> = ({
  snapshot,
  todayBox,
  stats,
  canInstallPWA,
  onInstallPWA,
  onActivateRestShield,
  onRestoreSnapshot,
  onOpenPro,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const last7Keys = getLastNDaysKeys(7);
  const rank = getChefRank(stats.totalSealedMinutes);
  const completionPct =
    stats.totalBlocks > 0
      ? Math.round((stats.totalSealedBlocks / stats.totalBlocks) * 100)
      : 0;

  const handleCopyReceipt = async () => {
    const text = buildDayReceiptText(todayBox, stats.streak);
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Copied Today’s Bento Receipt to clipboard!');
    } catch {
      onNotify('Could not copy automatically.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseBackupJSON(text);
    if (!parsed) {
      onNotify('Invalid DayBento backup file.');
      return;
    }
    onRestoreSnapshot(parsed);
    onNotify('Backup restored successfully!');
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Top Metrics */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div
          className="rounded-2xl border p-3.5"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Sealed Focus
          </p>
          <p className="mt-1 text-xl font-black">{formatMinutes(stats.totalSealedMinutes)}</p>
        </div>

        <div
          className="rounded-2xl border p-3.5"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Seal Rate
          </p>
          <p className="mt-1 text-xl font-black">{completionPct}%</p>
        </div>

        <div
          className="rounded-2xl border p-3.5"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Streak
          </p>
          <p className="mt-1 flex items-center gap-1 text-xl font-black">
            <Flame className="h-5 w-5 text-amber-500" />
            {stats.streak}d
          </p>
        </div>

        <div
          className="rounded-2xl border p-3.5"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Chef Rank
          </p>
          <p className="mt-1 truncate text-sm font-extrabold">{rank.title}</p>
          {rank.nextTitle && (
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--surface-2)' }}>
              <div
                className="h-full rounded-full"
                style={{ width: `${rank.progress * 100}%`, backgroundColor: 'var(--accent)' }}
              />
            </div>
          )}
        </div>
      </div>

      {/* 7-Day Bento Mosaic */}
      <section
        className="rounded-2xl border p-4"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold">Weekly Bento Mosaic</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Your last 7 days of sealed compartments
            </p>
          </div>
          {!stats.restShieldUsedToday && stats.restShieldAvailable && (
            <button
              type="button"
              onClick={() => {
                onActivateRestShield();
                onNotify('Rest Day Shield activated for today — streak protected!');
              }}
              className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition active:scale-95"
              style={{ borderColor: 'var(--border)' }}
              title="Protect your streak on a planned rest day (1 per week)"
            >
              <Shield className="h-3.5 w-3.5 text-emerald-500" />
              Use Rest Shield
            </button>
          )}
          {stats.restShieldUsedToday && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <Shield className="h-3.5 w-3.5" /> Rest Day Active
            </span>
          )}
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {last7Keys.map((key) => {
            const day = snapshot.days[key];
            const sealed = [
              ...(day?.archivedSealed ?? []),
              ...(day?.blocks.filter((b) => b.sealed) ?? []),
            ];
            const mins = sealed.reduce((s, b) => s + b.minutes, 0);
            return (
              <div key={key} className="flex flex-col items-center gap-1.5">
                <div
                  className="flex h-20 w-full flex-col justify-end gap-0.5 overflow-hidden rounded-xl border p-1"
                  style={{ backgroundColor: 'var(--tray-bg)', borderColor: 'var(--border)' }}
                  title={`${key}: ${formatMinutes(mins)} sealed`}
                >
                  {sealed.length === 0 ? (
                    <div className="m-auto h-1.5 w-1.5 rounded-full opacity-25" style={{ backgroundColor: 'var(--text)' }} />
                  ) : (
                    sealed.slice(0, 6).map((b) => (
                      <div
                        key={b.id}
                        className="w-full rounded-sm"
                        style={{
                          height: `${Math.max(6, Math.round((b.minutes / 90) * 16))}px`,
                          backgroundColor: FLAVOR_META[b.flavor].color,
                        }}
                      />
                    ))
                  )}
                </div>
                <span className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>
                  {formatShortDay(key)}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Actions: Receipt, Calendar, Backup, Install */}
      <section
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <h2 className="text-sm font-bold">Export, Backup & App Install</h2>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleCopyReceipt}
            className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition active:scale-95"
            style={{ borderColor: 'var(--border)' }}
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Today’s Bento Receipt
          </button>

          <button
            type="button"
            onClick={() => {
              if (!snapshot.pro.unlocked) {
                onOpenPro();
                return;
              }
              exportDayICS(todayBox);
              onNotify('Downloaded .ics calendar file!');
            }}
            className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition active:scale-95"
            style={{ borderColor: 'var(--border)' }}
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Export .ICS Calendar
            {!snapshot.pro.unlocked && <Crown className="h-3 w-3 text-amber-500" />}
          </button>

          <button
            type="button"
            onClick={() => {
              exportBackupJSON(snapshot);
              onNotify('JSON backup downloaded!');
            }}
            className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition active:scale-95"
            style={{ borderColor: 'var(--border)' }}
          >
            <Download className="h-3.5 w-3.5" />
            Download JSON Backup
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition active:scale-95"
            style={{ borderColor: 'var(--border)' }}
          >
            <Upload className="h-3.5 w-3.5" />
            Restore JSON Backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        {/* PWA Install Prompt */}
        {canInstallPWA ? (
          <button
            type="button"
            onClick={onInstallPWA}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition active:scale-95"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <Smartphone className="h-4 w-4" />
            Install DayBento App
          </button>
        ) : (
          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            📱 <strong>Install on iPhone/Android:</strong> Open browser menu (Share on Safari or ⋮ on
            Chrome) → <strong>Add to Home Screen</strong> for offline native mode.
          </p>
        )}
      </section>
    </div>
  );
};
