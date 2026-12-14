#!/usr/bin/env node
/**
 * perfProbe — mobile performance probe (dev tool, NOT a project dependency).
 *
 * Setup (once, outside the project):
 *   mkdir -p /tmp/probe-tools && cd /tmp/probe-tools && npm i playwright-core
 *   (uses the locally installed Google Chrome; set PROBE_CHROME_PATH to override)
 * Usage:
 *   PROBE_TOOLS_DIR=/tmp/probe-tools node scripts/perfProbe.mjs \
 *     --url http://localhost:3100 --tier lite --ua telegram --cpu 4 --net slow4g --label after-lite
 * Flags:
 *   --url     base URL (default http://localhost:3100)
 *   --tier    full | lite | minimal  -> appended as ?perf=<tier> (omit = auto-detect)
 *   --ua      default | iphone | telegram
 *   --cpu     CPU throttle multiplier (default 4)
 *   --net     slow4g | fast4g | none (default slow4g)
 *   --width / --height / --dpr   viewport (default 390 x 844 @2x; real iPhones are @3x)
 *   --out     write JSON result to this file
 * Measures: transfer bytes (initial + after scroll, by type), LCP, CLS, long tasks, TBT, DOM nodes,
 * backdrop-filter / blur / will-change element counts, max concurrent <canvas>, JS heap, scripted-scroll
 * frame times (median fps, p95 frame ms), console errors.
 * Caveat: headless Chrome = software WebGL/raster and a desktop engine; compare tiers/runs relatively.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';

const require = createRequire(path.join(process.env.PROBE_TOOLS_DIR ?? process.cwd(), 'noop.js'));
const { chromium } = require('playwright-core');

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, token, i, all) => {
    if (token.startsWith('--')) acc.push([token.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : 'true']);
    return acc;
  }, []),
);

const BASE = args.url ?? 'http://localhost:3100';
const CPU_RATE = Number(args.cpu ?? 4);
const NET = args.net ?? 'slow4g';
const WIDTH = Number(args.width ?? 390);
const HEIGHT = Number(args.height ?? 844);
const DPR = Number(args.dpr ?? 2);
const SETTLE_MS = 4000;
const SCROLL_PX_PER_S = 1800;
const END_WAIT_MS = 2500;
const TBT_THRESHOLD_MS = 50;
const UAS = {
  default: undefined,
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  telegram:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Telegram-iOS',
};
const NETS = {
  slow4g: { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
  fast4g: { offline: false, latency: 40, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 },
};

const url = new URL(BASE);
if (args.tier) url.searchParams.set('perf', args.tier);

const INIT_SCRIPT = `
(() => {
  const w = window;
  w.__probe = { longtasks: [], lcp: 0, cls: 0, fcp: 0, maxCanvas: 0, glContexts: 0, ctxLost: 0 };
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => w.__probe.longtasks.push({ s: e.startTime, d: e.duration })))
      .observe({ type: 'longtask', buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { w.__probe.lcp = e.startTime; w.__probe.lcpEl = (e.element ? e.element.tagName + '.' + String(e.element.className).slice(0, 40) : '') + ' ' + (e.url || '').slice(-60) + ' ' + e.size; }))
      .observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) w.__probe.cls += e.value; }))
      .observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.name === 'first-contentful-paint') w.__probe.fcp = e.startTime; }))
      .observe({ type: 'paint', buffered: true });
  } catch (e) {}
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const ctx = orig.call(this, type, ...rest);
    if (ctx && /webgl/.test(String(type)) && !this.__counted) {
      this.__counted = true; w.__probe.glContexts++;
      this.addEventListener('webglcontextlost', () => { w.__probe.ctxLost++; });
    }
    return ctx;
  };
  setInterval(() => {
    const n = document.querySelectorAll('canvas').length;
    if (n > w.__probe.maxCanvas) w.__probe.maxCanvas = n;
  }, 100);
})();
`;

const median = (values) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};
const percentile = (values, p) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
};

const chromePath = process.env.PROBE_CHROME_PATH;
const browser = await chromium.launch({
  ...(chromePath ? { executablePath: chromePath } : { channel: 'chrome' }),
  headless: true,
  args: ['--enable-precise-memory-info', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const context = await browser.newContext({
  viewport: { width: WIDTH, height: HEIGHT },
  deviceScaleFactor: DPR,
  isMobile: true,
  hasTouch: true,
  userAgent: UAS[args.ua ?? 'default'],
});
const page = await context.newPage();
await page.addInitScript(INIT_SCRIPT);
const cdp = await context.newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Performance.enable');

const transfer = { total: 0, byType: {}, requests: 0 };
const types = new Map();
cdp.on('Network.responseReceived', (e) => types.set(e.requestId, e.type));
cdp.on('Network.loadingFinished', (e) => {
  const type = types.get(e.requestId) ?? 'Other';
  transfer.total += e.encodedDataLength;
  transfer.byType[type] = (transfer.byType[type] ?? 0) + e.encodedDataLength;
  transfer.requests++;
});
const snapshotTransfer = () => JSON.parse(JSON.stringify(transfer));

const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200));
});
page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${String(e.message).slice(0, 200)}`));

if (NET !== 'none') await cdp.send('Network.emulateNetworkConditions', NETS[NET]);
if (CPU_RATE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE });

await page.goto(url.toString(), { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(SETTLE_MS);

const DOM_STATS = `(() => {
  let backdrop = 0, blur = 0, willChange = 0, animated = 0;
  const all = document.getElementsByTagName('*');
  for (const el of all) {
    const cs = getComputedStyle(el);
    if ((cs.backdropFilter && cs.backdropFilter !== 'none') || (cs.webkitBackdropFilter && cs.webkitBackdropFilter !== 'none')) backdrop++;
    if (cs.filter && cs.filter !== 'none') blur++;
    if (cs.willChange && cs.willChange !== 'auto') willChange++;
    if (cs.animationName && cs.animationName !== 'none' && cs.animationPlayState === 'running') animated++;
  }
  const mem = performance.memory ? performance.memory.usedJSHeapSize : 0;
  return { nodes: all.length, backdrop, filter: blur, willChange, cssAnimRunning: animated, heap: mem,
    canvasNow: document.querySelectorAll('canvas').length, docHeight: document.documentElement.scrollHeight,
    scrollW: document.documentElement.scrollWidth };
})()`;

const initial = {
  transfer: snapshotTransfer(),
  dom: await page.evaluate(DOM_STATS),
  probe: await page.evaluate('window.__probe'),
};

const frames = await page.evaluate(
  ({ speed, endWait }) =>
    new Promise((resolve) => {
      const deltas = [];
      let last = performance.now();
      let y = window.scrollY;
      const max = () => document.documentElement.scrollHeight - window.innerHeight;
      const step = (now) => {
        const dt = now - last;
        last = now;
        deltas.push(dt);
        y += (speed * dt) / 1000;
        window.scrollTo(0, y);
        if (y < max()) requestAnimationFrame(step);
        else setTimeout(() => resolve(deltas), endWait);
      };
      requestAnimationFrame(step);
    }),
  { speed: SCROLL_PX_PER_S, endWait: END_WAIT_MS },
);
await page.waitForTimeout(1500);

const after = {
  transfer: snapshotTransfer(),
  dom: await page.evaluate(DOM_STATS),
  probe: await page.evaluate('window.__probe'),
  metrics: Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value])),
};
const tier = await page.evaluate(() => document.documentElement.dataset.perfTier ?? null);

const tbt = (probe) => probe.longtasks.filter((t) => t.s > probe.fcp).reduce((s, t) => s + Math.max(0, t.d - TBT_THRESHOLD_MS), 0);
const scrollDeltas = frames.slice(2);
const result = {
  label: args.label ?? 'run',
  url: url.toString(),
  ua: args.ua ?? 'default',
  cpu: CPU_RATE,
  net: NET,
  viewport: `${WIDTH}x${HEIGHT}@${DPR}`,
  tierAttr: tier,
  initialTransferMB: +(initial.transfer.total / 1048576).toFixed(2),
  initialByTypeKB: Object.fromEntries(Object.entries(initial.transfer.byType).map(([k, v]) => [k, Math.round(v / 1024)])),
  afterScrollTransferMB: +(after.transfer.total / 1048576).toFixed(2),
  afterScrollByTypeKB: Object.fromEntries(Object.entries(after.transfer.byType).map(([k, v]) => [k, Math.round(v / 1024)])),
  requests: after.transfer.requests,
  fcpMs: Math.round(initial.probe.fcp),
  // LCP is frozen BEFORE the scripted scroll (synthetic scrolls are not user input, so later images would otherwise win)
  lcpMs: Math.round(initial.probe.lcp),
  lcpElement: initial.probe.lcpEl ?? '',
  clsInitial: +initial.probe.cls.toFixed(3),
  cls: +after.probe.cls.toFixed(3),
  longTasksInitial: initial.probe.longtasks.length,
  longTasksTotal: after.probe.longtasks.length,
  longestTaskMs: Math.round(Math.max(0, ...after.probe.longtasks.map((t) => t.d))),
  longTasksOver200AfterLoad: after.probe.longtasks.filter((t) => t.d > 200 && t.s > initial.probe.fcp + 3000).length,
  tbtInitialMs: Math.round(tbt(initial.probe)),
  tbtTotalMs: Math.round(tbt(after.probe)),
  domNodesInitial: initial.dom.nodes,
  domNodesAfter: after.dom.nodes,
  backdropFilterEls: after.dom.backdrop,
  filterEls: after.dom.filter,
  willChangeEls: after.dom.willChange,
  cssAnimRunning: after.dom.cssAnimRunning,
  maxCanvasAtOnce: after.probe.maxCanvas,
  canvasAtEnd: after.dom.canvasNow,
  glContextsCreated: after.probe.glContexts,
  glContextsLost: after.probe.ctxLost,
  heapInitialMB: +(initial.dom.heap / 1048576).toFixed(1),
  heapAfterScrollMB: +(after.dom.heap / 1048576).toFixed(1),
  heapGrowthMB: +((after.dom.heap - initial.dom.heap) / 1048576).toFixed(1),
  scrollFramesMedianMs: +median(scrollDeltas).toFixed(1),
  scrollMedianFps: +(1000 / (median(scrollDeltas) || 1)).toFixed(1),
  scrollP95FrameMs: +percentile(scrollDeltas, 0.95).toFixed(1),
  scrollFramesOver50ms: scrollDeltas.filter((d) => d > 50).length,
  scrollFrames: scrollDeltas.length,
  docHeight: after.dom.docHeight,
  horizontalOverflow: after.dom.scrollW > WIDTH,
  consoleErrors: consoleErrors.slice(0, 8),
};

console.log(JSON.stringify(result, null, 2));
if (args.out) fs.writeFileSync(args.out, JSON.stringify(result, null, 2));
await browser.close();
