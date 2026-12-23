import { useEffect, useState } from 'react';
import { Archive, BarChart3, LayoutGrid, Repeat, RotateCcw } from 'lucide-react';
import { ActiveTab, CapacityPreset, MealTemplate } from './types/bento';
import { useBentoStore } from './store/useBentoStore';
import { Header } from './components/Header';
import { CapacityMeter } from './components/CapacityMeter';
import { BentoTray } from './components/BentoTray';
import { QuickPackBar } from './components/QuickPackBar';
import { ActiveTimerBar } from './components/ActiveTimerBar';
import { PantryView } from './components/PantryView';
import { RoutinesView } from './components/RoutinesView';
import { JournalView } from './components/JournalView';
import { ProModal } from './components/ProModal';
import { AuthModal } from './components/AuthModal';
import { ShrinkCapacityModal, TemplateConfirmModal } from './components/ConfirmModal';
import { useCloudSync } from './hooks/useCloudSync';
import { doesRoutineMatchDate } from './utils/schedule';
import { isProActive } from './config/pro';
import { parseSharedTemplateFromUrl } from './utils/growth';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const store = useBentoStore();
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [overflowShake, setOverflowShake] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [proOpen, setProOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState<MealTemplate | null>(null);
  const [pendingShrinkCap, setPendingShrinkCap] = useState<CapacityPreset | null>(null);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  const cloudSync = useCloudSync({
    hydrated: store.hydrated,
    state: store.state,
    stateRef: store.stateRef,
    applyRemoteSnapshot: store.applyRemoteSnapshot,
    onNotify: showToast,
  });

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!store.undoEntry) return;
    const t = window.setTimeout(() => store.clearUndo(), 8500);
    return () => window.clearTimeout(t);
  }, [store.undoEntry, store]);

  // Capture PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Check scheduled reminder times once every 30s while app is open
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      for (const r of store.routines) {
        if (!r.reminderTime || r.reminderTime !== hhmm) continue;
        if (!doesRoutineMatchDate(r, store.todayKey)) continue;
        const firedKey = `daybento_rem_${store.todayKey}_${r.id}_${hhmm}`;
        try {
          if (localStorage.getItem(firedKey)) continue;
          localStorage.setItem(firedKey, '1');
        } catch {
          // ignore
        }
        showToast(`⏰ Reminder: ${r.title} (${r.minutes}m)`);
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification('DayBento Reminder', {
              body: `${r.title} (${r.minutes}m)`,
            });
          } catch {
            // ignore on unsupported environments
          }
        }
      }
    };
    checkReminders();
    const id = window.setInterval(checkReminders, 30_000);
    return () => window.clearInterval(id);
  }, [store.routines, store.todayKey]);

  // Handle ?template=... shared template URLs once hydrated
  useEffect(() => {
    if (!store.hydrated) return;
    const shared = parseSharedTemplateFromUrl();
    if (!shared) return;
    window.history.replaceState({}, '', window.location.pathname);
    if (store.todayBox.blocks.length > 0) {
      setPendingTemplate(shared);
    } else {
      store.applyTemplate(shared, 'replace');
      showToast(`Imported shared template "${shared.name}"!`);
    }
  }, [store.hydrated]);

  const proActive = isProActive(store.state.pro);

  const triggerShake = () => {
    setOverflowShake(true);
    window.setTimeout(() => setOverflowShake(false), 420);
  };

  const activeTimer = store.state.activeTimer;
  const activeBlock = activeTimer
    ? store.todayBox.blocks.find((b) => b.id === activeTimer.blockId) ?? null
    : null;

  const handleInstallPWA = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const res = await installEvent.userChoice;
    if (res.outcome === 'accepted') {
      setInstallEvent(null);
      showToast('DayBento installed!');
    }
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Header
        dateKey={store.todayKey}
        capacityMinutes={store.todayBox.capacityMinutes}
        streak={store.stats.streak}
        soundEnabled={store.state.settings.soundEnabled}
        theme={store.state.settings.theme}
        proUnlocked={proActive}
        isSignedIn={Boolean(cloudSync.user)}
        syncStatus={cloudSync.syncStatus}
        onSelectCapacity={(cap) => {
          if (cap < store.packedMinutes) {
            setPendingShrinkCap(cap);
          } else {
            store.setCapacity(cap);
          }
        }}
        onToggleSound={() =>
          store.updateSettings({ soundEnabled: !store.state.settings.soundEnabled })
        }
        onSelectTheme={store.setTheme}
        onOpenPro={() => setProOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
      />

      {/* Desktop Top Segmented Nav + Main Container */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-28 sm:pb-10">
        {/* Desktop Tab Switcher */}
        <div className="mb-4 hidden sm:flex items-center justify-between">
          <nav
            className="inline-flex rounded-2xl border p-1"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            {[
              { id: 'today' as ActiveTab, label: 'Today’s Bento', icon: LayoutGrid },
              {
                id: 'routines' as ActiveTab,
                label: `Routines (${store.routines.filter((r) => r.enabled).length})`,
                icon: Repeat,
              },
              {
                id: 'pantry' as ActiveTab,
                label: `Pantry (${store.state.pantry.length})`,
                icon: Archive,
              },
              { id: 'journal' as ActiveTab, label: 'Journal', icon: BarChart3 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'transparent',
                    color: active ? 'var(--accent-text)' : 'var(--text-muted)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {!proActive && (
            <button
              type="button"
              onClick={() => setProOpen(true)}
              className="rounded-xl border px-3 py-1.5 text-xs font-bold transition hover:opacity-80"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              ✨ Unlock Pro Chef
            </button>
          )}
        </div>

        {/* Active View */}
        {activeTab === 'today' && (
          <div className="space-y-4">
            <CapacityMeter
              blocks={store.todayBox.blocks}
              capacityMinutes={store.todayBox.capacityMinutes}
              packedMinutes={store.packedMinutes}
              sealedMinutes={store.sealedMinutes}
              overflowShake={overflowShake}
            />

            {activeTimer && activeBlock && (
              <ActiveTimerBar
                timer={activeTimer}
                block={activeBlock}
                remainingSeconds={store.timerRemainingSeconds}
                onPause={store.pauseTimer}
                onResume={store.resumeTimer}
                onExtend={store.extendTimer}
                onSeal={(id) => store.toggleSealBlock(id)}
                onStop={store.stopTimer}
                onParkThought={(thought) => store.addToPantry(thought, 30, 'admin')}
              />
            )}

            <QuickPackBar
              todayKey={store.todayKey}
              onPack={(title, minutes, flavor, project) => {
                const res = store.addBlock(title, minutes, flavor, project);
                if (!res.ok && res.reason === 'full') triggerShake();
                return res;
              }}
              onSendToPantry={(title, minutes, flavor, project) => {
                store.addToPantry(title, minutes, flavor, project);
                showToast('Saved to Tomorrow’s Pantry!');
              }}
              onBulkImport={(items, target) => {
                const res = store.importBulkBlocks(items, target);
                if (res.packed + res.pantried === 0) {
                  showToast('No matching tasks found to import.');
                } else {
                  showToast(
                    `Imported ${res.packed} to Today${res.pantried ? ` & ${res.pantried} to Pantry` : ''}!`
                  );
                }
              }}
            />

            <BentoTray
              blocks={store.todayBox.blocks}
              capacityMinutes={store.todayBox.capacityMinutes}
              packedMinutes={store.packedMinutes}
              activeBlockId={activeBlock?.id ?? null}
              onStartFocus={store.startTimer}
              onToggleSeal={store.toggleSealBlock}
              onSendToPantry={(id) => {
                store.sendToPantry(id);
                showToast('Moved to Tomorrow’s Pantry');
              }}
              onDelete={store.deleteBlock}
              onUpdate={(id, patch) => {
                const res = store.updateBlock(id, patch);
                if (!res.ok && res.reason === 'full') {
                  triggerShake();
                  showToast('Not enough room in today’s Bento to enlarge!');
                }
                return res;
              }}
              onMoveStep={store.moveBlockStep}
              onReorder={store.reorderBlocks}
              onLoadSample={store.loadSampleBento}
              onRepackDay={store.repackDay}
              hasPantryItems={store.state.pantry.length > 0}
              onAutoPack={() => {
                const count = store.autoPackFromPantry();
                if (count === 0) {
                  showToast('No Pantry items fit in remaining box space.');
                }
              }}
            />
          </div>
        )}

        {activeTab === 'routines' && (
          <RoutinesView
            routines={store.routines}
            todayRoutineIds={
              new Set(
                store.todayBox.blocks
                  .map((b) => b.routineId)
                  .filter((id): id is string => Boolean(id))
              )
            }
            onAddRoutine={store.addRoutine}
            onToggleRoutine={store.toggleRoutine}
            onUpdateRoutine={store.updateRoutine}
            onDeleteRoutine={store.deleteRoutine}
            onMoveRoutineStep={store.moveRoutineStep}
            onReorderRoutines={store.reorderRoutines}
            onPackToToday={(id) => {
              const res = store.packRoutineToToday(id);
              if (!res.ok && res.reason === 'full') triggerShake();
              return res;
            }}
            onNotify={showToast}
          />
        )}

        {activeTab === 'pantry' && (
          <PantryView
            pantry={store.state.pantry}
            customTemplates={store.state.templates}
            hasTodayBlocks={store.todayBox.blocks.length > 0}
            proUnlocked={proActive}
            onPackToToday={(id) => {
              const res = store.packFromPantry(id);
              if (!res.ok && res.reason === 'full') triggerShake();
              return res;
            }}
            onSplitItem={store.splitPantryItem}
            onDeleteItem={store.deletePantryItem}
            onApplyTemplate={(tpl) => {
              if (store.todayBox.blocks.length > 0) {
                setPendingTemplate(tpl);
              } else {
                store.applyTemplate(tpl, 'replace');
                setActiveTab('today');
                showToast(`Loaded "${tpl.name}" into Today!`);
              }
            }}
            onSaveTodayAsTemplate={store.saveTodayAsTemplate}
            onDeleteTemplate={store.deleteTemplate}
            onOpenPro={() => setProOpen(true)}
            onNotify={showToast}
          />
        )}

        {activeTab === 'journal' && (
          <JournalView
            snapshot={store.state}
            todayBox={store.todayBox}
            stats={store.stats}
            canInstallPWA={Boolean(installEvent)}
            proActive={proActive}
            onInstallPWA={handleInstallPWA}
            onActivateRestShield={store.activateRestShield}
            onRestoreSnapshot={store.restoreSnapshot}
            onResetLocalData={store.resetAllLocalData}
            onOpenPro={() => setProOpen(true)}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-md sm:hidden pb-safe"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 92%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 pt-1.5">
          {[
            { id: 'today' as ActiveTab, label: 'Today', icon: LayoutGrid },
            {
              id: 'routines' as ActiveTab,
              label: 'Routines',
              icon: Repeat,
              badge: store.routines.filter((r) => r.enabled).length,
            },
            {
              id: 'pantry' as ActiveTab,
              label: 'Pantry',
              icon: Archive,
              badge: store.state.pantry.length,
            },
            { id: 'journal' as ActiveTab, label: 'Journal', icon: BarChart3 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition"
                style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {tab.badge ? (
                    <span
                      className="absolute -right-2.5 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-black"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                    >
                      {tab.badge}
                    </span>
                  ) : null}
                </div>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast / Undo Pill (positioned safely above mobile bottom nav) */}
      {(store.undoEntry || toast) && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-full px-4 py-2 text-xs font-bold shadow-xl sm:bottom-6 animate-bento-pop"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
        >
          <span className="truncate">
            {store.undoEntry ? store.undoEntry.label : toast}
          </span>
          {store.undoEntry && (
            <button
              type="button"
              onClick={() => {
                store.undoLast();
                showToast('Restored!');
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider transition hover:bg-white/30 active:scale-95"
            >
              <RotateCcw className="h-3 w-3" />
              Undo
            </button>
          )}
        </div>
      )}

      <TemplateConfirmModal
        template={pendingTemplate}
        todayBlockCount={store.todayBox.blocks.length}
        todaySealedCount={store.todayBox.blocks.filter((b) => b.sealed).length}
        todayCapacity={store.todayBox.capacityMinutes}
        todayPackedMinutes={store.packedMinutes}
        onReplace={() => {
          if (!pendingTemplate) return;
          store.applyTemplate(pendingTemplate, 'replace');
          setPendingTemplate(null);
          setActiveTab('today');
        }}
        onAppend={(sendOverflowToPantry) => {
          if (!pendingTemplate) return;
          store.applyTemplate(
            pendingTemplate,
            sendOverflowToPantry ? 'append-overflow-to-pantry' : 'append'
          );
          setPendingTemplate(null);
          setActiveTab('today');
          showToast(
            sendOverflowToPantry
              ? 'Appended what fits & sent excess to Pantry!'
              : 'Appended template blocks to Today!'
          );
        }}
        onCancel={() => setPendingTemplate(null)}
      />

      <ShrinkCapacityModal
        targetCapacity={pendingShrinkCap}
        {...(() => {
          if (!pendingShrinkCap) return { excessCount: 0, excessMinutes: 0 };
          const sealedUsed = store.todayBox.blocks
            .filter((b) => b.sealed)
            .reduce((s, b) => s + b.minutes, 0);
          let used = sealedUsed;
          let excessCount = 0;
          let excessMinutes = 0;
          for (const b of store.todayBox.blocks.filter((x) => !x.sealed)) {
            if (used + b.minutes <= pendingShrinkCap) {
              used += b.minutes;
            } else {
              excessCount++;
              excessMinutes += b.minutes;
            }
          }
          return { excessCount, excessMinutes };
        })()}
        onConfirm={() => {
          if (!pendingShrinkCap) return;
          store.setCapacity(pendingShrinkCap, true);
          setPendingShrinkCap(null);
        }}
        onCancel={() => setPendingShrinkCap(null)}
      />

      <ProModal
        open={proOpen}
        pro={store.state.pro}
        onClose={() => setProOpen(false)}
        onUnlock={(key) => {
          store.unlockPro(key);
          showToast('Welcome to Pro Chef! All themes & tools unlocked.');
        }}
        onStartTrial={() => {
          store.startProTrial();
          showToast('7-Day Pro Trial activated! Enjoy all Pro features.');
        }}
      />

      <AuthModal
        open={authOpen}
        isConfigured={cloudSync.isConfigured}
        user={cloudSync.user}
        syncStatus={cloudSync.syncStatus}
        lastSyncedAt={cloudSync.lastSyncedAt}
        syncError={cloudSync.syncError}
        onClose={() => setAuthOpen(false)}
        onSendMagicLink={cloudSync.sendMagicLink}
        onSignInWithGoogle={cloudSync.signInWithGoogle}
        onSignOut={cloudSync.signOut}
        onSyncNow={cloudSync.syncNow}
      />
    </div>
  );
}

export default App;
