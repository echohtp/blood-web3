// Draws the pictures in docs/img/ from bench/results.json: banner.svg and numbers.svg for the README, og.svg for link
// previews (og.png is a screenshot of it). Fonts are embedded, because an SVG shown as an image cannot load them.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const { runs, machine, web3 } = JSON.parse(readFileSync('bench/results.json', 'utf8'));
const font = (name, file) => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${readFileSync(`docs/fonts/${file}.woff2`).toString('base64')}) format('woff2')}`;
const FONTS = font('Anton', 'anton') + font('Cond', 'openmono-cond-500');
const DEFS = `<defs>
<filter id="rough" x="-6%" y="-25%" width="112%" height="150%"><feTurbulence type="fractalNoise" baseFrequency=".05 .14" numOctaves="3" seed="7"/><feDisplacementMap in="SourceGraphic" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="print" x="-3%" y="-6%" width="106%" height="112%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="4" seed="11" result="edge"/><feDisplacementMap in="SourceGraphic" in2="edge" scale="10" xChannelSelector="R" yChannelSelector="G" result="shape"/><feTurbulence type="fractalNoise" baseFrequency=".055 .4" numOctaves="3" seed="5"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  24 0 0 0 -17.2" result="worn"/><feComposite in="shape" in2="worn" operator="out"/></filter>
<pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v8" stroke="#2a2a2a" stroke-width="2"/></pattern>
<pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="2.7" fill="#8a8a8a"/></pattern>
</defs>`;

/** A halftone pool in rings, inner ones first. Dots are zero-length strokes with round caps. */
function pool(cx, cy, reach, width, height, step = 13) {
  const rings = Array.from({ length: 22 }, () => []);
  let s = 58;
  const random = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const phase = Array.from({ length: 5 }, () => random() * 6.28);
  const splashes = Array.from({ length: 11 }, () => { const a = random() * 6.28; const r = reach * (.95 + random() * .5); return [cx + Math.cos(a) * r * 1.25, cy + Math.sin(a) * r, reach * (.84 + random() * .1)]; });
  for (let row = 0, y = step / 2; y < height; row++, y += step * .866) {
    for (let x = step / 2 + (row % 2) * step / 2; x < width; x += step) {
      const a = Math.atan2(y - cy, (x - cx) / 1.25);
      let d = Math.hypot((x - cx) / 1.25, y - cy) / (1 + phase.reduce((sum, p, i) => sum + Math.sin(a * (i + 2) + p) * .22 / (i + 1.4), 0));
      for (const [sx, sy, wait] of splashes) d = Math.min(d, wait + Math.hypot(x - sx, y - sy) * 1.5);
      const ring = Math.floor(((d + random() * 8) / reach) * rings.length);
      if (ring < rings.length) rings[ring].push(`M${x.toFixed(1)} ${y.toFixed(1)}h0`);
    }
  }
  return rings.map((dots, i) => {
    const size = Math.min(1, (rings.length - i) / 9) * step * 1.17;
    return dots.length ? `<path class="ring" style="animation-delay:${(i * .055).toFixed(2)}s" stroke-width="${size.toFixed(1)}" d="${dots.join('')}"/>` : '';
  }).join('\n');
}

const inkWidth = (text) => Math.round(text.length * 15.3 + 30);
const ink = (x, y, text) => `<rect x="${x}" y="${y}" width="${inkWidth(text)}" height="42" fill="#dc1f3a" filter="url(#rough)"/><text x="${x + 14}" y="${y + 30}" class="tag" fill="#000">${text}</text>`;
const MOVE = `.ring{animation:in .5s cubic-bezier(.2,.8,.2,1) both}@keyframes in{from{stroke-width:0;opacity:0}}@media (prefers-reduced-motion:reduce){.ring{animation:none}}`;
const MAIN = 'getProgramAccounts, 5,000 accounts';


const most = Math.floor(Math.max(...Object.values(runs.find((r) => r.name === 'node 24').jobs).map(({ before, after }) => before / after)) / 10) * 10;

function banner(width, height, moves) {
  const top = height / 2 - 170;
  let x = 58;
  const tags = ['SOLANA WEB3.JS', `UP TO ${most}× FASTER ON NODE`, 'ONE IMPORT'].map((text) => { const tag = ink(x, top + 270, text); x += inkWidth(text) + 18; return tag; });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="blood-web3: Solana web3.js up to ${most} times faster on Node 24, with one import">
<style>${FONTS}.mark{font:214px Anton,Impact,sans-serif;fill:#dc1f3a}.tag{font:27px Cond,monospace;letter-spacing:.04em}${moves ? MOVE : ''}</style>
${DEFS}
<rect width="${width}" height="${height}" fill="#090909"/>
<g fill="none" stroke="#5c0f1b" stroke-linecap="round">
${pool(width - 165, height * .47, height * .42, width, height)}
</g>
<text class="mark" x="54" y="${top + 214}" filter="url(#print)">BLOOD-WEB3</text>
${tags.join('\n')}
</svg>
`;
}

const CALLS = {
  'LOAD 5,000 ACCOUNTS': MAIN, 'READ A BLOCK': 'getBlock, 400 transactions', '1,000 SIGNATURES': 'getSignaturesForAddress, 1,000',
  'A SWAP, LEGACY FORMAT': 'build, sign, serialize a swap (legacy)', 'ONE TOKEN ADDRESS': 'getAssociatedTokenAddressSync',
};
const time = (us) => (us >= 1000 ? `${(us / 1000).toFixed(1)} ms` : `${us.toFixed(us < 100 ? 1 : 0)} µs`);

function numbers() {
  const [left, wide, line] = [340, 560, 34];
  const { jobs } = runs.find((r) => r.name === 'node 24');
  let y = 62;
  const parts = [`<text x="54" y="${y + 20}" class="h">TIME FOR ONE CALL ON NODE 24, WITHOUT THE NETWORK</text>`];
  y += 58;
  for (const [title, name] of Object.entries(CALLS)) {
    const { before, after } = jobs[name];
    for (const us of [before, after]) {
      const ours = us === after;
      parts.push(`<text x="54" y="${y + 21}" class="${ours ? 's' : 't'}">${ours ? '  with blood-web3' : title}</text>
<rect x="${left}" y="${y + 3}" width="${wide}" height="22" fill="url(#hatch)"/>
<rect x="${left}" y="${y + 3}" width="${Math.max(4, (us / before) * wide).toFixed(1)}" height="22" fill="${ours ? '#dc1f3a' : 'url(#dots)'}"/>
<text x="${left + wide + 24}" y="${y + 21}" class="t">${time(us)}</text>${ours ? `<text x="1230" y="${y + 21}" class="t" text-anchor="end">${(before / after).toFixed(1)}× faster</text>` : ''}`);
      y += line;
    }
    y += 16;
  }
  const height = y + 58;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 ${height}" role="img" aria-label="Time for one call on Node 24. ${Object.entries(CALLS).map(([title, name]) => `${title.toLowerCase()}: web3.js ${time(jobs[name].before)}, with blood-web3 ${time(jobs[name].after)}`).join('. ')}">
<style>${FONTS}text{font:20px Cond,monospace;letter-spacing:.03em;white-space:pre}.h{font-size:24px;fill:#f2f2f2}.t{fill:#f2f2f2}.s{fill:#a2a2a2}</style>
${DEFS}
<rect width="1280" height="${height}" fill="#090909"/>
${parts.join('\n')}
<text x="54" y="${height - 34}" class="s">SHORTER IS BETTER. FULL BAR IS WEB3.JS ${web3}. ${machine.toUpperCase()}.</text>
</svg>
`;
}

writeFileSync('docs/img/banner.svg', banner(1280, 440, true));
writeFileSync('docs/img/og.svg', banner(1200, 630, false));
writeFileSync('docs/img/numbers.svg', numbers());
