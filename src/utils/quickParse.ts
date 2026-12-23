import { BlockFlavor, BlockSize } from '../types/bento';

export interface ParsedQuickPack {
  title: string;
  minutes?: BlockSize;
  flavor?: BlockFlavor;
  project?: string;
  hasTokens: boolean;
}

const FLAVOR_KEYWORDS: Array<{ pattern: RegExp; flavor: BlockFlavor }> = [
  { pattern: /\b(deep|focus)\b/i, flavor: 'deep' },
  { pattern: /\b(admin|email|inbox|chore)\b/i, flavor: 'admin' },
  { pattern: /\b(creative|design|write|sketch)\b/i, flavor: 'creative' },
  { pattern: /\b(recharge|rest|break|walk|gym|meditat\w*)\b/i, flavor: 'recharge' },
];

function snapBlockSize(mins: number): BlockSize {
  if (mins <= 22) return 15;
  if (mins <= 45) return 30;
  if (mins <= 75) return 60;
  return 90;
}

/**
 * Parses natural-language shortcuts like "Write report 90m deep" or "Gym 1h recharge".
 * Only overrides duration/flavor when explicit tokens are detected.
 */
export function parseQuickPack(raw: string): ParsedQuickPack {
  let text = raw.trim();
  if (!text) return { title: '', hasTokens: false };

  let minutes: BlockSize | undefined;
  let flavor: BlockFlavor | undefined;
  let project: string | undefined;
  let hasTokens = false;

  // Match #ProjectTag (excluding flavor tags)
  const tagMatches = text.match(/#([a-zA-Z0-9_-]{2,24})/g);
  if (tagMatches) {
    for (const fullTag of tagMatches) {
      const name = fullTag.slice(1);
      if (/^(deep|admin|creative|recharge)$/i.test(name)) continue;
      project = name;
      hasTokens = true;
      text = text.replace(fullTag, ' ').replace(/\s+/g, ' ').trim();
      break;
    }
  }

  // Match explicit duration like "90m", "30 min", "1h", "1.5h"
  const durMatch = text.match(/(?:^|\s)(\d+(?:\.\d+)?)\s*(m|min|mins|h|hr|hrs)(?=\s|$)/i);
  if (durMatch) {
    const val = parseFloat(durMatch[1]);
    const unit = durMatch[2].toLowerCase();
    const rawMins = unit.startsWith('h') ? Math.round(val * 60) : Math.round(val);
    if (rawMins > 0) {
      minutes = snapBlockSize(rawMins);
      hasTokens = true;
      text = text.replace(durMatch[0], ' ').replace(/\s+/g, ' ').trim();
    }
  }

  // Match explicit trailing or standalone flavor tag (#deep or word at end)
  const trailingFlavor = text.match(/\s#?(deep|admin|creative|recharge)$/i);
  if (trailingFlavor) {
    flavor = trailingFlavor[1].toLowerCase() as BlockFlavor;
    hasTokens = true;
    text = text.slice(0, trailingFlavor.index).trim();
  } else {
    for (const rule of FLAVOR_KEYWORDS) {
      if (rule.pattern.test(text)) {
        flavor = rule.flavor;
        break;
      }
    }
  }

  return {
    title: text || raw.trim(),
    minutes,
    flavor,
    project,
    hasTokens,
  };
}
