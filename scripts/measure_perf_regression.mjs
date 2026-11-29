import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values: options } = parseArgs({
  options: {
    dist: { type: 'string' },
    'journey-ready': { type: 'boolean' },
    'skip-title-preload': { type: 'boolean' },
    'static-intake-positions': { type: 'boolean' },
  },
});
const platform = fileURLToPath(new URL('../artifacts/bik-platform/', import.meta.url));
const appRequire = createRequire(join(platform, 'package.json'));
const { chromium } = appRequire('playwright-core');
const { preview } = await import(pathToFileURL(appRequire.resolve('vite')).href);
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
  ?? (existsSync(chromium.executablePath()) ? chromium.executablePath() : '/usr/bin/chromium');
assert.ok(existsSync(executablePath), 'Set PLAYWRIGHT_CHROMIUM_EXECUTABLE to a Chromium executable.');

const dist = resolve(options.dist ?? join(platform, 'dist'));
const index = await readFile(join(dist, 'index.html'));
const release = JSON.parse(await readFile(join(dist, 'release.json'), 'utf8'));
const viewport = { width: 390, height: 844 };
const networkProfile = {
  offline: false,
  latency: 150,
  downloadThroughput: 1_600_000 / 8,
  uploadThroughput: 750_000 / 8,
  connectionType: 'cellular4g',
};
const runCount = 3;
const startPath = '/_bik-api/v1/sessions/start';
const submitLabel = 'ابدأ التشخيص الكامل';
const skipTitlePreload = Boolean(options['skip-title-preload']);
const staticIntakePositions = Boolean(options['static-intake-positions']);
const journeyWait = options['journey-ready'] ? 'domcontentloaded' : 'load';
const server = await preview({
  root: platform,
  configFile: false,
  logLevel: 'error',
  build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0 },
  plugins: [{
    name: 'measure-static-session-fallback',
    configurePreviewServer({ middlewares }) {
      // Match the static rewrite of this POST used by the browser tests.
      middlewares.use((request, response, next) => {
        if (request.method !== 'POST' || request.url !== startPath) return next();
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.end(index);
      });
    },
  }],
});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;

async function inColdPage(browser, measure) {
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    await page.addInitScript(({ submitLabel, skipTitlePreload }) => {
      window.bikPerf = { lcp: [], clicks: [], skippedPreloads: 0 };
      performance.setResourceTimingBufferSize(1000);
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          window.bikPerf.lcp.push({ time: entry.startTime, element: entry.element?.tagName, size: entry.size });
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      document.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        const time = performance.now();
        window.bikPerf.clicks.push({ path: location.pathname, time });
        if (location.pathname === '/company-intake' && button.textContent.trim() === submitLabel) {
          window.bikPerf.intakeSubmit = time;
        }
      }, true);
      if (skipTitlePreload) {
        // The stylesheet can still request the same font. This probe suppresses one DOM hint.
        const appendChild = HTMLHeadElement.prototype.appendChild;
        HTMLHeadElement.prototype.appendChild = function (node) {
          if (node instanceof HTMLLinkElement && node.rel === 'preload' && node.as === 'font'
            && node.href.includes('/bik-welcome-title-arabic-900-')) {
            window.bikPerf.skippedPreloads++;
            return node;
          }
          return appendChild.call(this, node);
        };
      }
    }, { submitLabel, skipTitlePreload });
    const client = await context.newCDPSession(page);
    await client.send('Network.enable');
    await client.send('Network.clearBrowserCache');
    await client.send('Network.setCacheDisabled', { cacheDisabled: true });
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await client.send('Network.emulateNetworkConditions', networkProfile);
    const responses = new Map();
    const pending = new Map();
    const errors = [];
    client.on('Network.requestWillBeSent', ({ requestId, request }) => {
      if (request.url.startsWith(origin + '/')) pending.set(requestId, request.method);
    });
    client.on('Network.responseReceived', ({ requestId, response }) => {
      if (!pending.has(requestId)) return;
      const headers = Object.fromEntries(Object.entries(response.headers)
        .map(([name, value]) => [name.toLowerCase(), value]));
      responses.set(requestId, {
        path: new URL(response.url).pathname,
        method: pending.get(requestId),
        encoding: headers['content-encoding'] ?? 'identity',
        status: response.status,
        length: Number(headers['content-length']),
        headerBytes: response.encodedDataLength,
        fromCache: Boolean(response.fromDiskCache || response.fromServiceWorker),
      });
    });
    client.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
      const response = responses.get(requestId);
      if (response) response.wire = encodedDataLength;
      pending.delete(requestId);
    });
    client.on('Network.loadingFailed', ({ requestId, errorText }) => {
      if (pending.delete(requestId)) errors.push(errorText);
    });
    const result = await measure(page);
    assert.deepEqual(errors, [], 'No measured same-origin requests failed');
    const assets = [...responses.values()].filter(item => item.wire > 0).map(response => {
      assert.equal(response.status, 200, response.path);
      assert.equal(response.fromCache, false, response.path);
      const timing = result.resource.find(item => item.path === response.path);
      const body = timing?.body || (Number.isFinite(response.length) ? response.length : response.wire - response.headerBytes);
      assert.ok(body > 0, response.path);
      return {
        path: response.path, method: response.method, encoding: response.encoding, body,
        raw: timing?.raw ?? body, wire: response.wire,
        start: timing?.start, response: timing?.response, end: timing?.end, initiator: timing?.initiator,
      };
    });
    assert.ok(assets.some(asset => asset.encoding === 'gzip' && asset.path.endsWith('.js')), 'Expected served gzip');
    const { resource, ...metrics } = result;
    return { ...metrics, assets };
  } finally {
    await context.close();
  }
}

async function readTimings(page) {
  return page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    return {
      domContentLoaded: nav.domContentLoadedEventEnd,
      load: nav.loadEventEnd,
      lcp: window.bikPerf.lcp.at(-1),
      lcpCandidates: window.bikPerf.lcp,
      skippedPreloads: window.bikPerf.skippedPreloads,
      resource: [nav, ...performance.getEntriesByType('resource')].map(entry => ({
        path: new URL(entry.name).pathname, body: entry.encodedBodySize, raw: entry.decodedBodySize,
        start: entry.startTime, response: entry.responseStart, end: entry.responseEnd, initiator: entry.initiatorType,
      })),
    };
  });
}

async function home(page) {
  const response = await page.goto(origin + '/', { waitUntil: 'load' });
  assert.equal(response.status(), 200);
  await page.getByRole('heading', { level: 1, name: /قبل أن تصرف/ }).waitFor();
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const timings = await readTimings(page);
  assert.ok(timings.lcp?.time > 0 && timings.load > 0, 'Expected observed LCP and load');
  if (skipTitlePreload) assert.equal(timings.skippedPreloads, 1, 'The title preload must be present for this probe');
  return timings;
}

async function journey(page) {
  const button = (scope, name) => scope.getByRole('button', { name, exact: true });
  const now = () => page.evaluate(() => performance.now());
  const ready = {};
  await page.goto(origin + '/', { waitUntil: journeyWait });
  await page.getByTestId('start-analysis').click();
  await page.waitForURL('**/sector-select');
  const search = page.getByRole('textbox');
  await search.waitFor();
  ready.sector = await now();
  await search.fill('مطعم فاخر');
  await page.getByRole('button').filter({ has: page.getByText('مطعم فاخر', { exact: true }) }).click();
  await page.waitForURL('**/diagnostic-depth');
  const quick = button(page, 'ابدأ التشخيص السريع');
  await quick.waitFor();
  ready.depth = await now();
  await quick.click();
  await page.waitForURL('**/company-intake');
  const identity = page.locator('section').first();
  const fields = identity.getByRole('textbox');
  await fields.nth(2).waitFor();
  ready.intake = await now();
  if (staticIntakePositions) {
    // Hold each revealed section at its final position without skipping any form clicks.
    await page.addStyleTag({ content: 'section.rounded-2xl[style] { transform: none !important; }' });
  }
  await fields.nth(0).fill('زائر اختبار المنصة');
  await fields.nth(1).fill('مطعم الاختبار الضعيف');
  const selects = identity.getByRole('combobox');
  await selects.first().selectOption('مصر');
  if (await selects.count() === 2) await selects.nth(1).selectOption('القاهرة');
  else await fields.nth(2).fill('القاهرة');
  for (const answer of [
    'أقل من سنة', 'أقل من 3 سنوات', 'خبرة سابقة', 'لم أطبق أياً من الأعلى',
    'لا بعد', 'خسارة حتى الآن', 'لا', 'الجودة الأعلى', 'محلي مدينة واحدة',
  ]) await button(page, answer).click();
  await button(page, submitLabel).click();
  await page.waitForURL('**/questionnaire');
  const question = page.locator('.questionnaire-card');
  await question.getByRole('heading', { level: 2 }).waitFor();
  await question.getByRole('button').first().click({ trial: true });
  const points = await page.evaluate(() => ({
    fromHome: performance.now(), intakeSubmit: window.bikPerf.intakeSubmit, clicks: window.bikPerf.clicks,
  }));
  assert.ok(points.intakeSubmit > ready.intake && points.fromHome > points.intakeSubmit);
  return {
    ...await readTimings(page), ...points, ready, fromIntakeSubmit: points.fromHome - points.intakeSubmit,
  };
}

function median(values) {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
}

let browser;
try {
  browser = await chromium.launch({ executablePath });
  const runs = [];
  for (let i = 0; i < runCount; i++) {
    const landing = await inColdPage(browser, home);
    landing.bytes = landing.assets.reduce((sum, item) => sum + item.body, 0);
    landing.requests = landing.assets.length;
    const diagnostic = await inColdPage(browser, journey);
    runs.push({ home: landing, journey: diagnostic });
    console.error(`Run ${i + 1}/${runCount} • ${release.sourceCommit} • load ${Math.round(landing.load)} ms • first question ${Math.round(diagnostic.fromHome)} ms`);
  }
  const medians = {
    homeBytes: median(runs.map(run => run.home.bytes)),
    homeRequests: median(runs.map(run => run.home.requests)),
    domContentLoadedMs: median(runs.map(run => run.home.domContentLoaded)),
    loadMs: median(runs.map(run => run.home.load)),
    lcpMs: median(runs.map(run => run.home.lcp.time)),
    firstQuestionMs: median(runs.map(run => run.journey.fromHome)),
    intakeSubmitToQuestionMs: median(runs.map(run => run.journey.fromIntakeSubmit)),
  };
  console.log(JSON.stringify({
    revision: release.sourceCommit, chromium: browser.version(), viewport, cpuSlowdown: 4,
    networkProfile, runCount, journeyWait, skipTitlePreload, staticIntakePositions, medians, runs,
  }, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
