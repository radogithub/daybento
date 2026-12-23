import { RoutineItem } from '../types/bento';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function daysInMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

export function doesRoutineMatchDate(routine: RoutineItem, dateKey: string): boolean {
  if (!routine.enabled) return false;
  const recurrence = routine.recurrence ?? 'daily';
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return false;

  if (recurrence === 'daily') {
    return true;
  }

  if (recurrence === 'weekly') {
    const dow = new Date(y, m - 1, d).getDay();
    const days = routine.weekdays && routine.weekdays.length > 0 ? routine.weekdays : [dow];
    return days.includes(dow);
  }

  if (recurrence === 'monthly') {
    const targetDay = routine.dayOfMonth ?? 1;
    const clamped = Math.min(targetDay, daysInMonth(y, m));
    return d === clamped;
  }

  if (recurrence === 'yearly') {
    if (!routine.targetDate) return false;
    const [, tm, td] = routine.targetDate.split('-').map(Number);
    if (!tm || !td) return false;
    const clamped = Math.min(td, daysInMonth(y, m));
    return m === tm && d === clamped;
  }

  if (recurrence === 'once') {
    return routine.targetDate === dateKey;
  }

  return false;
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function formatRecurrenceLabel(routine: RoutineItem): string {
  const rec = routine.recurrence ?? 'daily';
  if (rec === 'daily') return 'Every day';
  if (rec === 'weekly') {
    const days = (routine.weekdays ?? []).slice().sort((a, b) => a - b);
    if (days.length === 0) return 'Weekly';
    return `Weekly (${days.map((d) => WEEKDAY_SHORT[d]).join(', ')})`;
  }
  if (rec === 'monthly') {
    return `Monthly (${ordinal(routine.dayOfMonth ?? 1)})`;
  }
  if (rec === 'yearly') {
    if (!routine.targetDate) return 'Yearly';
    const [, m, d] = routine.targetDate.split('-').map(Number);
    return `Yearly (${MONTH_SHORT[(m ?? 1) - 1]} ${d})`;
  }
  if (rec === 'once') {
    if (!routine.targetDate) return 'One-time';
    const [y, m, d] = routine.targetDate.split('-').map(Number);
    return `On ${MONTH_SHORT[(m ?? 1) - 1]} ${d}, ${y}`;
  }
  return 'Every day';
}

export function getMonthGrid(
  year: number,
  monthIndex: number
): Array<{ dateKey: string; day: number; inMonth: boolean }> {
  const firstDow = new Date(year, monthIndex, 1).getDay();
  const totalDays = new Date(year, monthIndex + 1, 0).getDate();
  const cells: Array<{ dateKey: string; day: number; inMonth: boolean }> = [];

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const toKey = (dt: Date) =>
    `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;

  for (let i = firstDow - 1; i >= 0; i--) {
    const dt = new Date(year, monthIndex, -i);
    cells.push({ dateKey: toKey(dt), day: dt.getDate(), inMonth: false });
  }
  for (let d = 1; d <= totalDays; d++) {
    const dt = new Date(year, monthIndex, d);
    cells.push({ dateKey: toKey(dt), day: d, inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1];
    const [ly, lm, ld] = last.dateKey.split('-').map(Number);
    const nextDt = new Date(ly, lm - 1, ld + 1);
    cells.push({ dateKey: toKey(nextDt), day: nextDt.getDate(), inMonth: false });
  }

  return cells;
}

export { WEEKDAY_SHORT, MONTH_SHORT };
