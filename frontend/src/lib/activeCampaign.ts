export const ACTIVE_CAMPAIGN_BRIEF_STORAGE_KEY = 'marketmind-active-campaign-id';
export const ACTIVE_CAMPAIGN_CHANGED_EVENT = 'marketmind:active-campaign-changed';

export function getActiveCampaignId(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(ACTIVE_CAMPAIGN_BRIEF_STORAGE_KEY);
  return raw && raw.trim() ? raw.trim() : null;
}

export function setActiveCampaignId(campaignId: string): void {
  if (typeof window === 'undefined') return;
  const cleaned = campaignId.trim();
  if (!cleaned) return;
  window.localStorage.setItem(ACTIVE_CAMPAIGN_BRIEF_STORAGE_KEY, cleaned);
  window.dispatchEvent(
    new CustomEvent<{ campaignId: string | null }>(ACTIVE_CAMPAIGN_CHANGED_EVENT, {
      detail: { campaignId: cleaned },
    }),
  );
}

export function clearActiveCampaignId(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(ACTIVE_CAMPAIGN_BRIEF_STORAGE_KEY);
  window.dispatchEvent(
    new CustomEvent<{ campaignId: string | null }>(ACTIVE_CAMPAIGN_CHANGED_EVENT, {
      detail: { campaignId: null },
    }),
  );
}
