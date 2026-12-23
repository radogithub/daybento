import {
  BlockFlavor,
  BlockSize,
  DayBox,
  FLAVOR_META,
  MealTemplate,
} from '../types/bento';
import { formatFriendlyDate, formatMinutes } from './time';
import { parseQuickPack } from './quickParse';

export interface ParsedBulkItem {
  title: string;
  minutes: BlockSize;
  flavor: BlockFlavor;
  project?: string;
}

export function parseBrainDump(raw: string): ParsedBulkItem[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter(Boolean);

  return lines.map((line) => {
    const parsed = parseQuickPack(line);
    return {
      title: parsed.title.slice(0, 120),
      minutes: parsed.minutes ?? 30,
      flavor: parsed.flavor ?? 'deep',
      project: parsed.project,
    };
  });
}

function snapMinutes(mins: number): BlockSize {
  if (mins <= 22) return 15;
  if (mins <= 45) return 30;
  if (mins <= 75) return 60;
  return 90;
}

function parseICSDatetime(val: string): { dateKey: string; totalMinutes: number } | null {
  const m = val.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/);
  if (!m) return null;
  const dateKey = `${m[1]}-${m[2]}-${m[3]}`;
  const hh = m[4] ? Number(m[4]) : 0;
  const mm = m[5] ? Number(m[5]) : 0;
  return { dateKey, totalMinutes: hh * 60 + mm };
}

/**
 * Parses VEVENT entries matching `dateKey` from an .ICS calendar file.
 */
export function parseICSForDate(icsText: string, dateKey: string): ParsedBulkItem[] {
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const events = unfolded.split(/BEGIN:VEVENT/i).slice(1);
  const results: ParsedBulkItem[] = [];

  for (const chunk of events) {
    const body = chunk.split(/END:VEVENT/i)[0] ?? '';
    const summaryMatch = body.match(/^SUMMARY[^:]*:(.*)$/im);
    const dtStartMatch = body.match(/^DTSTART[^:]*:(.*)$/im);
    const dtEndMatch = body.match(/^DTEND[^:]*:(.*)$/im);
    if (!summaryMatch || !dtStartMatch) continue;

    const start = parseICSDatetime(dtStartMatch[1]);
    if (!start || start.dateKey !== dateKey) continue;

    let durMins = 30;
    if (dtEndMatch) {
      const end = parseICSDatetime(dtEndMatch[1]);
      if (end && end.dateKey === dateKey && end.totalMinutes > start.totalMinutes) {
        durMins = end.totalMinutes - start.totalMinutes;
      }
    }

    const title = summaryMatch[1].replace(/\\([,;\\])/g, '$1').trim();
    if (!title) continue;

    results.push({
      title: `📅 ${title}`.slice(0, 120),
      minutes: snapMinutes(durMins),
      flavor: 'admin',
      project: 'Calendar',
    });
  }

  return results;
}

export function buildShareTemplateUrl(template: MealTemplate): string {
  const payload = {
    name: template.name,
    description: template.description,
    capacityMinutes: template.capacityMinutes,
    blocks: template.blocks,
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  const encoded = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${window.location.origin}/?template=${encoded}`;
}

export function parseSharedTemplateFromUrl(): MealTemplate | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('template');
    if (!raw) return null;
    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<MealTemplate>;
    if (!parsed || typeof parsed.name !== 'string' || !Array.isArray(parsed.blocks)) return null;
    return {
      id: `shared-${Date.now().toString(36)}`,
      name: parsed.name.slice(0, 60),
      description:
        typeof parsed.description === 'string'
          ? parsed.description.slice(0, 120)
          : `${parsed.blocks.length} blocks`,
      capacityMinutes:
        parsed.capacityMinutes === 240 ||
        parsed.capacityMinutes === 360 ||
        parsed.capacityMinutes === 480 ||
        parsed.capacityMinutes === 600
          ? parsed.capacityMinutes
          : 360,
      blocks: parsed.blocks.slice(0, 20),
    };
  } catch {
    return null;
  }
}

export function downloadReceiptPNG(day: DayBox, streak: number) {
  const sealed = [...(day.archivedSealed ?? []), ...day.blocks.filter((b) => b.sealed)];
  const items = sealed.length > 0 ? sealed : day.blocks;
  const sealedMins = sealed.reduce((s, b) => s + b.minutes, 0);

  const width = 900;
  const rowH = 54;
  const height = Math.max(480, 270 + items.length * rowH + 80);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Warm paper card background
  ctx.fillStyle = '#FAF7F2';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E3DACB';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(36, 36, width - 72, height - 72, 28);
  ctx.fill();
  ctx.stroke();

  // Header
  ctx.fillStyle = '#1F1D1A';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.fillText('🍱 DayBento Receipt', 72, 102);

  ctx.fillStyle = '#6E675E';
  ctx.font = '20px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${formatFriendlyDate(day.date)}  •  ${formatMinutes(sealedMins)} sealed  •  🔥 ${streak}d streak`,
    72,
    140
  );

  ctx.strokeStyle = '#E3DACB';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(72, 168);
  ctx.lineTo(width - 72, 168);
  ctx.stroke();

  // Rows
  let y = 212;
  for (const b of items.slice(0, 14)) {
    const fl = FLAVOR_META[b.flavor];
    ctx.fillStyle = fl.color;
    ctx.beginPath();
    ctx.roundRect(72, y - 20, 10, 28, 5);
    ctx.fill();

    ctx.fillStyle = b.sealed ? '#059669' : '#6E675E';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(b.sealed ? '✓' : '○', 96, y);

    ctx.fillStyle = '#1F1D1A';
    ctx.font = '600 20px system-ui, -apple-system, sans-serif';
    const label = b.title.length > 44 ? `${b.title.slice(0, 43)}…` : b.title;
    ctx.fillText(label, 128, y);

    ctx.fillStyle = '#6E675E';
    ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
    const meta = `${b.minutes}m • ${fl.label}`;
    const mw = ctx.measureText(meta).width;
    ctx.fillText(meta, width - 72 - mw, y);

    y += rowH;
  }

  // Footer
  ctx.fillStyle = '#6E675E';
  ctx.font = '17px system-ui, -apple-system, sans-serif';
  ctx.fillText('Packed with DayBento — daybento.pages.dev', 72, height - 66);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daybento-receipt-${day.date}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, 'image/png');
}
