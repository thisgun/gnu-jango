import { expect, test } from "@playwright/test";

test.describe("Circuit theme", () => {
  test("shows the shop and community homepage inside its shared shell", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto("/", { waitUntil: "networkidle" });

    await expect(page.locator(".circuit-shell")).toBeVisible();
    await expect(page.locator("#main-content")).toBeVisible();
    await expect(page.locator(".circuit-home")).toBeVisible();
    await expect(page.getByRole("heading", { name: "상품 둘러보기" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "커뮤니티 글 나누기" })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("opens the desktop menu by keyboard and returns focus after Escape", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.mouse.move(1400, 850);

    const trigger = page.locator(".circuit-nav__toggle").first();
    await expect(trigger).toBeVisible();
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#circuit-nav-panel-0 a[href]").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
  });

  test("keeps the mobile menu usable and the page inside the viewport", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    const menuButton = page.getByRole("button", { name: "전체 메뉴 열기" });
    await menuButton.click();
    await expect(page.locator("#circuit-mobile-menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "전체 메뉴 열기" })).toBeFocused();

    for (const width of [320, 375, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, "horizontal overflow at " + width + "px").toBeLessThanOrEqual(width);
    }
  });

  test("uses the application theme control for dark colors", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "테마 변경" }).click();
    await page.getByRole("menuitem", { name: "다크" }).click();

    await expect(page.locator("html")).toHaveAttribute("data-theme", "gnu-dark");
    const pageColor = await page.locator(".circuit-shell").evaluate((element) =>
      getComputedStyle(element).getPropertyValue("--circuit-page").trim()
    );
    expect(pageColor).toBe("#121b17");
  });
});
