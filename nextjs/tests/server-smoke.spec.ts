import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

type Expectation =
  | { kind: 'page' }
  | { kind: 'json' }
  | { kind: 'redirect'; to: string };

type Route = {
  name: string;
  path: string | ((request: APIRequestContext) => Promise<string | undefined>);
  skipReason?: string;
  expect: Expectation;
};

const G5_ORIGIN = (process.env.NEXT_PUBLIC_G5_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

const CONSOLE_NOISE = [/Failed to load resource/, /\[HMR\]/, /Download the React DevTools/];

async function firstOf(request: APIRequestContext, apiPath: string, key: string) {
  const response = await request.get(apiPath);
  expect(response.ok(), `${apiPath} status ${response.status()}`).toBe(true);
  const body = (await response.json()) as { data?: unknown };
  const rows = Array.isArray(body.data) ? body.data : [];
  const value = (rows[0] as Record<string, unknown> | undefined)?.[key];
  return typeof value === 'string' && value ? value : undefined;
}

const routes: Route[] = [
  { name: 'home', path: '/', expect: { kind: 'page' } },
  { name: 'login', path: '/login', expect: { kind: 'page' } },
  { name: 'shop', path: '/shop', expect: { kind: 'page' } },
  { name: 'board index', path: '/bbs', expect: { kind: 'page' } },
  {
    name: 'product detail',
    path: async (request) => {
      const itId = await firstOf(request, '/api/v1/shop/products', 'it_id');
      return itId && `/shop/${encodeURIComponent(itId)}`;
    },
    skipReason: 'no product to open',
    expect: { kind: 'page' },
  },
  {
    name: 'board list',
    path: async (request) => {
      const boTable = await firstOf(request, '/api/v1/boards', 'bo_table');
      return boTable && `/bbs/${encodeURIComponent(boTable)}`;
    },
    skipReason: 'no board to open',
    expect: { kind: 'page' },
  },
  { name: 'API proxy status', path: '/api/v1/status', expect: { kind: 'json' } },
  {
    name: 'admin redirect',
    path: '/admin',
    expect: { kind: 'redirect', to: `${G5_ORIGIN}/admin/login/?next=/admin/` },
  },
];

function watchPage(page: Page, appOrigin: string) {
  const ownOrigins = new Set([appOrigin, new URL(G5_ORIGIN).origin]);
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (!CONSOLE_NOISE.some((noise) => noise.test(text))) problems.push(`console.error: ${text}`);
  });
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (ownOrigins.has(url.origin) && response.status() >= 500) {
      problems.push(`${response.status()} ${url.pathname}`);
    }
  });
  return problems;
}

async function resolvePath(route: Route, request: APIRequestContext) {
  const path = typeof route.path === 'string' ? route.path : await route.path(request);
  test.skip(!path, route.skipReason);
  return path ?? '';
}

for (const route of routes) {
  if (route.expect.kind === 'json') {
    test(route.name, async ({ request }) => {
      const path = await resolvePath(route, request);
      const response = await request.get(path);
      expect(response.status(), `${path} status`).toBe(200);
      expect(response.headers()['content-type'] ?? '', `${path} content-type`).toContain('json');
      await response.json();
    });
    continue;
  }

  test(route.name, async ({ page, request, baseURL }) => {
    const path = await resolvePath(route, request);
    const problems = watchPage(page, new URL(baseURL ?? 'http://127.0.0.1:3000').origin);
    const response = await page.goto(path, { waitUntil: 'networkidle' });
    expect(response?.status() ?? 0, `${path} status`).toBeLessThan(400);

    if (route.expect.kind === 'redirect') {
      expect(page.url()).toBe(route.expect.to);
      return;
    }
    expect(problems).toEqual([]);
  });
}

// The static themes are built once and served for years: a year in the HTML stops matching the browser on New Year's Day.
test('the copyright year is filled in by the browser, not the HTML', async ({ page, request }) => {
  for (const path of ['/', '/shop']) {
    const html = (await (await request.get(path)).text()).replaceAll('<!-- -->', '');
    expect(html, path).not.toMatch(/©\s*\d{4}/);
  }
  await page.goto('/shop');
  await expect(page.locator('.solune-shop-footer-copy')).toContainText(`© ${new Date().getFullYear()}`);
});

/** Average brightness (0-255) of what is painted. A background-color says nothing when the element is transparent. */
async function paintedBrightness(page: Page, selector: string): Promise<number> {
  const png = (await page.locator(selector).first().screenshot()).toString('base64');
  return page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const context = new OffscreenCanvas(1, 1).getContext('2d');
    if (!context) throw new Error('no canvas');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, 1, 1);
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
    return (red + green + blue) / 3;
  }, png);
}

test('dark mode reaches the shop header and page', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.goto('/shop/cart', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'gnu-dark');
  for (const selector of ['.solune-shop-page', 'header']) {
    expect(await paintedBrightness(page, selector), selector).toBeLessThan(80);
  }
});

test('the shop menu stays readable over the brightest and darkest banners', async ({ page }) => {
  for (const mode of ['light', 'dark']) {
    for (const fill of ['white', 'black']) {
      await page.unrouteAll();
      await page.route('**/data/banner/**', (route) => route.fulfill({
        contentType: 'image/svg+xml',
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="920"><rect width="1920" height="920" fill="${fill}"/></svg>`,
      }));
      await page.goto('/shop');
      await page.evaluate((value) => localStorage.setItem('theme', value), mode);
      await page.reload({ waitUntil: 'networkidle' });
      const link = page.locator('header nav a[href*="/shop/type-"]').first();
      const text = await link.evaluate((element) => {
        const [red, green, blue] = getComputedStyle(element).color.match(/[\d.]+/g)?.map(Number) ?? [];
        return (red + green + blue) / 3;
      });
      const behind = await paintedBrightness(page, 'header nav a[href*="/shop/type-"]');
      expect(Math.abs(text - behind), `${mode} mode, ${fill} banner`).toBeGreaterThan(90);
    }
  }
});

test('the banner arrows never cover the banner copy or controls', async ({ page }) => {
  for (const width of [640, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/shop');
    await expect(page.locator('#main_bn .solune-banner-nav')).toHaveCount(2);
    await expect(page.locator('#main_bn .swiper-slide-active .solune-banner-cta')).toBeVisible();
    const covered = await page.evaluate(() => {
      const arrows = [...document.querySelectorAll('#main_bn .solune-banner-nav')];
      const others = [...document.querySelectorAll('#main_bn .solune-banner-caption-inner > *, #main_bn .solune-banner-foot > *')];
      return arrows.flatMap((arrow, index) => [...others, ...arrows.slice(index + 1)].filter((other) => {
        const a = arrow.getBoundingClientRect();
        const b = other.getBoundingClientRect();
        return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      }).map((other) => other.className));
    });
    expect(covered, `${width}px`).toEqual([]);
  }
});
