import React, { useState } from 'react';
import { Check, Crown, ExternalLink, KeyRound, X } from 'lucide-react';
import { PRO_PASS } from '../config/pro';

interface ProModalProps {
  open: boolean;
  proUnlocked: boolean;
  onClose: () => void;
  onUnlock: (licenseKey: string) => void;
}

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-modal-title"
    >
      <div
        className="relative w-full max-w-md rounded-3xl border p-6 shadow-2xl animate-bento-pop"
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
              {PRO_PASS.priceLabel} • {PRO_PASS.billingPeriod}
            </p>
          </div>
        </div>

        <ul className="mt-5 space-y-2.5 text-xs">
          {PRO_PASS.perks.map((perk) => (
            <li key={perk} className="flex items-start gap-2">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
              <span>{perk}</span>
            </li>
          ))}
        </ul>

        {proUnlocked ? (
          <div className="mt-5 space-y-3">
            <div className="rounded-2xl bg-emerald-500/15 p-3 text-center text-xs font-bold text-emerald-600 dark:text-emerald-400">
              ✓ Pro Chef Pass is active on this device!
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
          <div className="mt-5 space-y-3">
            <a
              href={PRO_PASS.checkoutUrl}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-bold shadow-sm transition active:scale-95"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              <span>Upgrade to Pro ({PRO_PASS.priceLabel} one-time)</span>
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
