import { clientThemeSettings } from "@/lib/config";
import type { G5ThemeConfig } from "@/lib/theme-types";

const THEME_NAME = "circuit";
const MAX_TEXT_LENGTH = 300;
const MAX_CUSTOMER_CENTER_LINES = 5;
const SITE_TEXT_KEYS = [
  "name",
  "logoText",
  "description",
  "homeTitle",
  "homeDescription",
  "footerDescription",
  "customerCenterTitle",
  "copyrightName",
] as const;

type SiteTextKey = (typeof SITE_TEXT_KEYS)[number];

export type CircuitSiteTexts = Partial<Record<SiteTextKey, string>> & {
  customerCenterLines?: string[];
};

export type CircuitThemeSettings = {
  revision: number;
  site: CircuitSiteTexts;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown): string {
  return typeof value === "string"
    ? Array.from(value.trim()).slice(0, MAX_TEXT_LENGTH).join("")
    : "";
}

/** Parse only saved settings for Circuit, keeping untrusted site text small and plain. */
export function parseCircuitThemeSettings(value: unknown): CircuitThemeSettings | null {
  if (!isRecord(value)) return null;
  const revision = Number(value.revision);
  if (!Number.isInteger(revision) || revision <= 0) return null;
  if (typeof value.theme === "string" && value.theme !== THEME_NAME) return null;

  const rawSite = isRecord(value.site) ? value.site : {};
  const site = Object.fromEntries(
    SITE_TEXT_KEYS
      .map((key) => [key, cleanText(rawSite[key])] as const)
      .filter(([, text]) => text !== "")
  ) as CircuitSiteTexts;
  const customerCenterLines = Array.isArray(rawSite.customerCenterLines)
    ? rawSite.customerCenterLines.map(cleanText).filter(Boolean).slice(0, MAX_CUSTOMER_CENTER_LINES)
    : [];
  if (customerCenterLines.length > 0) site.customerCenterLines = customerCenterLines;

  return { revision, site };
}

export function withCircuitSiteTexts(
  config: G5ThemeConfig,
  settings: CircuitThemeSettings | null
): G5ThemeConfig {
  if (!settings) return config;
  return { ...config, site: { ...config.site, ...settings.site } };
}

let clientSettingsCache: { raw: unknown; value: CircuitThemeSettings | null } | null = null;

/** Keep a stable object identity for useSyncExternalStore between browser snapshots. */
export function clientCircuitThemeSettings(): CircuitThemeSettings | null {
  const raw = clientThemeSettings();
  if (clientSettingsCache === null || clientSettingsCache.raw !== raw) {
    clientSettingsCache = { raw, value: parseCircuitThemeSettings(raw) };
  }
  return clientSettingsCache.value;
}
