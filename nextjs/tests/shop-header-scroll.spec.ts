import { expect, test } from "@playwright/test";

test("shop homepage header hides on downward scroll and returns on upward scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/shop", { waitUntil: "networkidle" });
  await page.waitForTimeout(500);

  const header = page.locator(".solune-community-header");
  await expect(header).toHaveClass(/is-shop-home/);
  await expect(header).not.toHaveClass(/is-scrolled|is-hidden/);
  expect(await page.evaluate(() => {
    const hero = document.querySelector(".shop-home-page")?.getBoundingClientRect();
    const sticky = document.querySelector(".solune-community-header-sticky")?.getBoundingClientRect();
    return Boolean(hero && sticky && Math.abs(hero.top - sticky.top) <= 1);
  })).toBe(true);

  await page.evaluate(() => window.scrollTo(0, 1));
  await expect(header).toHaveClass(/is-scrolled/);
  await expect(header).not.toHaveClass(/is-hidden/);

  await page.evaluate(() => window.scrollTo(0, 260));
  await expect(header).toHaveClass(/is-scrolled/);
  await expect(header).toHaveClass(/is-hidden/);
  await expect.poll(() => header.evaluate((element) => getComputedStyle(element).opacity)).toBe("0");
  await expect(header).toHaveAttribute("aria-hidden", "true");
  expect(await header.evaluate((element) => element.hasAttribute("inert"))).toBe(true);

  expect(await header.evaluate((element) => {
    element.querySelector<HTMLElement>("a")?.focus();
    return element.contains(document.activeElement);
  })).toBe(false);

  await page.evaluate(() => window.scrollBy(0, -32));
  await expect(header).not.toHaveClass(/is-hidden/);
  await expect(header).toHaveClass(/is-scrolled/);

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(header).not.toHaveClass(/is-scrolled|is-hidden/);
});

test("mobile shop header keeps the existing menu usable while scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/shop", { waitUntil: "networkidle" });
  await page.waitForTimeout(500);

  const header = page.locator(".solune-community-header");
  const menuToggle = page.locator(".solune-shop-drawer-toggle");
  await expect(header).toHaveClass(/is-shop-home/);
  await menuToggle.click();
  await expect(menuToggle).toHaveAttribute("aria-expanded", "true");

  await page.evaluate(() => window.scrollTo(0, 260));
  await expect(header).not.toHaveClass(/is-hidden/);

  await page.keyboard.press("Escape");
  await expect(menuToggle).toHaveAttribute("aria-expanded", "false");

  await page.evaluate(() => window.scrollTo(0, 360));
  await expect(header).toHaveClass(/is-hidden/);
  await page.evaluate(() => window.scrollBy(0, -32));
  await expect(header).not.toHaveClass(/is-hidden/);
});

test("shop homepage keeps its header visible when reduced motion is requested", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/shop", { waitUntil: "networkidle" });
  await page.waitForTimeout(500);

  const header = page.locator(".solune-community-header");
  await expect(header).toHaveClass(/is-shop-home/);
  await page.evaluate(() => window.scrollTo(0, 260));
  await expect(header).toHaveClass(/is-scrolled/);
  await expect(header).not.toHaveClass(/is-hidden/);
});

test("other pages keep their existing header scroll behavior", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.waitForTimeout(500);

  const header = page.locator(".solune-community-header");
  await expect(header).not.toHaveClass(/is-shop-home/);
  await page.evaluate(() => window.scrollTo(0, 160));
  await expect(header).toHaveClass(/is-scrolled/);
  await expect(header).toHaveClass(/is-condensed/);
  await expect(header).not.toHaveClass(/is-hidden/);
});
