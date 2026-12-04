import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const nextjsRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = resolve(nextjsRoot, '..');
const HOST = '127.0.0.1';
const DJANGO_WAIT_MS = 90_000;
const NEXT_WAIT_MS = 240_000;
const POLL_MS = 1_000;

const children = [];
const separator = process.argv.indexOf('--');
const playwrightArgs = separator === -1 ? [] : process.argv.slice(separator + 1);

const { values } = parseArgs(process.argv.slice(2, separator === -1 ? undefined : separator));
const djangoPort = Number(values['django-port'] ?? process.env.G5_DJANGO_PORT ?? 8000);
const nextPort = Number(values['next-port'] ?? process.env.G5_NEXT_PORT ?? 3000);
const djangoUrl = `http://${HOST}:${djangoPort}`;
const nextUrl = `http://${HOST}:${nextPort}`;

const nextEnv = {
  ...process.env,
  G5_NEXT_RUNTIME: 'server',
  G5_API_INTERNAL_URL: `${djangoUrl}/api/v1`,
  NEXT_PUBLIC_API_URL: '',
  NEXT_PUBLIC_G5_URL: djangoUrl,
  NEXT_PUBLIC_APP_URL: nextUrl,
};

function parseArgs(argv) {
  const flags = new Set(['smoke-only', 'no-smoke']);
  const parsed = {};
  for (let i = 0; i < argv.length; i += 1) {
    const name = argv[i].replace(/^--/, '');
    if (!argv[i].startsWith('--')) fail(`unexpected argument ${argv[i]}`);
    if (flags.has(name)) parsed[name] = true;
    else if (['django-port', 'next-port'].includes(name) && argv[i + 1]) parsed[name] = argv[(i += 1)];
    else fail(`unknown or incomplete option ${argv[i]}`);
  }
  if (parsed['smoke-only'] && parsed['no-smoke']) fail('--smoke-only and --no-smoke exclude each other');
  return { values: parsed };
}

function fail(message) {
  console.error(`[dev:local] ${message}`);
  stopChildren();
  process.exit(1);
}

function pythonCommand() {
  if (process.env.G5_PYTHON) return process.env.G5_PYTHON;
  const bin = process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python';
  for (const venv of ['.venv314', '.venv']) {
    const candidate = resolve(repoRoot, venv, bin);
    if (existsSync(candidate)) return candidate;
  }
  return 'python';
}

async function status(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3_000), redirect: 'manual' });
    return response.status;
  } catch {
    return 0;
  }
}

function start(label, command, args, { cwd, env }) {
  const child = spawn(command, args, { cwd, env, shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
  const relay = (stream, sink) =>
    stream.on('data', (chunk) => {
      for (const line of String(chunk).split(/\r?\n/)) if (line) sink.write(`[${label}] ${line}\n`);
    });
  relay(child.stdout, process.stdout);
  relay(child.stderr, process.stderr);
  child.on('error', (error) => console.error(`[dev:local] ${label} failed to start: ${error.message}`));
  children.push({ label, child });
  return child;
}

function stopChildren() {
  for (const { child } of children) {
    if (child.exitCode !== null || child.pid === undefined) continue;
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  }
}

async function waitUntil(label, url, child, timeoutMs, accept) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (accept(await status(url))) return;
    if (child && child.exitCode !== null) fail(`${label} exited with code ${child.exitCode} before answering ${url}`);
    await new Promise((done) => setTimeout(done, POLL_MS));
  }
  fail(`${label} did not answer ${url} within ${timeoutMs / 1000}s`);
}

async function ensureDjango() {
  const statusUrl = `${djangoUrl}/api/v1/status`;
  if ((await status(statusUrl)) === 200) {
    console.log(`[dev:local] reusing Django on ${djangoUrl}`);
    return;
  }
  console.log(`[dev:local] starting Django on ${djangoUrl}`);
  const child = start('django', pythonCommand(), ['manage.py', 'runserver', `${HOST}:${djangoPort}`, '--noreload'], {
    cwd: repoRoot,
    env: process.env,
  });
  await waitUntil('Django', statusUrl, child, DJANGO_WAIT_MS, (code) => code === 200);
}

async function ensureNext() {
  if ((await status(nextUrl)) !== 0) {
    console.log(`[dev:local] reusing Next on ${nextUrl}`);
    return;
  }
  console.log(`[dev:local] starting Next (server mode) on ${nextUrl}`);
  const nextBin = resolve(nextjsRoot, 'node_modules/next/dist/bin/next');
  const child = start('next', process.execPath, [nextBin, 'dev', '--turbopack', '--port', String(nextPort)], {
    cwd: nextjsRoot,
    env: nextEnv,
  });
  await waitUntil('Next', `${nextUrl}/api/v1/status`, child, NEXT_WAIT_MS, (code) => code === 200);
}

function runSmoke() {
  const playwright = resolve(nextjsRoot, 'node_modules/@playwright/test/cli.js');
  const smoke = spawn(process.execPath, [playwright, 'test', 'tests/server-smoke.spec.ts', ...playwrightArgs], {
    cwd: nextjsRoot,
    env: { ...nextEnv, PLAYWRIGHT_BASE_URL: nextUrl },
    stdio: 'inherit',
  });
  return new Promise((done) => smoke.on('exit', (code) => done(code ?? 1)));
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    stopChildren();
    process.exit(130);
  });
}

if (!values['smoke-only']) {
  await ensureDjango();
  await ensureNext();
}

if (!values['no-smoke']) {
  const code = await runSmoke();
  console.log(code === 0 ? '[dev:local] smoke passed' : `[dev:local] smoke FAILED (exit ${code})`);
  if (values['smoke-only'] || children.length === 0) process.exit(code);
}

if (children.length === 0) process.exit(0);
console.log(`[dev:local] Django ${djangoUrl}  Next ${nextUrl}  (Ctrl+C stops what this command started)`);
await new Promise((done) => children.forEach(({ child }) => child.on('exit', done)));
stopChildren();
