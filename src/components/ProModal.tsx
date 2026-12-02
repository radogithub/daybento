import React, { useState } from 'react';
import { Check, Crown, ExternalLink, KeyRound, X } from 'lucide-react';

interface ProModalProps {
  open: boolean;
  proUnlocked: boolean;
  onClose: () => void;
  onUnlock: (licenseKey: string) => void;
}

// Replace with your live Polar.sh checkout link in Phase 5
const CHECKOUT_URL = 'https://buy.polar.sh/polar_cl_CpUH8iBRK4unQK9OvpuhmrO2ua8Y8UGOhbNhd1sn2wu';

export const ProModal: React.FC<ProModalProps> = ({
  open,
  proUnlocked,
  onClose,
  onUnlock,
}) => {
  const [keyInput, setKeyInput] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  if (!open) return null;

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyInput.trim();
    if (cleaned.length < 8) {
      setError('Please enter a valid license key (e.g., CHEF-DEMO-2026).');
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

      if (res.ok) {
        const data = (await res.json()) as { valid?: boolean; error?: string };
        if (data.valid) {
          onUnlock(cleaned);
          onClose();
          return;
        }
        setError(data.error || 'Invalid license key.');
        return;
      }

      // Local Vite dev/preview fallback when Cloudflare Pages Function is not mounted
      if (res.status === 404 && cleaned === 'CHEF-DEMO-2026') {
        onUnlock(cleaned);
        onClose();
        return;
      }

      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      setError(errData.error || 'Could not validate license key.');
    } catch {
      if (cleaned === 'CHEF-DEMO-2026') {
        onUnlock(cleaned);
        onClose();
      } else {
        setError('Offline: connect to the internet to validate your license key.');
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div
        className="relative w-full max-w-md rounded-3xl border p-6 shadow-2xl animate-bento-pop"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl opacity-60 hover:opacity-100"
          aria-label="Close Pro modal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold">DayBento Pro Chef Pass</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              One-time \$12 unlock • Local-first forever
            </p>
          </div>
        </div>

        <ul className="mt-5 space-y-2.5 text-xs">
          {[
            '4 Collectible Aesthetics (Matcha Ceramic, Sakura, Retro DMG, Obsidian Neon)',
            'Unlimited Meal Prep Day Templates (save & 1-tap reload routines)',
            'Pantry Rollover Insights for chronic procrastinated tasks',
            '.ICS Calendar Export for today’s packed Bento blocks',
          ].map((perk) => (
            <li key={perk} className="flex items-start gap-2">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
              <span>{perk}</span>
            </li>
          ))}
        </ul>

        {proUnlocked ? (
          <div className="mt-5 rounded-2xl bg-emerald-500/15 p-3 text-center text-xs font-bold text-emerald-600 dark:text-emerald-400">
            ✓ Pro Chef Pass is active on this device!
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <a
              href={CHECKOUT_URL}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-bold shadow-sm transition active:scale-95"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              <span>Get Pro License Key (\$12)</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <form onSubmit={handleActivate} className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 opacity-50" />
                  <input
                    type="text"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    placeholder="Paste license key (test: CHEF-DEMO-2026)"
                    className="w-full rounded-xl border py-2 pl-8 pr-3 text-xs outline-none"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  />
                </div>
                <button
                  type="submit"
                  disabled={verifying}
                  className="rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 disabled:opacity-50"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {verifying ? 'Checking…' : 'Activate'}
                </button>
              </div>
              {error && <p className="text-[11px] font-medium text-rose-500">{error}</p>}
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
