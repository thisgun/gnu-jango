import { getPublicSettings } from "@/services/settings";
import { parseCircuitThemeSettings, type CircuitThemeSettings } from "./theme-settings";

const SETTINGS_REVALIDATE_SECONDS = 30;

/** Read the active theme text settings in server deployments; static builds defer to Django's request bridge. */
export async function loadCircuitThemeSettings(): Promise<CircuitThemeSettings | null> {
  if (process.env.G5_NEXT_RUNTIME === "static") return null;
  const settings = await getPublicSettings(SETTINGS_REVALIDATE_SECONDS).catch(() => null);
  return parseCircuitThemeSettings(settings?.theme_settings);
}
