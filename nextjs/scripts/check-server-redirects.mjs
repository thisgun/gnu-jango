// Loads next.config.ts the way `next` would (per environment) and checks its server-mode redirects.
// The Django admin is not a Next.js page: a Next server (G5_NEXT_RUNTIME=server) must send /admin to
// the Django host, or the 관리자 links in the theme end on a 404.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as ts from 'typescript';

const repoRoot = process.cwd();
const compiledPath = join(repoRoot, '.next-config.check-server-redirects.mjs');
const ENV_KEYS = ['G5_NEXT_RUNTIME', 'NEXT_PUBLIC_G5_URL', 'NEXT_PUBLIC_API_URL', 'G5_API_INTERNAL_URL', 'NEXT_PUBLIC_APP_URL'];

const failures = [];
let loadCount = 0;

// The config reads the environment both on load and inside redirects(), as `next` runs them under one
// environment, so both happen before it is restored.
async function adminRedirects(env) {
  const saved = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, env);
  try {
    loadCount += 1;
    const config = (await import(`${pathToFileURL(compiledPath).href}?case=${loadCount}`)).default;
    if (!config.redirects) return [];
    return (await config.redirects()).filter((rule) => rule.source === '/admin' || rule.source.startsWith('/admin/'));
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function expectRules(name, actual, expected) {
  const shape = (rules) => JSON.stringify(rules.map(({ source, destination, permanent }) => ({ source, destination, permanent })));
  if (shape(actual) !== shape(expected)) failures.push(`${name}: got ${shape(actual)}, expected ${shape(expected)}`);
}

const adminRulesFor = (origin) => [
  { source: '/admin', destination: `${origin}/admin/`, permanent: false },
  { source: '/admin/:path+', destination: `${origin}/admin/:path+/`, permanent: false },
];

const { outputText } = ts.transpileModule(readFileSync(join(repoRoot, 'next.config.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
writeFileSync(compiledPath, outputText);
try {
  expectRules(
    'server mode sends /admin to NEXT_PUBLIC_G5_URL',
    await adminRedirects({
      G5_NEXT_RUNTIME: 'server',
      NEXT_PUBLIC_G5_URL: 'http://127.0.0.1:8000/',
      G5_API_INTERNAL_URL: 'http://django.internal:8000/api/v1',
      NEXT_PUBLIC_APP_URL: 'http://127.0.0.1:3000',
    }),
    adminRulesFor('http://127.0.0.1:8000'),
  );
  expectRules(
    'server mode falls back to the public NEXT_PUBLIC_API_URL origin',
    await adminRedirects({ G5_NEXT_RUNTIME: 'server', NEXT_PUBLIC_API_URL: 'https://api.example.com/api/v1' }),
    adminRulesFor('https://api.example.com'),
  );
  expectRules(
    'server mode never sends browsers to the internal API host',
    await adminRedirects({ G5_NEXT_RUNTIME: 'server', G5_API_INTERNAL_URL: 'http://django.internal:8000/api/v1' }),
    [],
  );
  expectRules(
    'server mode does not redirect /admin to its own origin (loop)',
    await adminRedirects({
      G5_NEXT_RUNTIME: 'server',
      NEXT_PUBLIC_G5_URL: 'https://shop.example.com',
      NEXT_PUBLIC_APP_URL: 'https://shop.example.com/',
    }),
    [],
  );
  expectRules(
    'static export leaves /admin to the Django host serving it',
    await adminRedirects({ NEXT_PUBLIC_G5_URL: 'http://127.0.0.1:8000' }),
    [],
  );
} finally {
  rmSync(compiledPath, { force: true });
}

if (failures.length) {
  console.error(`[server-redirects] ${failures.length} failure(s):\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('[server-redirects] OK');
