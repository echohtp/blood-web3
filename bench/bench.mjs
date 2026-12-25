// node bench/bench.mjs             times bench/jobs.js in this Node (or Bun)
// node bench/bench.mjs --chrome    times it in headless Chrome (CHROME=path if it is not found)
// Add --save to put the figures into bench/results.json, which the page and the README are made from.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

async function chrome() {
  const { build } = await import('esbuild');
  const code = `import { Buffer } from 'buffer'; globalThis.Buffer = Buffer;
const { run } = await import('./jobs.js');
let body; try { body = { version: navigator.userAgent.match(/Chrome\\/([\\d.]+)/)[1], jobs: await run() }; } catch (e) { body = { error: String(e) }; }
fetch('/done', { method: 'POST', body: JSON.stringify(body) });`;
  const { outputFiles } = await build({ stdin: { contents: code, resolveDir: here('.') }, bundle: true, format: 'esm', write: false, define: { global: 'globalThis' }, logLevel: 'error' });
  const path = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
  if (!path) throw new Error('Chrome not found. Set CHROME to its path.');
  const profile = mkdtempSync(join(tmpdir(), 'blood-web3-'));
  let browser;
  const server = createServer();
  try {
    return await new Promise((resolve, reject) => {
      server.on('request', (request, response) => {
        if (request.method === 'POST') {
          let body = '';
          request.on('data', (part) => { body += part; });
          request.on('end', () => { response.end(); const { error, ...result } = JSON.parse(body); if (error) reject(new Error(error)); else resolve(result); });
        } else if (request.url === '/') response.setHeader('content-type', 'text/html').end('<!doctype html><script type="module" src="/jobs.js"></script>');
        else if (request.url === '/jobs.js') response.setHeader('content-type', 'text/javascript').end(outputFiles[0].text);
        else response.writeHead(404).end();
      });
      server.listen(0, '127.0.0.1', () => {
        // On a low battery Chrome runs JavaScript slower, web3.js more than WebAssembly. That would flatter blood-web3.
        browser = spawn(path, ['--headless=new', '--no-first-run', '--js-flags=--no-battery-saver-mode', `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
        browser.on('error', reject);
      });
      setTimeout(() => reject(new Error("Chrome did not answer in 90 seconds")), 90000).unref();
    });
  } finally {
    server.close();
    server.closeAllConnections();
    if (browser) await new Promise((resolve) => { browser.on('exit', resolve); browser.kill(); });
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

let result;
if (process.argv.includes('--chrome')) {
  result = await chrome();
  result = { name: `chrome ${parseInt(result.version, 10)}`, ...result };
} else {
  const { run } = await import('./jobs.js');
  const [kind, version] = process.versions.bun ? ['bun', process.versions.bun] : ['node', process.versions.node];
  result = { name: `${kind} ${kind === 'bun' ? version.split('.').slice(0, 2).join('.') : parseInt(version, 10)}`, version, jobs: await run() };
}
console.log(`${result.name} (${result.version}), ${cpus()[0].model}. Microseconds per call, web3.js as it comes and with blood-web3:`);
for (const [name, { before, after }] of Object.entries(result.jobs)) console.log(`${name.padEnd(44)} ${before.toFixed(2).padStart(11)} ${after.toFixed(2).padStart(10)}  ${(before / after).toFixed(1)}x`);

if (process.argv.includes('--save')) {
  const file = here('results.json');
  const saved = JSON.parse(readFileSync(file, 'utf8'));
  const { version } = JSON.parse(readFileSync(here('../node_modules/@solana/web3.js/package.json'), 'utf8'));
  const runs = (saved.runs ?? []).filter((r) => r.name !== result.name).concat(result).sort((a, b) => b.name.localeCompare(a.name, 'en', { numeric: true }));
  writeFileSync(file, `${JSON.stringify({ date: new Date().toISOString().slice(0, 10), machine: cpus()[0].model, web3: version, unit: 'microseconds per call, median of nine rounds', runs }, null, 2)}\n`);
}
