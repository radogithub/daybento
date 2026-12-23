export type BlockSize = 15 | 30 | 60 | 90;

export type BlockFlavor = 'deep' | 'admin' | 'creative' | 'recharge';

export type CapacityPreset = 240 | 360 | 480 | 600;

export type ThemeId =
  | 'warm-paper'
  | 'midnight-slate'
  | 'cool-slate'
  | 'nordic-fog'
  | 'espresso-linen'
  | 'deep-spruce'
  | 'matcha-ceramic'
  | 'sakura-cream'
  | 'obsidian-neon';

export type ActiveTab = 'today' | 'routines' | 'pantry' | 'journal';

export interface BentoBlock {
  id: string;
  title: string;
  minutes: BlockSize;
  flavor: BlockFlavor;
  sealed: boolean;
  sealedAt?: number;
  createdAt: number;
  bouncedCount: number;
  routineId?: string;
  project?: string;
}

export type RoutineRecurrence = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'once';

export interface RoutineItem {
  id: string;
  title: string;
  minutes: BlockSize;
  flavor: BlockFlavor;
  enabled: boolean;
  createdAt: number;
  recurrence?: RoutineRecurrence; // defaults to 'daily'
  weekdays?: number[]; // 0 (Sun) - 6 (Sat) for 'weekly'
  dayOfMonth?: number; // 1 - 31 for 'monthly'
  targetDate?: string; // YYYY-MM-DD for 'once' or 'yearly' (uses MM-DD)
  reminderTime?: string; // optional HH:MM (24h)
}

export interface DayBox {
  date: string; // YYYY-MM-DD
  capacityMinutes: CapacityPreset;
  blocks: BentoBlock[];
  archivedSealed?: BentoBlock[];
  routinesApplied?: boolean;
}

export interface PantryItem {
  id: string;
  title: string;
  minutes: BlockSize;
  flavor: BlockFlavor;
  bouncedCount: number;
  createdAt: number;
  project?: string;
}

export interface MealTemplate {
  id: string;
  name: string;
  description: string;
  capacityMinutes: CapacityPreset;
  blocks: Array<{
    title: string;
    minutes: BlockSize;
    flavor: BlockFlavor;
  }>;
  isBuiltIn?: boolean;
}

export interface ActiveTimer {
  blockId: string;
  date: string;
  totalSeconds: number;
  endAt: number | null;
  pausedRemainingSeconds: number | null;
}

export interface ProState {
  unlocked: boolean;
  licenseKey?: string;
  activatedAt?: number;
  trialStartedAt?: number;
}

export interface AppSettings {
  theme: ThemeId;
  soundEnabled: boolean;
  defaultCapacity: CapacityPreset;
  restShieldWeekKey?: string;
  restShieldUsedDate?: string;
}

export interface BentoStateSnapshot {
  version: 1;
  days: Record<string, DayBox>;
  pantry: PantryItem[];
  routines?: RoutineItem[];
  templates: MealTemplate[];
  deletedIds?: Record<string, number>;
  localUpdatedAt?: number;
  settings: AppSettings;
  pro: ProState;
  activeTimer: ActiveTimer | null;
  lastActiveDate: string;
}

export const BLOCK_SIZE_META: Record<
  BlockSize,
  { label: string; tag: string; cols: number }
> = {
  15: { label: '15m', tag: 'Bite', cols: 1 },
  30: { label: '30m', tag: 'Side', cols: 2 },
  60: { label: '60m', tag: 'Main', cols: 4 },
  90: { label: '90m', tag: 'Feast', cols: 6 },
};

export const FLAVOR_META: Record<
  BlockFlavor,
  { label: string; emoji: string; color: string; softBg: string }
> = {
  deep: {
    label: 'Deep Work',
    emoji: '🍣',
    color: '#4F46E5',
    softBg: 'rgba(79, 70, 229, 0.12)',
  },
  admin: {
    label: 'Admin',
    emoji: '🥟',
    color: '#D97706',
    softBg: 'rgba(217, 119, 6, 0.13)',
  },
  creative: {
    label: 'Creative',
    emoji: '🍡',
    color: '#E11D48',
    softBg: 'rgba(225, 29, 72, 0.12)',
  },
  recharge: {
    label: 'Recharge',
    emoji: '🍵',
    color: '#059669',
    softBg: 'rgba(5, 150, 105, 0.12)',
  },
};

export const CAPACITY_OPTIONS: Array<{
  minutes: CapacityPreset;
  label: string;
  subtitle: string;
}> = [
  { minutes: 240, label: '4h', subtitle: 'Half-Day' },
  { minutes: 360, label: '6h', subtitle: 'Maker' },
  { minutes: 480, label: '8h', subtitle: 'Full Day' },
  { minutes: 600, label: '10h', subtitle: 'Crunch' },
];

export const THEME_META: Record<
  ThemeId,
  {
    name: string;
    isPro: boolean;
    isDark: boolean;
    themeColor: string;
    previewBg: string;
    previewAccent: string;
  }
> = {
  'warm-paper': {
    name: 'Warm Paper',
    isPro: false,
    isDark: false,
    themeColor: '#FAF7F2',
    previewBg: '#FAF7F2',
    previewAccent: '#1F1D1A',
  },
  'midnight-slate': {
    name: 'Midnight Slate',
    isPro: false,
    isDark: true,
    themeColor: '#111317',
    previewBg: '#111317',
    previewAccent: '#818CF8',
  },
  'cool-slate': {
    name: 'Cool Graphite',
    isPro: true,
    isDark: false,
    themeColor: '#F1F4F8',
    previewBg: '#F1F4F8',
    previewAccent: '#2563EB',
  },
  'nordic-fog': {
    name: 'Nordic Fog',
    isPro: true,
    isDark: false,
    themeColor: '#ECEFF4',
    previewBg: '#ECEFF4',
    previewAccent: '#1E40AF',
  },
  'espresso-linen': {
    name: 'Espresso Linen',
    isPro: true,
    isDark: false,
    themeColor: '#F6F3EE',
    previewBg: '#F6F3EE',
    previewAccent: '#9A3412',
  },
  'deep-spruce': {
    name: 'Deep Spruce',
    isPro: true,
    isDark: true,
    themeColor: '#0D1614',
    previewBg: '#0D1614',
    previewAccent: '#10B981',
  },
  'matcha-ceramic': {
    name: 'Matcha Ceramic',
    isPro: true,
    isDark: false,
    themeColor: '#EFF5EE',
    previewBg: '#EFF5EE',
    previewAccent: '#2F6F4E',
  },
  'sakura-cream': {
    name: 'Sakura Cream',
    isPro: true,
    isDark: false,
    themeColor: '#FDF3F5',
    previewBg: '#FDF3F5',
    previewAccent: '#BE185D',
  },
  'obsidian-neon': {
    name: 'Obsidian Neon',
    isPro: true,
    isDark: true,
    themeColor: '#09090B',
    previewBg: '#09090B',
    previewAccent: '#22D3EE',
  },
};
