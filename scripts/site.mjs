// Fills docs/ (the landing page) with web3.js and the current build to run side by side, and writes the benchmark
// results into the page and the README.
import { build } from 'esbuild';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const results = JSON.parse(readFileSync('bench/results.json', 'utf8'));
const rust = JSON.parse(readFileSync('bench/rust.json', 'utf8'));

const { metafile } = await build({
  stdin: { contents: "export { Connection, PublicKey } from '@solana/web3.js'; export { patch, unpatch } from './dist/index.js';", resolveDir: '.' },
  inject: ['scripts/buffer.js'],
  plugins: [{ name: 'no-network', setup(b) { // the page never connects to a server, so leave the live client out
    b.onResolve({ filter: /^rpc-websockets$/ }, ({ path }) => ({ path, namespace: 'none' }));
    b.onLoad({ filter: /./, namespace: 'none' }, () => ({ contents: 'export class CommonClient { on() {} } export const WebSocket = undefined; export default class {}' }));
  } }],
  define: { global: 'globalThis' },
  bundle: true,
  minify: true,
  format: 'esm',
  metafile: true,
  legalComments: 'none',
  outfile: 'docs/vendor/solana.js',
  banner: { js: '/* @solana/web3.js and blood-web3, for the side by side on this page. Licenses: LICENSES.txt */' },
});
const used = Object.values(metafile.outputs)[0].inputs;
const packages = [...new Set(Object.entries(used).filter(([path, { bytesInOutput }]) => bytesInOutput > 0 && !path.startsWith('(disabled)')).map(([path]) => path.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1]).filter(Boolean))].sort();
const notices = packages.map((dir) => {
  const { name, version, license } = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8'));
  const file = readdirSync(dir).find((f) => /^licen[cs]e/i.test(f));
  if (!file && !license) throw new Error(`${name} has no license`);
  return `${name} ${version} (${license ?? 'license below'})\n\n${file ? readFileSync(`${dir}/${file}`, 'utf8').trim() : 'The package has no license file.'}`;
});
writeFileSync('docs/vendor/LICENSES.txt', `solana.js contains these packages.\n\n${notices.join(`\n\n${'-'.repeat(80)}\n\n`)}\n`);
writeFileSync('docs/results.js', `// Written by scripts/site.mjs from bench/results.json and bench/rust.json.\nexport default ${JSON.stringify(results, null, 2)};\nexport const rust = ${JSON.stringify(rust, null, 2)};\n`);

const run = (start) => results.runs.find((r) => r.name.startsWith(start));
const times = ({ before, after }) => Math.floor(before / after);
const MAIN = 'getProgramAccounts, 5,000 accounts';
const facts = { node: times(run('node 24').jobs[MAIN]), chrome: times(run('chrome').jobs[MAIN]) };
const fill = (text) => text.replace(/(<!--(node|chrome)-->|<span data-x="(node|chrome)">)\d+/g, (_, tag, a, b) => tag + facts[a ?? b]);
writeFileSync('docs/index.html', fill(readFileSync('docs/index.html', 'utf8')));

const row = (cells) => `| ${cells.join(' | ')} |`;
const columns = ['node 24', 'node 22', 'node 25', 'bun', 'chrome'].map(run);
const time = (us) => (us >= 1000 ? `${(us / 1000).toFixed(1)} ms` : `${us.toFixed(us < 100 ? 1 : 0)} µs`);
const times1 = ({ before, after }) => (before / after < 1.15 ? 'same' : `${(before / after).toFixed(1)}×`);
const table = [
  row(['', 'web3.js, Node 24', 'with blood-web3', ...columns.map((r) => r.name[0].toUpperCase() + r.name.slice(1))]),
  row(['---', '--:', '--:', ...columns.map(() => '--:')]),
  ...Object.keys(columns[0].jobs).map((n) => row([n, time(columns[0].jobs[n].before), time(columns[0].jobs[n].after), ...columns.map((r, i) => (i === 0 ? `**${times1(r.jobs[n])}**` : times1(r.jobs[n])))])),
  '',
  `${results.machine}, web3.js ${results.web3}, ${results.date}.`,
].join('\n');
const rustTable = [
  row(['', 'web3.js', 'with blood-web3', 'Rust']),
  row(['---', '--:', '--:', '--:']),
  ...Object.entries(rust.jobs).map(([name, job]) => row([name, time(job.before), time(job.after), time(job.rust)])),
  '',
  `${rust.machine}, Node ${parseInt(rust.node, 10)}, solana-rpc-client ${rust.client}, ${rust.date}.`,
].join('\n');
let text = fill(readFileSync('README.md', 'utf8'));
for (const [name, content] of [['numbers', table], ['rust', rustTable]]) {
  const marks = new RegExp(`<!-- ${name} -->[^]*?<!-- /${name} -->`);
  if (!marks.test(text)) throw new Error(`README.md has no place for ${name}`);
  text = text.replace(marks, () => `<!-- ${name} -->\n\n${content}\n\n<!-- /${name} -->`);
}
writeFileSync('README.md', text);
console.log(`${packages.length} packages in docs/vendor/solana.js, ${readFileSync('docs/vendor/solana.js').length} bytes`, facts);
