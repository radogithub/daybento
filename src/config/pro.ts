import { ThemeId, THEME_META } from '../types/bento';

/**
 * Single source of truth for Free vs Pro Chef Pass boundaries.
 */
export const PRO_PASS = {
  name: 'DayBento Pro Chef Pass',
  priceLabel: '$12',
  billingPeriod: 'One-time unlock • Lifetime on your account & devices',
  checkoutUrl:
    'https://buy.polar.sh/polar_cl_CpUH8iBRK4unQK9OvpuhmrO2ua8Y8UGOhbNhd1sn2wu',
  perks: [
    '7 Collectible Themes (Cool Graphite, Nordic Fog, Espresso Linen, Deep Spruce & more)',
    'Save & reload unlimited custom Meal Prep Templates',
    'Pantry Rollover Insights for bounced tasks',
    '.ICS Calendar Export for today’s packed Bento',
  ],
} as const;

export function isThemePro(theme: ThemeId): boolean {
  return THEME_META[theme].isPro;
}

export function isTemplatePro(index: number): boolean {
  return index > 0;
}
