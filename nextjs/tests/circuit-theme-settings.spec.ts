import { expect, test } from "@playwright/test";
import { themeConfig } from "../themes/circuit/theme.config";
import { parseCircuitThemeSettings, withCircuitSiteTexts } from "../src/lib/circuit-theme-settings";

test.describe("Circuit site settings", () => {
  test("accepts only active Circuit settings and applies safe site text", () => {
    const settings = parseCircuitThemeSettings({
      revision: 3,
      theme: "circuit",
      site: {
        name: "  우리 상점  ",
        logoText: "우리 상점",
        homeTitle: "  골라보고 나눠요  ",
        customerCenterLines: [" 평일 09:00–18:00 ", "", "help@example.test"],
      },
    });

    expect(settings).toEqual({
      revision: 3,
      site: {
        name: "우리 상점",
        logoText: "우리 상점",
        homeTitle: "골라보고 나눠요",
        customerCenterLines: ["평일 09:00–18:00", "help@example.test"],
      },
    });
    expect(withCircuitSiteTexts(themeConfig, settings).site).toMatchObject({
      name: "우리 상점",
      logoText: "우리 상점",
      homeTitle: "골라보고 나눠요",
      description: themeConfig.site.description,
    });
  });

  test("ignores stale, invalid, or another theme's settings", () => {
    expect(parseCircuitThemeSettings({ revision: 0, theme: "circuit", site: { name: "stale" } })).toBeNull();
    expect(parseCircuitThemeSettings({ revision: 1, theme: "handbook", site: { name: "other" } })).toBeNull();
    expect(parseCircuitThemeSettings(null)).toBeNull();
  });
});
