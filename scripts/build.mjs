// Joins js/ into dist/index, dist/token and dist/nacl, each as .js and .cjs. The packages it uses stay separate.
import { copyFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
for (const name of ['index', 'token', 'nacl']) {
  for (const [format, end] of [['esm', 'js'], ['cjs', 'cjs']]) {
    const file = `dist/${name}.${end}`;
    await build({
      entryPoints: [`js/${name}.js`], bundle: true, packages: 'external', format, outfile: file, target: 'es2022', logLevel: 'warning',
      banner: { js: '// blood-web3: built by scripts/build.mjs from js/. Do not edit.' },
    });
    console.log(`${file} ${readFileSync(file).length} bytes`);
  }
  for (const end of ['d.ts', 'd.cts']) copyFileSync(`js/${name}.d.ts`, `dist/${name}.${end}`);
}
