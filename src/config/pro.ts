import { ProState, ThemeId, THEME_META } from '../types/bento';

export const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Single source of truth for Free vs Pro Chef Pass boundaries.
 */
export const PRO_PASS = {
  name: 'DayBento Pro Chef Pass',
  priceLabel: '$6/mo',
  billingPeriod: 'Flexible Monthly ($6/mo), Annual ($49/yr), or Lifetime ($79)',
  checkoutUrl:
    'https://buy.polar.sh/polar_cl_CpUH8iBRK4unQK9OvpuhmrO2ua8Y8UGOhbNhd1sn2wu',
  plans: [
    { id: 'monthly', label: 'Monthly', price: '$6/mo', note: 'Cancel anytime' },
    { id: 'annual', label: 'Annual', price: '$49/yr', note: 'Save 32%' },
    { id: 'lifetime', label: 'Lifetime', price: '$79', note: 'Pay once' },
  ],
  perks: [
    '7 Collectible Themes (Cool Graphite, Nordic Fog, Espresso Linen, Deep Spruce & more)',
    'Save & reload unlimited custom Meal Prep Templates',
    'Client / Project Tags & Billable Time CSV/Print Reports',
    'Pantry Rollover Insights & .ICS Calendar Export',
  ],
  comparison: [
    { feature: 'Today’s Bento, Capacity & Focus Timer', free: true, pro: true },
    { feature: 'Daily & Calendar Routines + Cloud Sync', free: true, pro: true },
    { feature: 'Brain-Dump, Auto-Pack & .ICS Meeting Import', free: true, pro: true },
    { feature: '7 Collectible Professional Themes', free: false, pro: true },
    { feature: 'Unlimited Custom Templates', free: false, pro: true },
    { feature: 'Client / Project Time Reports & .ICS Export', free: false, pro: true },
  ],
} as const;

export function isTrialActive(pro: ProState): boolean {
  if (pro.unlocked || !pro.trialStartedAt) return false;
  return Date.now() - pro.trialStartedAt < TRIAL_DURATION_MS;
}

export function getTrialDaysLeft(pro: ProState): number {
  if (!pro.trialStartedAt) return 0;
  const msLeft = TRIAL_DURATION_MS - (Date.now() - pro.trialStartedAt);
  return Math.max(0, Math.ceil(msLeft / 86_400_000));
}

export function isProActive(pro: ProState): boolean {
  return pro.unlocked || isTrialActive(pro);
}

export function isThemePro(theme: ThemeId): boolean {
  return THEME_META[theme].isPro;
}

export function isTemplatePro(index: number): boolean {
  return index > 0;
}
