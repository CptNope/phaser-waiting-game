// Measures how long the title screen takes to appear, and how much is
// downloaded first, over a throttled connection (10 Mbps, 40 ms), with gzip
// like GitHub Pages and the CDN. Phaser is served from tests/node_modules.
//
//   node tests/boot-time.mjs            (ROOT=<another checkout> to compare)
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path'; import zlib from 'zlib';
const ROOT = process.env.ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.html': 'text/html', '.png': 'image/png', '.css': 'text/css', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  let file = p.startsWith('/cdn/') ? path.join(path.dirname(new URL(import.meta.url).pathname), 'node_modules/phaser/dist', path.basename(p)) : path.join(ROOT, p === '/' ? 'index.html' : p);
  fs.readFile(file, (err, buf0) => { let buf = buf0;
    if (err) { res.writeHead(404); res.end(); return; }
    const type = TYPES[path.extname(file)] || 'application/octet-stream';
    const gz = /javascript|json|html|css/.test(type);
    if (/javascript/.test(type)) buf = Buffer.from(buf.toString().replaceAll('https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/', '/cdn/'));
    res.writeHead(200, { 'Content-Type': type, ...(gz ? { 'Content-Encoding': 'gzip' } : {}) });
    res.end(gz ? zlib.gzipSync(buf, { level: 6 }) : buf);
  });
}).listen(8217);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const out = [];
for (let run = 0; run < 3; run++) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 });
  let bytes = 0, reqs = 0;
  cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; reqs++; });
  // Send the CDN request to the local copy through the real (throttled) network.
  const t0 = Date.now();
  await page.goto('http://localhost:8217/index.html');
  await page.waitForFunction(() => window.__game?.scene?.isActive('Menu'), null, { timeout: 120000 });
  out.push({ ms: Date.now() - t0, kb: Math.round(bytes / 1024), reqs });
  await ctx.close();
}
const med = out.map(r => r.ms).sort((a, b) => a - b)[1];
console.log(process.env.LABEL || 'run', JSON.stringify(out), 'median', med, 'ms');
await browser.close(); srv.close();
