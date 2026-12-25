import results, { rust } from './results.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---- install command ----
const install = document.querySelector('.install');
const showCommand = () => { $('command').textContent = install.elements.pm.value; };
install.addEventListener('change', showCommand);
install.addEventListener('submit', (e) => e.preventDefault());
showCommand();
$('copy').addEventListener('click', async () => {
  let said = 'copied';
  try { await navigator.clipboard.writeText($('command').textContent); } catch {
    getSelection().selectAllChildren($('command'));
    said = 'selected';
  }
  $('copy').textContent = said;
  setTimeout(() => { $('copy').textContent = 'copy'; }, 1600);
});

// ---- 5,000 accounts ----
const PLAY = 7000; // ms for the slower one
class Field {
  constructor(name, color) {
    Object.assign(this, { canvas: $(`dots-${name}`), clock: $(`clock-${name}`), color, over: -1 });
    this.canvas.addEventListener('pointermove', (e) => { const at = Math.floor(e.offsetY / this.lift) * this.cols + Math.floor(e.offsetX / this.pitch); point(at < 1000 && e.offsetX < this.cols * this.pitch ? at : -1); });
    this.canvas.addEventListener('pointerleave', () => point(-1));
  }

  size() {
    const scale = Math.min(devicePixelRatio || 1, 2);
    const width = this.canvas.parentElement.clientWidth;
    this.cols = 40;
    this.pitch = width / this.cols;
    this.lift = this.pitch * .92;
    const height = 25 * this.lift;
    Object.assign(this.canvas.style, { width: `${width}px`, height: `${height}px` });
    this.canvas.width = Math.round(width * scale);
    this.canvas.height = Math.round(height * scale);
    this.scale = scale;
  }

  draw(now, over) {
    const { pitch, lift, scale, cols, canvas } = this;
    const c = canvas.getContext('2d');
    const done = now >= this.ms ? 1000 : Math.floor((now / this.ms) * 1000);
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    const dot = (i, r) => { const [x, y] = [(i % cols + .5) * pitch, (Math.floor(i / cols) + .5) * lift]; c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); };
    c.fillStyle = '#3a3a3a'; c.beginPath();
    for (let i = done; i < 1000; i++) dot(i, pitch * .07);
    c.fill();
    c.fillStyle = this.color; c.beginPath();
    for (let i = 0; i < done; i++) dot(i, pitch * .33);
    c.fill();
    if (over >= 0) { c.fillStyle = '#fff'; c.beginPath(); dot(over, pitch * .47); c.fill(); }
    this.clock.textContent = `${Math.min(now, this.ms).toFixed(1)} ms`;
  }
}
const fields = [new Field('before', '#9b9b9b'), new Field('after', '#dc1f3a')];
const [slow, fast] = fields;
let list = [];
let now = 0;
let over = -1;
let playing = false;
let ready = false;
let wanted = false;
const draw = () => fields.forEach((f) => f.draw(now, over));
function point(at) {
  over = ready ? at : -1;
  $('line').textContent = over >= 0 ? list[over] : '';
  if (!playing) draw();
}
let last;
function tick(at) {
  if (!playing) return;
  now += ((at - (last ?? at)) / PLAY) * slow.ms;
  last = at;
  if (now >= slow.ms) { now = slow.ms; pause(); }
  draw();
  if (playing) requestAnimationFrame(tick);
}
function play() {
  if (!ready) { wanted = true; return; }
  if (now >= slow.ms) now = 0;
  playing = true;
  last = undefined;
  $('play').textContent = 'pause';
  requestAnimationFrame(tick);
}
function pause() { playing = false; $('play').textContent = now >= slow.ms ? 'replay' : 'play'; }
$('play').addEventListener('click', () => { if (playing) pause(); else play(); });

const known = results.runs.find((r) => r.name.startsWith('chrome')).jobs['getProgramAccounts, 5,000 accounts'];
[slow.ms, fast.ms] = [known.before / 1000, known.after / 1000];
let seen = 0;
new ResizeObserver(([e]) => { if (Math.abs(e.contentRect.width - seen) > 1) { seen = e.contentRect.width; fields.forEach((f) => f.size()); draw(); } }).observe(slow.canvas.parentElement);
fields.forEach((f) => f.size());
draw();

function measure() {
  $('play').textContent = 'reading';
  const worker = new Worker(new URL('./work-worker.js', import.meta.url), { type: 'module' });
  worker.onerror = () => { $('play').textContent = 'play'; $('pace').textContent = 'this browser did not start a module worker, so there is nothing to show.'; };
  worker.onmessage = ({ data }) => {
    worker.terminate();
    if (!data.same) { $('pace').textContent = 'the two gave different results. please report this browser on github.'; return; }
    ready = true;
    list = data.list;
    [slow.ms, fast.ms] = data.ms;
    $('pace').textContent = `slowed down ${Math.round(PLAY / slow.ms)} times.`;
    pause();
    if (calm.matches) { now = slow.ms; pause(); draw(); } else if (wanted) play();
  };
}
if ('IntersectionObserver' in window) {
  const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) { watch.disconnect(); wanted = true; measure(); } }, { threshold: .35 });
  watch.observe(slow.canvas);
} else measure();

// ---- numbers ----
const jobs = {
  '5,000 accounts': 'getProgramAccounts, 5,000 accounts', 'a block': 'getBlock, 400 transactions', 'leader schedule': 'getLeaderSchedule, one epoch', 'a legacy swap': 'build, sign, serialize a swap (legacy)', 'token address': 'getAssociatedTokenAddressSync',
};
$('jobs').append(...Object.entries(jobs).map(([name, job], i) => el('label', {}, el('input', { type: 'radio', name: 'job', value: job, checked: i === 0 }), el('span', { textContent: name }))));
const pick = document.querySelector('.pick');
const bars = $('bars');
const shown = ['node 24', 'bun', 'chrome'].map((start) => results.runs.find((r) => r.name.startsWith(start)));
const rows = shown.flatMap((run) => ['before', 'after'].map((kind) => ({ run, kind })));
for (const { kind } of rows) bars.append(el('li', { className: kind === 'after' ? 'ours' : '' }, el('span'), el('span', { className: 'v' }), el('div', { className: 'track' }, el('div', { className: 'fill' }))));
function chart() {
  const job = pick.elements.job.value;
  const most = Math.max(...rows.map(({ run, kind }) => run.jobs[job][kind]));
  $('chart-title').textContent = `milliseconds for ${job}`;
  rows.forEach(({ run, kind }, i) => {
    const row = bars.children[i];
    const { before, after } = run.jobs[job];
    row.children[0].textContent = kind === 'after' ? 'with blood-web3' : `${run.name}, web3.js`;
    row.querySelector('.fill').style.width = `${(run.jobs[job][kind] / most) * 100}%`;
    row.querySelector('.v').replaceChildren(el('b', { textContent: `${(run.jobs[job][kind] / 1000).toPrecision(3)} ms` }), kind === 'after' ? `, ${(before / after).toFixed(1)}× faster` : '');
  });
}
pick.addEventListener('change', chart);
pick.addEventListener('submit', (e) => e.preventDefault());
chart();
$('machine').textContent = `${results.machine}, web3.js ${results.web3}, ${results.date}.`.toLowerCase();

// ---- next to rust ----
const time = (us) => (us >= 1000 ? `${(us / 1000).toFixed(1)} ms` : `${us.toFixed(us < 100 ? 1 : 0)} µs`);
$('rust-table').tBodies[0].append(...Object.entries(rust.jobs).map(([name, job]) => el('tr', {},
  Object.assign(el('th', { textContent: name }), { scope: 'row' }), ...['before', 'after', 'rust'].map((kind) => el('td', { className: kind, textContent: time(job[kind]) })))));
$('rust-machine').textContent = `${rust.machine}, node ${parseInt(rust.node, 10)}, solana-rpc-client ${rust.client}, ${rust.date}.`.toLowerCase();
