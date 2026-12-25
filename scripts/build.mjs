// Joins js/ into dist/index.js and dist/index.cjs. The packages it uses stay separate.
import { copyFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
for (const [format, file] of [['esm', 'dist/index.js'], ['cjs', 'dist/index.cjs']]) {
  await build({
    entryPoints: ['js/index.js'], bundle: true, packages: 'external', format, outfile: file, target: 'es2022', logLevel: 'warning',
    banner: { js: '// blood-web3: built by scripts/build.mjs from js/. Do not edit.' },
  });
  console.log(`${file} ${readFileSync(file).length} bytes`);
}
for (const file of ['dist/index.d.ts', 'dist/index.d.cts']) copyFileSync('js/index.d.ts', file);
