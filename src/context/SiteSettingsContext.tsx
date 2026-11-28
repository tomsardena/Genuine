import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  SITE_SETTINGS,
  buildMailtoInquiryUrl,
  buildWhatsAppInquiryUrl,
  normalizeWhatsAppDigits,
} from '../data/siteSettings';

export interface LiveSiteSettings {
  companyName: string;
  tagline: string;
  philosophy: string;
  address: string;
  city: string;
  country: string;
  primaryPhone: string;
  secondaryPhone: string;
  whatsappNumber: string;
  primaryEmail: string;
  salesEmail: string;
  workingHours: string;
  facebookUrl: string;
  tripAdvisorUrl: string;
  googleReviewsUrl: string;
}

export const DEFAULT_LIVE_SITE_SETTINGS: LiveSiteSettings = {
  companyName: SITE_SETTINGS.companyName,
  tagline: SITE_SETTINGS.tagline,
  philosophy: SITE_SETTINGS.philosophy,
  address: SITE_SETTINGS.address,
  city: SITE_SETTINGS.city,
  country: SITE_SETTINGS.country,
  primaryPhone: SITE_SETTINGS.primaryPhone,
  secondaryPhone: SITE_SETTINGS.phones[1] || '+20 1022721263',
  whatsappNumber: SITE_SETTINGS.whatsappNumber,
  primaryEmail: SITE_SETTINGS.primaryEmail,
  salesEmail: SITE_SETTINGS.salesEmail,
  workingHours: SITE_SETTINGS.workingHours,
  facebookUrl: SITE_SETTINGS.facebookUrl,
  tripAdvisorUrl: SITE_SETTINGS.tripAdvisorUrl,
  googleReviewsUrl: SITE_SETTINGS.googleReviewsUrl,
};

interface SiteSettingsContextValue {
  settings: LiveSiteSettings;
  whatsappLink: string;
  refreshSettings: () => Promise<void>;
  setSettingsFromAdmin: (next: Partial<LiveSiteSettings>) => void;
  buildWhatsAppUrl: (params: {
    tourTitle?: string;
    tourSlug?: string;
    date?: string;
    travelers?: number | string;
    notes?: string;
  }) => string;
  buildMailtoUrl: (params: {
    tourTitle?: string;
    tourSlug?: string;
    date?: string;
    travelers?: number | string;
    name?: string;
    notes?: string;
  }) => string;
}

const SiteSettingsContext = createContext<SiteSettingsContextValue>({
  settings: DEFAULT_LIVE_SITE_SETTINGS,
  whatsappLink: SITE_SETTINGS.whatsappLink,
  refreshSettings: async () => {},
  setSettingsFromAdmin: () => {},
  buildWhatsAppUrl: (params) => buildWhatsAppInquiryUrl(params),
  buildMailtoUrl: (params) => buildMailtoInquiryUrl(params),
});

function sanitizeHttpsOrFallback(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return trimmed.startsWith('https://') ? trimmed : fallback;
}

function normalizeSettings(raw: Partial<LiveSiteSettings>): LiveSiteSettings {
  return {
    companyName: raw.companyName?.trim() || DEFAULT_LIVE_SITE_SETTINGS.companyName,
    tagline: raw.tagline?.trim() || DEFAULT_LIVE_SITE_SETTINGS.tagline,
    philosophy: raw.philosophy?.trim() || DEFAULT_LIVE_SITE_SETTINGS.philosophy,
    address: raw.address?.trim() || DEFAULT_LIVE_SITE_SETTINGS.address,
    city: raw.city?.trim() || DEFAULT_LIVE_SITE_SETTINGS.city,
    country: raw.country?.trim() || DEFAULT_LIVE_SITE_SETTINGS.country,
    primaryPhone: raw.primaryPhone?.trim() || DEFAULT_LIVE_SITE_SETTINGS.primaryPhone,
    secondaryPhone: raw.secondaryPhone?.trim() || DEFAULT_LIVE_SITE_SETTINGS.secondaryPhone,
    whatsappNumber: raw.whatsappNumber?.trim() || DEFAULT_LIVE_SITE_SETTINGS.whatsappNumber,
    primaryEmail: raw.primaryEmail?.trim() || DEFAULT_LIVE_SITE_SETTINGS.primaryEmail,
    salesEmail: raw.salesEmail?.trim() || DEFAULT_LIVE_SITE_SETTINGS.salesEmail,
    workingHours: raw.workingHours?.trim() || DEFAULT_LIVE_SITE_SETTINGS.workingHours,
    facebookUrl: sanitizeHttpsOrFallback(raw.facebookUrl, DEFAULT_LIVE_SITE_SETTINGS.facebookUrl),
    tripAdvisorUrl: sanitizeHttpsOrFallback(
      raw.tripAdvisorUrl,
      DEFAULT_LIVE_SITE_SETTINGS.tripAdvisorUrl
    ),
    googleReviewsUrl: sanitizeHttpsOrFallback(
      raw.googleReviewsUrl,
      DEFAULT_LIVE_SITE_SETTINGS.googleReviewsUrl
    ),
  };
}

export const SiteSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<LiveSiteSettings>(DEFAULT_LIVE_SITE_SETTINGS);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/site-settings', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && data.settings && typeof data.settings === 'object') {
        setSettings(normalizeSettings(data.settings as Partial<LiveSiteSettings>));
      }
    } catch {
      // Retain defaults gracefully when offline
    }
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  const setSettingsFromAdmin = useCallback((next: Partial<LiveSiteSettings>) => {
    setSettings((prev) => normalizeSettings({ ...prev, ...next }));
  }, []);

  const value = useMemo<SiteSettingsContextValue>(() => {
    const whatsappDigits = normalizeWhatsAppDigits(settings.whatsappNumber);
    return {
      settings,
      whatsappLink: `https://wa.me/${whatsappDigits}`,
      refreshSettings,
      setSettingsFromAdmin,
      buildWhatsAppUrl: (params) =>
        buildWhatsAppInquiryUrl({
          ...params,
          whatsappNumber: settings.whatsappNumber,
        }),
      buildMailtoUrl: (params) =>
        buildMailtoInquiryUrl({
          ...params,
          recipientEmail: settings.primaryEmail,
        }),
    };
  }, [settings, refreshSettings, setSettingsFromAdmin]);

  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>;
};

export function useSiteSettings(): SiteSettingsContextValue {
  return useContext(SiteSettingsContext);
}
