import { useEffect, useState } from 'react';
import { Archive, BarChart3, LayoutGrid, Repeat } from 'lucide-react';
import { ActiveTab } from './types/bento';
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
import { useCloudSync } from './hooks/useCloudSync';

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

  // Capture PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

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
    <div className="min-h-screen flex flex-col">
      <Header
        dateKey={store.todayKey}
        capacityMinutes={store.todayBox.capacityMinutes}
        streak={store.stats.streak}
        soundEnabled={store.state.settings.soundEnabled}
        theme={store.state.settings.theme}
        proUnlocked={store.state.pro.unlocked}
        isSignedIn={Boolean(cloudSync.user)}
        syncStatus={cloudSync.syncStatus}
        onSelectCapacity={store.setCapacity}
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

          {!store.state.pro.unlocked && (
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
              />
            )}

            <QuickPackBar
              onPack={(title, minutes, flavor) => {
                const res = store.addBlock(title, minutes, flavor);
                if (!res.ok && res.reason === 'full') triggerShake();
                return res;
              }}
              onSendToPantry={(title, minutes, flavor) => {
                store.addToPantry(title, minutes, flavor);
                showToast('Saved to Tomorrow’s Pantry!');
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
            onDeleteRoutine={store.deleteRoutine}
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
            proUnlocked={store.state.pro.unlocked}
            onPackToToday={(id) => {
              const res = store.packFromPantry(id);
              if (!res.ok && res.reason === 'full') triggerShake();
              return res;
            }}
            onSplitItem={store.splitPantryItem}
            onDeleteItem={store.deletePantryItem}
            onApplyTemplate={(tpl) => {
              store.applyTemplate(tpl);
              setActiveTab('today');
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
            onInstallPWA={handleInstallPWA}
            onActivateRestShield={store.activateRestShield}
            onRestoreSnapshot={store.restoreSnapshot}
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

      {/* Toast Pill */}
      {toast && (
        <div
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-xs font-bold shadow-xl sm:bottom-6 animate-bento-pop"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
        >
          {toast}
        </div>
      )}

      <ProModal
        open={proOpen}
        proUnlocked={store.state.pro.unlocked}
        onClose={() => setProOpen(false)}
        onUnlock={(key) => {
          store.unlockPro(key);
          showToast('Welcome to Pro Chef! All themes & tools unlocked.');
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
