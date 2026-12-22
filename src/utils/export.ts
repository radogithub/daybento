import { BentoStateSnapshot, DayBox, FLAVOR_META } from '../types/bento';
import { formatFriendlyDate, formatMinutes } from './time';

export function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportBackupJSON(snapshot: BentoStateSnapshot) {
  const filename = `daybento-backup-${snapshot.lastActiveDate}.json`;
  downloadFile(filename, JSON.stringify(snapshot, null, 2), 'application/json');
}

export function parseBackupJSON(raw: string): BentoStateSnapshot | null {
  try {
    const parsed = JSON.parse(raw) as Partial<BentoStateSnapshot>;
    if (
      parsed &&
      parsed.version === 1 &&
      typeof parsed.days === 'object' &&
      Array.isArray(parsed.pantry) &&
      typeof parsed.settings === 'object'
    ) {
      return parsed as BentoStateSnapshot;
    }
    return null;
  } catch {
    return null;
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatICSDate(date: Date): string {
  return (
    `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}T` +
    `${pad2(date.getHours())}${pad2(date.getMinutes())}00`
  );
}

export function exportDayICS(day: DayBox) {
  const [y, m, d] = day.date.split('-').map(Number);
  let cursor = new Date(y, m - 1, d, 9, 0, 0); // Start schedule at 9:00 AM local

  const events = day.blocks.map((block) => {
    const start = new Date(cursor);
    const end = new Date(cursor.getTime() + block.minutes * 60_000);
    cursor = end;

    const flavor = FLAVOR_META[block.flavor].label;
    const summary = `${block.sealed ? '✓ ' : ''}${block.title} (${block.minutes}m)`;
    return [
      'BEGIN:VEVENT',
      `UID:${block.id}@daybento.app`,
      `DTSTAMP:${formatICSDate(new Date())}`,
      `DTSTART:${formatICSDate(start)}`,
      `DTEND:${formatICSDate(end)}`,
      `SUMMARY:${summary.replace(/[,;\\]/g, ' ')}`,
      `DESCRIPTION:DayBento Flavor: ${flavor}`,
      'END:VEVENT',
    ].join('\r\n');
  });

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DayBento//Visual Time-Boxing//EN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  downloadFile(`daybento-${day.date}.ics`, ics, 'text/calendar;charset=utf-8');
}

export function buildDayReceiptText(day: DayBox, streak: number): string {
  const sealed = day.blocks.filter((b) => b.sealed);
  const sealedMins = sealed.reduce((acc, b) => acc + b.minutes, 0);
  const lines = [
    `🍱 DayBento Receipt — ${formatFriendlyDate(day.date)}`,
    `Packed: ${sealed.length}/${day.blocks.length} blocks • ${formatMinutes(sealedMins)} sealed`,
    `Streak: 🔥 ${streak} day${streak === 1 ? '' : 's'}`,
    '',
    ...day.blocks.map(
      (b) => `${b.sealed ? '✅' : '⬜'} [${b.minutes}m] ${FLAVOR_META[b.flavor].emoji} ${b.title}`
    ),
  ];
  return lines.join('\n');
}

export function exportJournalCSV(snapshot: BentoStateSnapshot) {
  const rows: string[] = ['date,title,minutes,flavor,sealed,bounced_count'];
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;

  for (const date of Object.keys(snapshot.days).sort()) {
    const day = snapshot.days[date];
    const allBlocks = [...(day.archivedSealed ?? []), ...day.blocks];
    for (const b of allBlocks) {
      rows.push(
        [
          date,
          esc(b.title),
          String(b.minutes),
          FLAVOR_META[b.flavor].label,
          b.sealed ? 'true' : 'false',
          String(b.bouncedCount),
        ].join(',')
      );
    }
  }

  downloadFile(
    `daybento-journal-${snapshot.lastActiveDate}.csv`,
    rows.join('\n'),
    'text/csv;charset=utf-8'
  );
}
