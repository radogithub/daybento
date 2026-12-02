export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function getLastNDaysKeys(n: number): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    keys.push(toDateKey(d));
  }
  return keys;
}

export function getWeekKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const day = date.getDay() || 7; // ISO Monday = 1 .. Sunday = 7
  date.setDate(date.getDate() + 4 - day);
  const yearStart = new Date(date.getFullYear(), 0, 1);
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function formatFriendlyDate(dateKey: string): string {
  const today = getTodayKey();
  if (dateKey === today) {
    return new Date().toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatShortDay(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
  });
}

export function formatMinutes(minutes: number): string {
  if (minutes <= 0) return '0m';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getChefRank(totalSealedMinutes: number): {
  title: string;
  nextTitle: string | null;
  progress: number;
} {
  const hours = totalSealedMinutes / 60;
  const tiers = [
    { min: 0, title: 'Kitchen Apprentice' },
    { min: 5, title: 'Prep Cook' },
    { min: 20, title: 'Line Chef' },
    { min: 50, title: 'Sous Chef' },
    { min: 100, title: 'Head Chef' },
    { min: 250, title: 'Bento Master' },
  ];

  let currentIdx = 0;
  for (let i = 0; i < tiers.length; i++) {
    if (hours >= tiers[i].min) currentIdx = i;
  }

  const current = tiers[currentIdx];
  const next = tiers[currentIdx + 1] ?? null;
  const progress = next
    ? Math.min(1, Math.max(0, (hours - current.min) / (next.min - current.min)))
    : 1;

  return {
    title: current.title,
    nextTitle: next ? `${next.title} (${next.min}h)` : null,
    progress,
  };
}
