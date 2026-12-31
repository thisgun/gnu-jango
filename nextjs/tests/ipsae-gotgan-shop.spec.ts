import { expect, test, type Page } from "@playwright/test";
import type { ShopCategory, ShopProduct } from "../src/lib/api";
import {
  discountPercent, findSoilCategory, freeShippingFrom, freeShippingNotice, hasBannerLink, parseBannerCopy, shippingText, soilFor,
} from "../themes/ipsae-gotgan/shop-data";

const shipping = (send_cost_case: string, send_cost_limit = "", send_cost_list = "") => ({ send_cost_case, send_cost_limit, send_cost_list });
const price = (it_price: number, it_cust_price: number) => ({ it_price, it_cust_price, it_tel_inq: false }) as unknown as ShopProduct;
const category = (ca_name: string, item_count: number, children: ShopCategory[] = []) => ({ ca_id: ca_name, ca_name, item_count, children }) as ShopCategory;

test.describe("잎새곳간 가게의 규칙", () => {
  test("배너의 대체텍스트에 | 가 있으면 사진 위에 얹을 글로 나눈다", () => {
    expect(parseBannerCopy("봄맞이 | 잎을 고르고 / 곁에 두세요 | 새로 들어온 화분 | 보러 가기"))
      .toEqual({ eyebrow: "봄맞이", title: "잎을 고르고", accent: "곁에 두세요", description: "새로 들어온 화분", button: "보러 가기" });
    expect(parseBannerCopy("봄맞이 | TOP/PANTS")).toMatchObject({ title: "TOP/PANTS", accent: "", button: "자세히 보기" });
    expect(parseBannerCopy("봄맞이 할인")).toBeNull();
  });

  test("주소를 적지 않은 배너는 누를 수 없다", () => {
    expect([" ", "http://", "/shop"].map((bn_url) => hasBannerLink({ bn_url }))).toEqual([false, false, true]);
  });

  test("할인율은 내림하고, 할인이 아니면 0 이다", () => {
    expect(discountPercent(price(8010, 10000))).toBe(19);
    expect(discountPercent(price(10000, 10000))).toBe(0);
    expect(discountPercent(price(12000, 10000))).toBe(0);
  });

  test("배송비가 없어지는 금액은 서버처럼 처음 맞는 칸으로 셈한다", () => {
    expect(freeShippingFrom(shipping("차등", "20000;30000;40000", "4000;3000;2000"))).toBe(40000);
    expect(freeShippingFrom(shipping("차등", "20000;40000", "4000;0"))).toBe(20000);
    expect(freeShippingFrom(shipping("차등", "40000;20000", "2000;4000"))).toBe(40000);
    expect(freeShippingFrom(shipping("무료"))).toBe(0);
    expect(freeShippingFrom(shipping("차등"))).toBeNull();
  });

  test("배송비를 정하지 않은 가게는 배송비를 말하지 않는다", () => {
    expect(freeShippingNotice(shipping("차등", "40000", "3000"))).toBe("기본 배송 상품은 40,000원부터 배송비가 없어요");
    expect(shippingText(shipping("차등", "40000", "3000"))).toBe("3,000원, 40,000원 이상 사면 없어요.");
    expect(freeShippingNotice(shipping(""))).toBeNull();
    expect(shippingText(shipping(""))).toBe("");
  });

  test("흙을 파는 분류는 상품이 있는 곳에서만, 흙이라는 이름부터 찾는다", () => {
    expect(findSoilCategory([category("식물", 3), category("자재", 2, [category("흙", 1)])])?.ca_name).toBe("흙");
    expect(findSoilCategory([category("흙", 0), category("식물", 3)])?.ca_name).toBe("식물");
    expect(findSoilCategory([category("셔츠", 3)])).toBeNull();
  });

  test("화분이 크면 봉지 수를, 작으면 심을 수 있는 횟수를 알려 준다", () => {
    expect(soilFor(24, 0.9)).toMatchObject({ amount: "7.0L", tip: "5L 봉지 2개를 준비하세요." });
    expect(soilFor(12, 0.9)).toMatchObject({ amount: "0.9L", tip: "5L 한 봉지로 5번 심을 수 있어요." });
  });
});

// 이 테마로 띄운 서버가 있을 때만 돈다: IPSAE_BASE_URL=http://127.0.0.1:3301 npx playwright test tests/ipsae-gotgan-shop.spec.ts
const baseURL = process.env.IPSAE_BASE_URL;
const SHELVES = /\/shop\/home\/shelves/;
const HOME = /\/shop\/home\/?(\?|$)/;

type Json = Record<string, unknown>;

async function change(page: Page, url: RegExp, edit: (data: Json) => Json) {
  await page.route(url, async (route) => {
    const response = await route.fetch();
    const body = await response.json() as { data: Json };
    await route.fulfill({ response, json: { ...body, data: edit(body.data) } });
  });
}

const banner = (bn_id: number, bn_alt: string) => ({
  bn_id, bn_alt, bn_url: "", bn_device: "both", bn_position: "메인", bn_border: false, bn_new_win: false, bn_order: bn_id,
  image_url: "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
});

test.describe("잎새곳간 가게 첫 화면", () => {
  test.skip(!baseURL, "IPSAE_BASE_URL 이 없다");
  test.use({ baseURL, viewport: { width: 1440, height: 900 } });

  test("큰 배너는 단추로 넘기고 멈추며, 끝에서 처음으로 돌아온다", async ({ page }) => {
    await change(page, HOME, (data) => ({ ...data, banners: [banner(1, "하나 | 첫째"), banner(2, "둘 | 둘째")] }));
    await page.goto("/shop");
    const place = page.locator(".gt-hero__count");
    await expect(place).toHaveText("1 / 2");
    await page.getByRole("button", { name: "자동 넘김 멈춤" }).click();
    await expect(page.getByRole("button", { name: "자동 넘김 멈춤" })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "다음 배너" }).click();
    await expect(place).toHaveText("2 / 2");
    await page.getByRole("button", { name: "다음 배너" }).click();
    await expect(place).toHaveText("1 / 2");
  });

  test("머리글은 글을 얹은 배너 위에서만 투명하다", async ({ page }) => {
    const headerTop = () => page.evaluate(() => {
      const [header, main] = [".gt-header", ".gt-main--shop"].map((selector) => document.querySelector(selector)!.getBoundingClientRect());
      return main.top < header.bottom;
    });
    await change(page, HOME, (data) => ({ ...data, banners: [banner(1, "하나 | 첫째")] }));
    await page.goto("/shop");
    await expect(page.locator(".gt-hero__copy")).toHaveCount(1);
    await expect.poll(headerTop).toBe(true);

    for (const banners of [[banner(1, "글까지 그린 배너")], []]) {
      await page.unroute(HOME);
      await change(page, HOME, (data) => ({ ...data, banners }));
      await page.reload();
      await expect(page.locator(".gt-hero")).toHaveCount(banners.length);
      await expect(page.locator(".gt-hero__copy")).toHaveCount(0);
      await expect.poll(headerTop, `배너 ${banners.length}장`).toBe(false);
    }
  });

  test("분류 탭은 화살표 열쇠로 옮기고 그 분류의 상품만 보인다", async ({ page }) => {
    await change(page, SHELVES, (data) => {
      const ids = Object.keys(data.products as Json);
      const tabs = [{ ca_id: "a", name: "가", items: ids.slice(0, 2) }, { ca_id: "b", name: "나", items: ids.slice(2, 5) }];
      return { ...data, shelves: { type2: tabs, type3: [] } };
    });
    await page.goto("/shop");
    const panel = page.getByRole("tabpanel");
    await expect(panel.locator(".gt-card")).toHaveCount(2);
    await page.getByRole("tab", { name: "가" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "나" })).toBeFocused();
    await expect(page.getByRole("tab", { name: "나" })).toHaveAttribute("aria-selected", "true");
    await expect(panel.locator(".gt-card")).toHaveCount(3);
    await expect(page.getByRole("heading", { name: "최신상품" })).toHaveCount(0);
  });

  test("화분의 크기를 고르면 필요한 흙이 바뀐다", async ({ page }) => {
    await page.goto("/shop");
    const answer = page.locator(".gt-soil__answer");
    await page.getByRole("radio", { name: "24cm" }).check();
    await expect(answer).toContainText("7.0L");
    await page.getByRole("radio", { name: "낮은 화분" }).check();
    await expect(answer).toContainText("3.9L");
  });

  test("후기는 끝에 닿으면 그쪽 단추를 숨기고 초점을 반대쪽으로 옮긴다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/shop");
    const [previous, next] = [page.getByRole("button", { name: "이전 이야기" }), page.getByRole("button", { name: "다음 이야기" })];
    await expect(next).toBeVisible();
    await expect(previous).toBeHidden();
    await page.locator(".gt-story__track").evaluate((track) => {
      const [first, second] = track.children as unknown as HTMLElement[];
      track.scrollTo({ left: track.scrollWidth - track.clientWidth - (second.offsetLeft - first.offsetLeft) });
    });
    await expect(previous).toBeVisible();
    await next.click();
    await expect(next).toBeHidden();
    await expect(previous).toBeFocused();
  });

  test("담기를 누르면 고르는 창이 머리글 위에 뜬다", async ({ page }) => {
    await page.goto("/shop");
    await page.locator(".gt-card .gt-add:enabled").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    const isHeaderCovered = await page.evaluate(() => {
      const box = document.querySelector(".gt-header")!.getBoundingClientRect();
      return !document.elementFromPoint(box.left + 200, box.top + box.height / 2)?.closest(".gt-header");
    });
    expect(isHeaderCovered).toBe(true);
  });

  test("상품을 읽지 못하면 알리고, 다시 불러오면 나온다", async ({ page, request }) => {
    const html = await (await request.get("/shop")).text();
    test.skip(!html.includes("gt-cards--loading"), "서버가 상품까지 그려 보내면 읽지 못한 화면이 나오지 않는다");
    await page.route(SHELVES, (route) => route.abort());
    await page.goto("/shop");
    await expect(page.getByRole("alert").filter({ hasText: "불러오지 못했어요" })).toBeVisible();
    await page.unroute(SHELVES);
    await page.getByRole("button", { name: "다시 불러오기" }).click();
    await expect(page.locator(".gt-card").first()).toBeVisible();
  });
});
