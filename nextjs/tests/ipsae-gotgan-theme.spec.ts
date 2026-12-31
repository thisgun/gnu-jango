import { expect, test } from "@playwright/test";
import type { ReferenceHomeData } from "../src/app/reference-home-data";
import type { WritePost } from "../src/lib/types";
import { hotPosts, orderPanels, photoPosts, shortDate } from "../themes/ipsae-gotgan/home-data";
import { findBoard } from "../themes/ipsae-gotgan/use-site-data";

const post = (wr_id: number, overrides: Partial<WritePost> = {}) =>
  ({ wr_id, wr_subject: `글 ${wr_id}`, wr_hit: 0, ...overrides }) as WritePost;
const panel = (bo_table: string, posts: WritePost[]) =>
  ({ board: { bo_table, bo_subject: bo_table }, posts }) as ReferenceHomeData["boardPanels"][number];
const home = (overrides: Partial<ReferenceHomeData>) =>
  ({ boardPanels: [], gallery: null, comments: [], faqs: [], ...overrides }) as ReferenceHomeData;
const photos = (count: number) => Array.from({ length: count }, (_, index) => post(index + 1, { thumbnail: "/a.jpg" }));

test.describe("잎새곳간 첫 화면의 데이터", () => {
  test("인기 글은 게시판과 갤러리를 합쳐 조회수가 많은 다섯 개다", () => {
    const data = home({
      boardPanels: [panel("free", [post(1, { wr_hit: 5 }), post(2, { wr_hit: 90 })]), panel("qa", [post(1, { wr_hit: 40 })])],
      gallery: panel("gallery", [post(7, { wr_hit: 60 }), post(8, { wr_hit: 1 }), post(9, { wr_hit: 2 })]),
    });

    expect(hotPosts(data).map(({ table, post: { wr_id } }) => `${table}/${wr_id}`))
      .toEqual(["free/2", "gallery/7", "qa/1", "free/1", "gallery/9"]);
  });

  test("비밀글은 인기 글에 넣지 않고, 셋이 안 되면 순위를 내지 않는다", () => {
    const data = home({ boardPanels: [panel("free", [post(1, { wr_hit: 9, is_secret: true }), post(2, { wr_hit: 8 }), post(3, { wr_hit: 7 })])] });

    expect(hotPosts(data)).toEqual([]);
  });

  test("사진 벽은 빈칸이 남지 않는 장수로만 낸다", () => {
    for (const [available, shown] of [[12, 9], [9, 9], [8, 5], [5, 5], [4, 4], [3, 0]]) {
      expect(photoPosts(home({ gallery: panel("gallery", photos(available)) })), `${available}장`).toHaveLength(shown);
    }
  });

  test("게시판 상자는 공지, 자유, 질문 순서고 글이 없는 게시판은 뺀다", () => {
    const panels = [panel("etc", [post(1)]), panel("qa", [post(1)]), panel("free", []), panel("notice", [post(1)])];

    expect(orderPanels(panels).map(({ board }) => board.bo_table)).toEqual(["notice", "qa", "etc"]);
  });

  test("잘린 게시판 목록에 없는 게시판은 없다고 하지 않는다", () => {
    const boards = (count: number) => Array.from({ length: count }, (_, index) => ({ bo_table: `b${index}`, bo_subject: "" }));

    expect(findBoard(boards(8), "free")).toBe("unknown");
    expect(findBoard(boards(3), "free")).toBe("missing");
    expect(findBoard(undefined, "free")).toBe("unknown");
    expect(findBoard(boards(3), "b1")).toBe("listed");
  });

  test("날짜는 월.일로 줄이고, 읽을 수 없으면 비운다", () => {
    expect(shortDate("2026-02-09T06:09:30+09:00")).toBe("02.09");
    expect(shortDate("")).toBe("");
  });
});

// 이 테마로 띄운 서버가 있을 때만 돈다: IPSAE_BASE_URL=http://127.0.0.1:3301 npx playwright test tests/ipsae-gotgan-theme.spec.ts
const baseURL = process.env.IPSAE_BASE_URL;

test.describe("잎새곳간 화면", () => {
  test.skip(!baseURL, "IPSAE_BASE_URL 이 없다");
  test.use({ baseURL });

  test("모든 폭에서 가로로 넘치지 않는다", async ({ page }) => {
    for (const path of ["/", "/shop"]) {
      await page.goto(path);
      await expect(page.locator("#main-content")).toHaveCount(1);
      for (const width of [320, 375, 768, 1024, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} ${width}px`).toBeLessThanOrEqual(width);
      }
    }
  });

  test("펼침 메뉴는 키보드로 열어 안으로 들어가고 Escape 로 닫는다", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const item = page.locator(".gt-nav__item--mega").first();
    await item.locator(".gt-nav__link").focus();
    await expect(item.locator(".gt-mega")).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(item.locator(".gt-mega a").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(item.locator(".gt-mega")).toBeHidden();
    await expect(item.locator(".gt-nav__link")).toBeFocused();
  });

  test("휴대폰의 서랍에서 가게로 넘어가면 서랍이 닫힌다", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await page.getByRole("button", { name: "전체 메뉴" }).click();
    const drawer = page.getByRole("dialog", { name: "전체 메뉴" });
    await drawer.getByRole("link", { name: "가게로 넘어가기" }).click();
    await expect(page).toHaveURL(/\/shop$/);
    await expect(drawer).toBeHidden();
  });

  test("화면 밝기 단추는 어두운 색으로 바꾸고 다시 열어도 남는다", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByRole("button", { name: "밝은 화면과 어두운 화면 바꾸기" }).click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "gnu-dark");
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(14, 22, 19)");
  });

  test("모임의 머리에는 글쓰기, 가게의 머리에는 장바구니가 있다", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.locator(".gt-write")).toHaveAttribute("href", /\/free\/write$|\/boards\/free\/write$/);
    await page.goto("/shop");
    await expect(page.locator(".gt-write")).toHaveCount(0);
    await expect(page.locator(".gt-header .solune-shop-cart-trigger")).toBeVisible();
  });

  test("구역은 내릴 때도 올릴 때도 화면에 들어오면 떠오른다", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() => {
      const { animate } = Element.prototype;
      Element.prototype.animate = function (keyframes, options) {
        if (typeof options === "object" && options.id === "gt-reveal-in") {
          this.setAttribute("data-plays", String(Number(this.getAttribute("data-plays") ?? 0) + 1));
        }
        return animate.call(this, keyframes, options);
      };
    });
    await page.goto("/shop");
    await page.locator(".gt-side").getByRole("link", { name: "모임" }).click();
    const faq = page.locator(".gt-faq__list");
    await expect(faq).toHaveCSS("opacity", "0");
    // 늦게 온 내용이 위에 끼어들면 구역이 화면 밖으로 밀려나 다시 숨는다. 높이가 멈춘 뒤에 내린다.
    await page.waitForFunction(async () => {
      const height = document.documentElement.scrollHeight;
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return document.documentElement.scrollHeight === height;
    });

    await faq.scrollIntoViewIfNeeded();
    await expect(faq).toHaveAttribute("data-plays", "1");
    await expect(faq).toHaveCSS("opacity", "1");
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(faq).toHaveCSS("opacity", "0");
    await faq.scrollIntoViewIfNeeded();
    await expect(faq).toHaveAttribute("data-plays", "2");

    const photos = page.locator(".gt-photos .gt-section__head");
    await expect(photos).toHaveCSS("opacity", "0");
    await photos.scrollIntoViewIfNeeded();
    await expect(photos).toHaveCSS("opacity", "1");
  });

  test("서버가 그린 화면을 이어받을 때 어긋났다는 오류가 없다", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", ({ message }) => errors.push(message));
    page.on("console", (message) => {
      if (message.type() === "error" && /hydrat/i.test(message.text())) errors.push(message.text().slice(0, 200));
    });
    for (const path of ["/", "/shop"]) await page.goto(path, { waitUntil: "networkidle" });
    expect(errors).toEqual([]);
  });

  test("움직임을 줄인 사람에게는 처음부터 다 보인다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator(".gt-faq__list")).toHaveCSS("opacity", "1");
    expect(await page.evaluate(() => document.getAnimations().filter(({ id }) => id === "gt-reveal-in").length)).toBe(0);
  });

  test("후기의 앞뒤 단추는 양옆에 떨어져 있다", async ({ page }) => {
    await page.goto("/shop");
    const box = async (name: string) => {
      const found = await page.getByRole("button", { name }).boundingBox();
      if (!found) throw new Error(`${name} 단추가 없다`);
      return found;
    };
    const [previous, next] = [await box("이전 후기"), await box("다음 후기")];
    expect(next.x).toBeGreaterThan(previous.x + previous.width);
    expect(next.y).toBeCloseTo(previous.y, 0);
  });

  test("꼬리는 가게에서도 하나만 보인다", async ({ page }) => {
    await page.goto("/shop");
    await expect(page.locator("footer:visible")).toHaveCount(1);
  });
});
