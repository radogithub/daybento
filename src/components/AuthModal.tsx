import React, { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SyncStatus } from '../store/sync';

interface AuthModalProps {
  open: boolean;
  isConfigured: boolean;
  user: User | null;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  onClose: () => void;
  onSendMagicLink: (email: string) => Promise<{ error?: string }>;
  onSignInWithGoogle: () => Promise<{ error?: string }>;
  onSignOut: () => Promise<void>;
  onSyncNow: () => Promise<void>;
}

function formatSyncTime(iso: string | null): string {
  if (!iso) return 'Not yet synced';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'Recently';
  }
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  isConfigured,
  user,
  syncStatus,
  lastSyncedAt,
  syncError,
  onClose,
  onSendMagicLink,
  onSignInWithGoogle,
  onSignOut,
  onSyncNow,
}) => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [magicSentTo, setMagicSentTo] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleMagicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    const res = await onSendMagicLink(email.trim());
    setSubmitting(false);
    if (res.error) {
      setErrorMsg(res.error);
    } else {
      setMagicSentTo(email.trim());
    }
  };

  const handleGoogle = async () => {
    if (googleLoading) return;
    setGoogleLoading(true);
    setErrorMsg(null);
    const res = await onSignInWithGoogle();
    if (res.error) {
      setGoogleLoading(false);
      setErrorMsg(res.error);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative z-10 w-full max-w-md rounded-3xl border p-6 shadow-2xl animate-bento-pop"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl border transition hover:opacity-80"
          style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
          aria-label="Close cloud sync modal"
        >
          <X className="h-4 w-4" />
        </button>

        {user ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-2xl text-base font-black"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                {(user.email?.[0] ?? 'B').toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold">Cloud Sync Active</h2>
                <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                  {user.email ?? 'Signed-in account'}
                </p>
              </div>
            </div>

            <div
              className="rounded-2xl border p-4 space-y-2.5"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Status</span>
                <span className="inline-flex items-center gap-1.5 font-bold">
                  {syncStatus === 'syncing' && (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Syncing…
                    </>
                  )}
                  {syncStatus === 'synced' && (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Synced
                    </>
                  )}
                  {syncStatus === 'offline' && (
                    <>
                      <CloudOff className="h-3.5 w-3.5 text-amber-500" /> Offline (saved locally)
                    </>
                  )}
                  {syncStatus === 'error' && (
                    <>
                      <CloudOff className="h-3.5 w-3.5 text-rose-500" /> Sync paused
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span style={{ color: 'var(--text-muted)' }}>Last synced</span>
                <span className="font-medium">{formatSyncTime(lastSyncedAt)}</span>
              </div>

              {syncError && (
                <p className="text-xs text-rose-500 pt-1">{syncError}</p>
              )}
            </div>

            <p className="flex items-start gap-2 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-500" />
              <span>
                Offline-first: your Bento is always saved to IndexedDB first and syncs automatically
                across your devices when online.
              </span>
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void onSyncNow()}
                disabled={syncStatus === 'syncing'}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border px-4 py-2.5 text-xs font-bold transition active:scale-95 disabled:opacity-50"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                Sync Now
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onSignOut();
                  onClose();
                }}
                className="flex items-center justify-center gap-1.5 rounded-2xl border px-4 py-2.5 text-xs font-bold text-rose-500 transition hover:opacity-80 active:scale-95"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-2xl border"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
              >
                <Cloud className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold">Optional Cloud Sync</h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Sync your Bento across phone & desktop for free
                </p>
              </div>
            </div>

            {!isConfigured ? (
              <div
                className="rounded-2xl border p-4 text-xs space-y-2 leading-relaxed"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
              >
                <p className="font-bold">Local-First Mode Active</p>
                <p style={{ color: 'var(--text-muted)' }}>
                  Supabase environment variables (<code>VITE_SUPABASE_URL</code> and{' '}
                  <code>VITE_SUPABASE_ANON_KEY</code>) are not configured yet. Your Bento still works
                  100% offline in IndexedDB!
                </p>
              </div>
            ) : magicSentTo ? (
              <div
                className="rounded-2xl border p-4 text-center space-y-2"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
              >
                <Mail className="mx-auto h-7 w-7 text-emerald-500" />
                <p className="text-sm font-bold">Magic Link Sent!</p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  We sent a one-click sign-in link to <strong>{magicSentTo}</strong>. Open it on
                  this device to enable cloud sync.
                </p>
                <button
                  type="button"
                  onClick={() => setMagicSentTo(null)}
                  className="mt-2 text-xs font-bold underline"
                >
                  Use a different email
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void handleGoogle()}
                  disabled={googleLoading}
                  className="flex w-full items-center justify-center gap-2.5 rounded-2xl border px-4 py-2.5 text-xs font-bold transition hover:opacity-90 active:scale-[0.99] disabled:opacity-60"
                  style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                >
                  {googleLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                  )}
                  Continue with Google
                </button>

                <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  <div className="h-px flex-1" style={{ backgroundColor: 'var(--border)' }} />
                  <span>or email magic link</span>
                  <div className="h-px flex-1" style={{ backgroundColor: 'var(--border)' }} />
                </div>

                <form onSubmit={handleMagicSubmit} className="space-y-2.5">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-2xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2"
                    style={{
                      backgroundColor: 'var(--surface-2)',
                      borderColor: 'var(--border)',
                    }}
                  />
                  <button
                    type="submit"
                    disabled={submitting || !email.trim()}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition active:scale-[0.99] disabled:opacity-50"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Mail className="h-4 w-4" />
                    )}
                    Send Magic Link
                  </button>
                </form>

                {errorMsg && (
                  <p className="text-xs text-rose-500 text-center">{errorMsg}</p>
                )}

                <p className="text-[11px] text-center leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Your existing offline Bento will automatically merge with your cloud account—nothing
                  is ever overwritten.
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
