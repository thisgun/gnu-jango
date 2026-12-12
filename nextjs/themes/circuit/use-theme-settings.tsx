"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { clientThemeSettingsApplied } from "@/lib/config";
import type { G5ThemeConfig } from "@/lib/theme-types";
import { clientCircuitThemeSettings, type CircuitThemeSettings } from "@/lib/circuit-theme-settings";

const subscribeNothing = () => () => {};
const isStaticBuild = () => process.env.G5_NEXT_RUNTIME === "static";
const CircuitSiteConfigContext = createContext<G5ThemeConfig | null>(null);

export function useCircuitThemeSettings(serverValue: CircuitThemeSettings | null): CircuitThemeSettings | null {
  return useSyncExternalStore(
    subscribeNothing,
    () => (isStaticBuild() ? clientCircuitThemeSettings() : serverValue),
    () => {
      if (!isStaticBuild()) return serverValue;
      return clientThemeSettingsApplied() ? clientCircuitThemeSettings() : null;
    }
  );
}

export function CircuitSiteConfigProvider({
  config,
  children,
}: {
  config: G5ThemeConfig;
  children: ReactNode;
}) {
  return <CircuitSiteConfigContext.Provider value={config}>{children}</CircuitSiteConfigContext.Provider>;
}

export function useCircuitSiteConfig(fallback: G5ThemeConfig): G5ThemeConfig {
  return useContext(CircuitSiteConfigContext) ?? fallback;
}
