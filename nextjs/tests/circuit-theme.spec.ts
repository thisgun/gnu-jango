import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { circuitProductDisplay } from "../themes/circuit/product-display";

async function authenticateCircuitUser(page: Page, context: BrowserContext, baseURL?: string) {
  if (!baseURL) throw new Error("Playwright baseURL is required");
  await context.addCookies([{ name: "g5_auth_hint", value: "1", url: baseURL }]);
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      success: true,
      data: {
        member: {
          mb_id: "circuit-user",
          mb_nick: "회로 사용자",
          mb_name: "회로 사용자",
          mb_email: "circuit@example.test",
          mb_level: 2,
          mb_point: 0,
        },
      },
    }),
  }));
}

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

  test("keeps one main landmark and one shop footer on shop routes", async ({ page }) => {
    await page.goto("/shop", { waitUntil: "networkidle" });

    await expect(page.locator("main#main-content")).toHaveCount(1);
    await expect(page.locator(".solune-shop-footer")).toHaveCount(1);
    await expect(page.locator(".circuit-footer")).toHaveCount(0);
  });

  test("keeps the mypage main landmark out of the theme shell", async ({ page, context, baseURL }) => {
    await authenticateCircuitUser(page, context, baseURL);
    await page.goto("/mypage", { waitUntil: "networkidle" });

    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator("#main-content main")).toHaveCount(1);
  });

  test("shows account actions after auth initializes", async ({ page, context, baseURL }) => {
    await authenticateCircuitUser(page, context, baseURL);
    await page.goto("/", { waitUntil: "networkidle" });

    await expect(page.getByRole("link", { name: "회로 사용자" })).toHaveAttribute("href", "/mypage");
    await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
    await expect(page.getByRole("button", { name: "알림" })).toBeVisible();
  });

  test("keeps notifications and account controls usable on mobile", async ({ page, context, baseURL }) => {
    await authenticateCircuitUser(page, context, baseURL);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/", { waitUntil: "networkidle" });

    await expect(page.getByRole("button", { name: "알림" })).toBeVisible();
    await page.getByRole("button", { name: "전체 메뉴 열기" }).click();
    await expect(page.getByRole("link", { name: /회로 사용자.*마이페이지/ })).toBeVisible();
    await expect(page.locator("#circuit-mobile-menu").getByRole("button", { name: "로그아웃" })).toBeVisible();
  });

  test("uses the shared phone inquiry and discount rules for product prices", () => {
    expect(circuitProductDisplay({ it_tel_inq: "0", it_price: 12345, it_cust_price: 0 })).toEqual({
      price: "12,345원",
      hasDiscount: false,
    });
    expect(circuitProductDisplay({ it_tel_inq: "1", it_price: 10000, it_cust_price: 20000 })).toEqual({
      price: "전화문의",
      hasDiscount: false,
    });
  });
});
