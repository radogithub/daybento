import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  Cloud,
  CloudOff,
  Crown,
  Flame,
  Loader2,
  Palette,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CAPACITY_OPTIONS, CapacityPreset, ThemeId, THEME_META } from '../types/bento';
import { formatFriendlyDate } from '../utils/time';
import { SyncStatus } from '../store/sync';

interface HeaderProps {
  dateKey: string;
  capacityMinutes: CapacityPreset;
  streak: number;
  soundEnabled: boolean;
  theme: ThemeId;
  proUnlocked: boolean;
  isSignedIn: boolean;
  syncStatus: SyncStatus;
  onSelectCapacity: (cap: CapacityPreset) => void;
  onToggleSound: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  onOpenPro: () => void;
  onOpenAuth: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  dateKey,
  capacityMinutes,
  streak,
  soundEnabled,
  theme,
  proUnlocked,
  isSignedIn,
  syncStatus,
  onSelectCapacity,
  onToggleSound,
  onSelectTheme,
  onOpenPro,
  onOpenAuth,
}) => {
  const [capOpen, setCapOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);

  const currentCap = CAPACITY_OPTIONS.find((c) => c.minutes === capacityMinutes) ?? CAPACITY_OPTIONS[1];

  return (
    <header
      className="sticky top-0 z-30 border-b pt-safe"
      style={{
        backgroundColor: 'var(--bg)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2.5">
        {/* Brand + Date */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-lg shadow-sm"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            aria-hidden="true"
          >
            🍱
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-base font-bold tracking-tight">DayBento</h1>
              {proUnlocked && (
                <span
                  className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                >
                  <Crown className="h-2.5 w-2.5" /> Pro
                </span>
              )}
            </div>
            <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
              {formatFriendlyDate(dateKey)}
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5">
          {/* Capacity Picker */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setCapOpen((o) => !o);
                setThemeOpen(false);
              }}
              className="flex items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition active:scale-95"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              title="Set daily capacity budget"
            >
              <span>
                {currentCap.label}
                <span className="hidden sm:inline"> Box</span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </button>

            {capOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setCapOpen(false)} />
                <div
                  className="absolute right-0 z-50 mt-1.5 w-44 rounded-2xl border p-1.5 shadow-xl animate-bento-pop"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <p
                    className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Daily Energy Budget
                  </p>
                  {CAPACITY_OPTIONS.map((opt) => {
                    const active = opt.minutes === capacityMinutes;
                    return (
                      <button
                        key={opt.minutes}
                        type="button"
                        onClick={() => {
                          onSelectCapacity(opt.minutes);
                          setCapOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition hover:opacity-80"
                        style={{
                          backgroundColor: active ? 'var(--surface-2)' : 'transparent',
                        }}
                      >
                        <div>
                          <span className="font-bold">{opt.label}</span>
                          <span className="ml-1.5" style={{ color: 'var(--text-muted)' }}>
                            {opt.subtitle}
                          </span>
                        </div>
                        {active && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Streak Pill */}
          <div
            className="flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            title="Daily Bento Streak"
          >
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            <span>{streak}d</span>
          </div>

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={onToggleSound}
            className="flex h-8 w-8 items-center justify-center rounded-xl border transition active:scale-95"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            title={soundEnabled ? 'Sound On' : 'Sound Muted'}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4 opacity-50" />
            )}
          </button>

          {/* Optional Cloud Sync / Login Button */}
          <button
            type="button"
            onClick={onOpenAuth}
            className="flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition active:scale-95"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            aria-label={isSignedIn ? 'Cloud sync status' : 'Sign in for cloud sync'}
            title={
              isSignedIn
                ? syncStatus === 'offline'
                  ? 'Offline — saved locally'
                  : syncStatus === 'syncing'
                    ? 'Syncing to cloud…'
                    : syncStatus === 'error'
                      ? 'Sync error — click to inspect'
                      : 'Synced to cloud'
                : 'Optional Cloud Sync (Sign In)'
            }
          >
            {!isSignedIn ? (
              <>
                <Cloud className="h-3.5 w-3.5 opacity-75" />
                <span className="hidden sm:inline">Sync</span>
              </>
            ) : syncStatus === 'syncing' ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="hidden sm:inline">Syncing</span>
              </>
            ) : syncStatus === 'offline' ? (
              <>
                <CloudOff className="h-3.5 w-3.5 text-amber-500" />
                <span className="hidden sm:inline">Offline</span>
              </>
            ) : syncStatus === 'error' ? (
              <>
                <CloudOff className="h-3.5 w-3.5 text-rose-500" />
                <span className="hidden sm:inline">Paused</span>
              </>
            ) : (
              <>
                <Cloud className="h-3.5 w-3.5 text-emerald-500" />
                <span className="hidden sm:inline">Synced</span>
              </>
            )}
          </button>

          {/* Theme Picker */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setThemeOpen((o) => !o);
                setCapOpen(false);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-xl border transition active:scale-95"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              aria-label="Switch Bento theme"
              title="Themes"
            >
              <Palette className="h-4 w-4" />
            </button>

            {themeOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setThemeOpen(false)} />
                <div
                  className="absolute right-0 z-50 mt-1.5 w-56 rounded-2xl border p-2 shadow-xl animate-bento-pop"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <p
                    className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Bento Aesthetic
                  </p>
                  <div className="mt-1 space-y-1">
                    {(Object.keys(THEME_META) as ThemeId[]).map((id) => {
                      const meta = THEME_META[id];
                      const locked = meta.isPro && !proUnlocked;
                      const active = theme === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              setThemeOpen(false);
                              onOpenPro();
                            } else {
                              onSelectTheme(id);
                              setThemeOpen(false);
                            }
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium transition hover:opacity-85"
                          style={{
                            backgroundColor: active ? 'var(--surface-2)' : 'transparent',
                          }}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-4 w-4 rounded-full border shadow-inner"
                              style={{
                                backgroundColor: meta.previewBg,
                                borderColor: meta.previewAccent,
                                boxShadow: `inset 0 0 0 3px ${meta.previewAccent}`,
                              }}
                            />
                            <span>{meta.name}</span>
                          </div>
                          {locked ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                              <Crown className="h-2.5 w-2.5" /> Pro
                            </span>
                          ) : active ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
