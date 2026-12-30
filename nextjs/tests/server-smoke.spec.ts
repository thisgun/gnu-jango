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

test('dark mode reaches the shop header and page', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.goto('/shop/cart');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'gnu-dark');
  for (const selector of ['.solune-shop-page', 'header']) {
    // The brightest channel of what is painted, so any dark palette passes.
    const brightness = await page.locator(selector).first().evaluate((element) => {
      const context = document.createElement('canvas').getContext('2d');
      if (!context) throw new Error('no canvas');
      context.fillStyle = getComputedStyle(element).backgroundColor;
      context.fillRect(0, 0, 1, 1);
      return Math.max(...context.getImageData(0, 0, 1, 1).data.slice(0, 3));
    });
    expect(brightness, selector).toBeLessThan(64);
  }
});
