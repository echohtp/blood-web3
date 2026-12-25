// Runs portable.js somewhere else than Node: node test/places/run.mjs [node | nowasm | deno | chrome | webkit | firefox | workers | hermes]...
// Browsers come from Playwright (npx playwright install webkit firefox), Workers from Miniflare 4, React Native's engine from
// github.com/facebook/hermes/releases (HERMES=path) with @babel/core and @react-native/babel-preset. TOOLS=folder/package.json
// says where those are installed. None of them is a dependency here.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const here = fileURLToPath(new URL('.', import.meta.url));
const folder = mkdtempSync(join(tmpdir(), 'blood-web3-places-'));
const tools = createRequire(process.env.TOOLS ?? import.meta.url);

async function bundle(code, options = {}) {
  const { outputFiles } = await build({
    stdin: { contents: `import { Buffer } from 'buffer'; globalThis.Buffer ??= Buffer;\nconst { run } = await import('./portable.js');\n${code}`, resolveDir: here },
    bundle: true, format: 'esm', write: false, define: { global: 'globalThis' }, logLevel: 'error', ...options,
  });
  return outputFiles[0].text;
}
function inFile(code) {
  const file = join(folder, `${Math.random().toString(36).slice(2)}.mjs`);
  writeFileSync(file, code);
  return file;
}
const PRINT = 'console.log(JSON.stringify(await run()));';
const lastLine = (text) => JSON.parse(text.trim().split('\n').at(-1));

async function browser(name) {
  const code = await bundle('globalThis.answer = await run().catch((error) => ({ error: String(error.stack ?? error) }));');
  const server = createServer((request, response) => {
    if (request.url === '/x.js') response.setHeader('content-type', 'text/javascript').end(code);
    else response.setHeader('content-type', 'text/html').end('<!doctype html><script type="module" src="/x.js"></script>');
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const running = await tools('playwright')[name === 'chrome' ? 'chromium' : name].launch(name === 'chrome' ? { channel: 'chrome' } : {});
  try {
    const page = await running.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const answer = await page.waitForFunction(() => globalThis.answer, null, { timeout: 90000 });
    return { version: running.version(), ...(await answer.jsonValue()) };
  } finally {
    await running.close();
    server.close();
  }
}

const places = {
  node: async () => ({ version: process.version, ...lastLine(execFileSync(process.execPath, [inFile(await bundle(PRINT))], { encoding: 'utf8' })) }),
  /** Like React Native: no WebAssembly, nothing from Node. */
  nowasm: async () => {
    const file = inFile(await bundle(PRINT));
    const start = inFile(`delete globalThis.WebAssembly; delete globalThis.structuredClone; const { exit } = process; Object.defineProperty(globalThis, 'process', { value: { env: {} } }); await import(${JSON.stringify(pathToFileURL(file).href)}); exit(0);`);
    return { version: process.version, ...lastLine(execFileSync(process.execPath, [start], { encoding: 'utf8' })) };
  },
  deno: async () => ({ version: execFileSync('deno', ['--version'], { encoding: 'utf8' }).split(' ')[1], ...lastLine(execFileSync('deno', ['run', '--no-prompt', inFile(await bundle(PRINT))], { encoding: 'utf8' })) }),
  chrome: () => browser('chrome'),
  webkit: () => browser('webkit'),
  firefox: () => browser('firefox'),
  /** React Native: its engine, web3.js's own build for it, and the code changes that Metro makes. The globals are what React Native and an app's usual polyfills add. */
  hermes: async () => {
    const globals = `var global = globalThis, self = globalThis, window = globalThis, process = { env: {} }, navigator = { product: 'ReactNative' };
var console = { log: print, warn() {}, error() {}, info() {}, debug() {} };
var crypto = { getRandomValues: (list) => { for (let i = 0; i < list.length; i++) list[i] = Math.random() * 256; return list; } };
var URL = function (text) { const [, protocol, hostname, , port, pathname] = /^(\\w+:)\\/\\/([^:/]+)(:(\\d+))?(.*)$/.exec(text); Object.assign(this, { protocol, hostname, port, pathname, href: text, toString: () => text }); };
var btoa = (text) => Buffer.from(text, 'latin1').toString('base64');\n`;
    const { outputFiles } = await build({
      stdin: { contents: `import { Buffer } from 'buffer'; globalThis.Buffer = Buffer;\nimport('./portable.js').then(({ run }) => run(0.2)).then((made) => print(JSON.stringify(made)), (error) => print(JSON.stringify({ error: String(error.stack) })));`, resolveDir: here },
      bundle: true, format: 'iife', write: false, logLevel: 'error', mainFields: ['react-native', 'browser', 'module', 'main'], conditions: ['react-native', 'import'],
    });
    const { code } = tools('@babel/core').transformSync(outputFiles[0].text, { presets: [[tools.resolve('@react-native/babel-preset'), { enableBabelRuntime: false }]], babelrc: false, configFile: false, compact: false, sourceType: 'script', filename: 'x.js' });
    return { version: '', ...lastLine(execFileSync(process.env.HERMES ?? 'hermes', ['-w', inFile(globals + code)], { encoding: 'utf8', maxBuffer: 1 << 28 })) };
  },
  workers: async () => {
    const { Miniflare } = tools('miniflare');
    const script = await bundle('export default { fetch: async () => Response.json(await run()) };', { conditions: ['workerd', 'worker', 'browser'] });
    const worker = new Miniflare({ modules: true, script, compatibilityDate: process.env.WORKERS_DATE ?? '2026-01-01', ...(process.env.NODEJS_COMPAT ? { compatibilityFlags: ['nodejs_compat'] } : {}) });
    try {
      return { version: tools('miniflare/package.json').version, ...(await (await worker.dispatchFetch('http://x/')).json()) };
    } finally {
      await worker.dispose();
    }
  },
};

try {
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : ['node', 'nowasm']) {
    const { version, parts, calls, wrong, error } = await places[name]();
    const on = Object.entries(parts ?? {}).filter(([, isOn]) => isOn).map(([part]) => part);
    console.log(`${name} ${version}: ${error ?? `${calls} calls, ${wrong.length} different. On: ${on.join(', ')}`}`);
    if (error || wrong.length) {
      process.exitCode = 1;
      wrong?.slice(0, 5).forEach((one) => console.log(`  ${one}`));
    }
  }
} finally {
  rmSync(folder, { recursive: true, force: true });
}
