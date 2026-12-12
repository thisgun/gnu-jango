import { getPublicSettings } from "@/services/settings";
import { parseCircuitThemeSettings, type CircuitThemeSettings } from "@/lib/circuit-theme-settings";

const SETTINGS_REVALIDATE_SECONDS = 30;

/** Read active Circuit text settings in server deployments; static exports use Django's request bridge. */
export async function loadCircuitThemeSettings(): Promise<CircuitThemeSettings | null> {
  if (process.env.G5_NEXT_RUNTIME === "static") return null;
  const settings = await getPublicSettings(SETTINGS_REVALIDATE_SECONDS).catch(() => null);
  return parseCircuitThemeSettings(settings?.theme_settings);
}
