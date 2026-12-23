import React, { useState } from 'react';
import { Check, Crown, ExternalLink, KeyRound, Sparkles, X } from 'lucide-react';
import { ProState } from '../types/bento';
import { PRO_PASS, getTrialDaysLeft, isTrialActive } from '../config/pro';

interface ProModalProps {
  open: boolean;
  pro: ProState;
  onClose: () => void;
  onUnlock: (licenseKey: string) => void;
  onStartTrial: () => void;
}

export const ProModal: React.FC<ProModalProps> = ({
  open,
  pro,
  onClose,
  onUnlock,
  onStartTrial,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'annual' | 'lifetime'>('annual');
  const [keyInput, setKeyInput] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  if (!open) return null;

  const trialActive = isTrialActive(pro);
  const trialDaysLeft = getTrialDaysLeft(pro);
  const canStartTrial = !pro.unlocked && !pro.trialStartedAt;
  const currentPlan = PRO_PASS.plans.find((p) => p.id === selectedPlan) ?? PRO_PASS.plans[1];

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyInput.trim();
    if (cleaned.length < 8) {
      setError('Please enter a valid license key.');
      return;
    }

    setError('');
    setVerifying(true);
    try {
      const res = await fetch('/api/validate-license', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ licenseKey: cleaned }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        valid?: boolean;
        error?: string;
      };

      if (res.ok && data.valid) {
        onUnlock(cleaned);
        onClose();
        return;
      }

      setError(data.error || 'Invalid, revoked, or expired license key.');
    } catch {
      setError('Unable to reach license server. Please check your connection and try again.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-modal-title"
    >
      <div
        className="relative my-auto w-full max-w-md rounded-3xl border p-5 sm:p-6 shadow-2xl animate-bento-pop"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl opacity-70 hover:opacity-100"
          aria-label="Close Pro modal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5 pr-8">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <h2 id="pro-modal-title" className="text-lg font-extrabold">
              {PRO_PASS.name}
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {PRO_PASS.billingPeriod}
            </p>
          </div>
        </div>

        {/* Free vs Pro Comparison */}
        <div
          className="mt-4 rounded-2xl border p-3 text-[11px]"
          style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
        >
          <div className="mb-1.5 grid grid-cols-12 font-bold uppercase tracking-wider opacity-70">
            <span className="col-span-8">Feature</span>
            <span className="col-span-2 text-center">Free</span>
            <span className="col-span-2 text-center text-amber-600 dark:text-amber-400">Pro</span>
          </div>
          <div className="space-y-1.5">
            {PRO_PASS.comparison.map((row) => (
              <div key={row.feature} className="grid grid-cols-12 items-center">
                <span className="col-span-8 pr-2 font-medium">{row.feature}</span>
                <span className="col-span-2 text-center">
                  {row.free ? <Check className="mx-auto h-3.5 w-3.5 text-emerald-500" /> : '—'}
                </span>
                <span className="col-span-2 text-center">
                  {row.pro ? <Check className="mx-auto h-3.5 w-3.5 text-emerald-500" /> : '—'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {pro.unlocked ? (
          <div className="mt-5 space-y-3">
            <div className="rounded-2xl bg-emerald-500/15 p-3 text-center text-xs font-bold text-emerald-600 dark:text-emerald-400">
              ✓ Pro Chef Pass is active on your account!
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-2xl border py-2 text-xs font-bold"
              style={{ borderColor: 'var(--border)' }}
            >
              Done
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {trialActive && (
              <div className="rounded-2xl bg-amber-500/15 px-3 py-2 text-center text-xs font-bold text-amber-700 dark:text-amber-300">
                ✨ 7-Day Pro Trial active — {trialDaysLeft} day{trialDaysLeft === 1 ? '' : 's'} left
              </div>
            )}

            {canStartTrial && (
              <button
                type="button"
                onClick={() => {
                  onStartTrial();
                  onClose();
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-amber-500/50 bg-amber-500/10 py-2.5 text-xs font-extrabold text-amber-700 transition hover:bg-amber-500/15 active:scale-95 dark:text-amber-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Start 7-Day Free Pro Trial (No Card Needed)
              </button>
            )}

            {/* Plan Selector */}
            <div className="grid grid-cols-3 gap-1.5">
              {PRO_PASS.plans.map((p) => {
                const active = selectedPlan === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPlan(p.id)}
                    className="rounded-xl border p-2 text-center transition"
                    style={{
                      backgroundColor: active ? 'var(--surface-2)' : 'transparent',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <div className="text-[11px] font-bold">{p.label}</div>
                    <div className="text-xs font-black">{p.price}</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {p.note}
                    </div>
                  </button>
                );
              })}
            </div>

            <a
              href={PRO_PASS.checkoutUrl}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-bold shadow-sm transition active:scale-95"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              <span>
                Upgrade to Pro ({currentPlan.price} {currentPlan.label})
              </span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <div className="pt-1">
              <p
                className="mb-1.5 text-[11px] font-semibold"
                style={{ color: 'var(--text-muted)' }}
              >
                Already purchased? Enter your license key:
              </p>
              <form onSubmit={handleActivate} className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 opacity-50" />
                    <input
                      type="text"
                      value={keyInput}
                      onChange={(e) => {
                        setKeyInput(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Enter your license key"
                      className="w-full rounded-xl border py-2 pl-8 pr-3 text-xs outline-none"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={verifying || !keyInput.trim()}
                    className="rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 disabled:opacity-50"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {verifying ? 'Checking…' : 'Activate'}
                  </button>
                </div>
                {error && (
                  <p className="text-[11px] font-medium text-rose-500" role="alert">
                    {error}
                  </p>
                )}
              </form>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-2xl py-2 text-xs font-semibold opacity-75 hover:opacity-100"
            >
              Not now
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
