import React, { useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  CalendarPlus,
  Copy,
  Crown,
  Download,
  FileSpreadsheet,
  Flame,
  Image as ImageIcon,
  Lightbulb,
  Shield,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { BentoStateSnapshot, BlockFlavor, DayBox, FLAVOR_META } from '../types/bento';
import {
  formatMinutes,
  formatShortDay,
  getChefRank,
  getLastNDaysKeys,
} from '../utils/time';
import {
  buildDayReceiptText,
  downloadFile,
  exportBackupJSON,
  exportDayICS,
  exportJournalCSV,
  parseBackupJSON,
} from '../utils/export';
import { downloadReceiptPNG } from '../utils/growth';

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
  proActive: boolean;
  onInstallPWA: () => void;
  onActivateRestShield: () => void;
  onRestoreSnapshot: (snap: BentoStateSnapshot) => void;
  onResetLocalData: () => void;
  onOpenPro: () => void;
  onNotify: (msg: string) => void;
}

export const JournalView: React.FC<JournalViewProps> = ({
  snapshot,
  todayBox,
  stats,
  canInstallPWA,
  proActive,
  onInstallPWA,
  onActivateRestShield,
  onRestoreSnapshot,
  onResetLocalData,
  onOpenPro,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const last7Keys = getLastNDaysKeys(7);
  const rank = getChefRank(stats.totalSealedMinutes);
  const completionPct =
    stats.totalBlocks > 0
      ? Math.round((stats.totalSealedBlocks / stats.totalBlocks) * 100)
      : 0;

  const { activeDays, avgSealedMinutes, flavorTotals, peakWindow, projectTotals } = useMemo(() => {
    let daysWithSeal = 0;
    const totals: Record<BlockFlavor, number> = {
      deep: 0,
      admin: 0,
      creative: 0,
      recharge: 0,
    };
    const windows = { Morning: 0, Afternoon: 0, Evening: 0 };
    const projMap = new Map<string, { minutes: number; blocks: number }>();

    for (const day of Object.values(snapshot.days)) {
      const sealed = [
        ...(day.archivedSealed ?? []),
        ...day.blocks.filter((b) => b.sealed),
      ];
      if (sealed.length > 0) daysWithSeal++;
      for (const b of sealed) {
        totals[b.flavor] += b.minutes;
        if (b.sealedAt) {
          const hr = new Date(b.sealedAt).getHours();
          if (hr < 12) windows.Morning++;
          else if (hr < 17) windows.Afternoon++;
          else windows.Evening++;
        }
        if (b.project) {
          const cur = projMap.get(b.project) ?? { minutes: 0, blocks: 0 };
          cur.minutes += b.minutes;
          cur.blocks += 1;
          projMap.set(b.project, cur);
        }
      }
    }
    let bestWindow: { name: string; count: number } | null = null;
    for (const [name, count] of Object.entries(windows)) {
      if (count > 0 && (!bestWindow || count > bestWindow.count)) {
        bestWindow = { name, count };
      }
    }
    return {
      activeDays: daysWithSeal,
      avgSealedMinutes:
        daysWithSeal > 0 ? Math.round(stats.totalSealedMinutes / daysWithSeal) : 0,
      flavorTotals: totals,
      peakWindow: bestWindow,
      projectTotals: Array.from(projMap.entries()).sort((a, b) => b[1].minutes - a[1].minutes),
    };
  }, [snapshot.days, stats.totalSealedMinutes]);

  const highBounceCount = snapshot.pantry.filter((p) => p.bouncedCount >= 3).length;
  const burnoutAlert = highBounceCount >= 2 && flavorTotals.recharge === 0;

  const suggestedPresetHours =
    avgSealedMinutes <= 240 ? '4h' : avgSealedMinutes <= 360 ? '6h' : avgSealedMinutes <= 480 ? '8h' : '10h';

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

      {/* Capacity Learning & Flavor Balance */}
      {stats.totalSealedMinutes > 0 && (
        <section
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-start gap-2.5">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <div>
              <h2 className="text-sm font-bold">Capacity Learning</h2>
              <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                You seal an average of <strong>{formatMinutes(avgSealedMinutes)}</strong> across{' '}
                {activeDays} active day{activeDays === 1 ? '' : 's'} — a{' '}
                <strong>{suggestedPresetHours} box</strong> fits your real rhythm well.
                {peakWindow && (
                  <>
                    {' '}
                    Peak focus: <strong>{peakWindow.name}</strong> ({peakWindow.count} sealed).
                  </>
                )}
              </p>
              {burnoutAlert && (
                <p className="mt-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                  Burnout Radar: {highBounceCount} tasks bounced 3+ times with zero Recharge blocks
                  sealed — consider adding a 15m Break.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--surface-2)' }}>
              {(Object.keys(FLAVOR_META) as BlockFlavor[]).map((fl) => {
                const mins = flavorTotals[fl];
                if (!mins) return null;
                const pct = (mins / Math.max(1, stats.totalSealedMinutes)) * 100;
                return (
                  <div
                    key={fl}
                    style={{ width: `${pct}%`, backgroundColor: FLAVOR_META[fl].color }}
                    title={`${FLAVOR_META[fl].label}: ${formatMinutes(mins)}`}
                  />
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {(Object.keys(FLAVOR_META) as BlockFlavor[]).map((fl) => {
                const mins = flavorTotals[fl];
                if (!mins) return null;
                return (
                  <span key={fl} className="inline-flex items-center gap-1">
                    <span>{FLAVOR_META[fl].emoji}</span>
                    <span>
                      {FLAVOR_META[fl].label}: <strong>{formatMinutes(mins)}</strong>
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Client / Project Time Summary (Pro) */}
      {projectTotals.length > 0 && (
        <section
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold">
              <Briefcase className="h-4 w-4" />
              Project & Client Hours
              {!proActive && <Crown className="h-3.5 w-3.5 text-amber-500" />}
            </h2>
            <button
              type="button"
              onClick={() => {
                if (!proActive) {
                  onOpenPro();
                  return;
                }
                const rows = [
                  'project,sealed_blocks,sealed_minutes,hours',
                  ...projectTotals.map(
                    ([proj, v]) =>
                      `"${proj.replace(/"/g, '""')}",${v.blocks},${v.minutes},${(v.minutes / 60).toFixed(2)}`
                  ),
                ];
                downloadFile(
                  `daybento-projects-${snapshot.lastActiveDate}.csv`,
                  rows.join('\n'),
                  'text/csv;charset=utf-8'
                );
                onNotify('Project hours CSV exported!');
              }}
              className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-bold"
              style={{ borderColor: 'var(--border)' }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
          <div className="space-y-1.5">
            {projectTotals.map(([proj, v]) => (
              <div
                key={proj}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-xs"
                style={{ backgroundColor: 'var(--surface-2)' }}
              >
                <span className="font-bold">#{proj}</span>
                <span style={{ color: 'var(--text-muted)' }}>
                  {v.blocks} block{v.blocks === 1 ? '' : 's'} •{' '}
                  <strong>{formatMinutes(v.minutes)}</strong>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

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
            Copy Receipt Text
          </button>

          <button
            type="button"
            onClick={() => {
              downloadReceiptPNG(todayBox, stats.streak);
              onNotify('Visual Bento Receipt PNG downloaded!');
            }}
            className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition active:scale-95"
            style={{ borderColor: 'var(--border)' }}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Download Receipt Card (PNG)
          </button>

          <button
            type="button"
            onClick={() => {
              if (!proActive) {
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
            {!proActive && <Crown className="h-3 w-3 text-amber-500" />}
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
            onClick={() => {
              exportJournalCSV(snapshot);
              onNotify('Journal CSV exported!');
            }}
            className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition active:scale-95"
            style={{ borderColor: 'var(--border)' }}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export Journal CSV
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition active:scale-95 sm:col-span-2"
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

      {/* Privacy & Data Ownership */}
      <section
        className="rounded-2xl border p-4 space-y-2.5"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <h2 className="text-sm font-bold">Privacy & Data Ownership</h2>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          DayBento is local-first: your blocks, routines, and journal live in your browser’s
          IndexedDB. Cloud sync (optional) stores only your encrypted-in-transit Bento snapshot under
          strict row-level security — zero ads, zero tracking, zero data selling.
        </p>
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold text-rose-500 hover:bg-rose-500/10"
            style={{ borderColor: 'var(--border)' }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Reset Local Bento Data
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-semibold text-rose-500">
              Reset all local blocks, pantry, and routines? (Undoable for 8s)
            </span>
            <button
              type="button"
              onClick={() => {
                onResetLocalData();
                setConfirmReset(false);
              }}
              className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-xl border px-3 py-1.5 text-xs font-bold"
              style={{ borderColor: 'var(--border)' }}
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
