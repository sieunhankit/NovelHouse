/**
 * Centralized Google AdSense and display advertising configuration.
 *
 * IMPORTANT:
 * - Advertising is disabled by default (`enabled: false`).
 * - Do NOT invent a publisher ID or slot IDs.
 * - Enable only after AdSense account approval, live domain verification,
 *   valid ads.txt deployment, and Google-certified CMP integration for EEA/UK/CH traffic.
 */

export type AdPlacement =
  | 'novel-detail-after-synopsis'
  | 'listing-mid-grid'
  | 'chapter-mid-break'
  | 'chapter-after-content';

export interface AdSlotConfig {
  id: string;
  label: string;
  minHeightPx: number;
  format: 'auto' | 'horizontal' | 'rectangle';
}

export const ADS_CONFIG = {
  enabled: import.meta.env.PUBLIC_ADS_ENABLED === 'true',
  publisherId: (import.meta.env.PUBLIC_ADSENSE_PUBLISHER_ID || '').trim(),
  consentRequired: import.meta.env.PUBLIC_ADS_CONSENT_REQUIRED !== 'false',
  /**
   * Minimum word count required in a chapter before rendering a mid-chapter ad break
   * (only when advertising is enabled and a valid slot ID is configured).
   */
  minChapterWordsForMidBreak: 1400,
  slots: {
    'novel-detail-after-synopsis': {
      id: '',
      label: 'Advertisement',
      minHeightPx: 100,
      format: 'horizontal',
    },
    'listing-mid-grid': {
      id: '',
      label: 'Advertisement',
      minHeightPx: 100,
      format: 'horizontal',
    },
    'chapter-mid-break': {
      id: '',
      label: 'Advertisement',
      minHeightPx: 250,
      format: 'rectangle',
    },
    'chapter-after-content': {
      id: '',
      label: 'Advertisement',
      minHeightPx: 100,
      format: 'horizontal',
    },
  } satisfies Record<AdPlacement, AdSlotConfig>,
} as const;

export function isAdPlacementActive(placement: AdPlacement): boolean {
  if (!ADS_CONFIG.enabled) return false;
  if (!/^ca-pub-\d{16}$/.test(ADS_CONFIG.publisherId)) return false;
  const slot = ADS_CONFIG.slots[placement];
  return Boolean(slot && /^\d+$/.test(slot.id));
}
