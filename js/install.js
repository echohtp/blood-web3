// Puts a faster function in the place of an app's own one, and check mode: a share of all calls runs twice, here and in the
// function that was there before. The app gets that function's result. If the two differ, ours is off from then on, and the app
// hears about it.
import { isSame } from './same.js';
import { shared } from './shared.js';

/** Runs `job` while every replaced function is the original ('own') or ours ('fast'). */
export function as(kind, job) {
  const before = shared.running;
  shared.running = kind;
  try {
    return { value: job() };
  } catch (error) {
    return { error };
  } finally {
    shared.running = before;
  }
}
const finish = (outcome) => {
  if ('error' in outcome) throw outcome.error;
  return outcome.value;
};

/** Check mode: compare this call? */
export const wanted = () => shared.check !== undefined && Math.random() < shared.check.rate;

/** Where two results differ first, such as `transactions.3.meta.fee`. Only the place: values can hold secret keys. */
function placeOf(a, b, path = []) {
  const isPlain = (value) => typeof value === 'object' && value !== null && typeof value.toBase58 !== 'function';
  if (isPlain(a) && isPlain(b)) {
    for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (Object.hasOwn(a, name) !== Object.hasOwn(b, name) || !isSame(a[name], b[name])) return placeOf(a[name], b[name], [...path, name]);
    }
  }
  return path.join('.');
}

function compare(entry, fast, own) {
  const same = as('own', () => ('error' in own ? 'error' in fast && String(fast.error) === String(own.error) : 'value' in fast && isSame(fast.value, own.value))).value;
  if (same) return;
  entry.isOff = true;
  update(entry);
  const where = 'value' in fast && 'value' in own ? as('own', () => placeOf(fast.value, own.value)).value : 'error';
  try {
    shared.check?.report({ name: entry.label, where });
  } catch {
    // the app's own function: its errors must not reach the call that was compared
  }
}

/** Can only be read once, or holds something like that: `map.values()`. Getters stay alone, because the app may count on that. */
function isReadOnce(value, depth = 4) {
  if (typeof value !== 'object' || value === null || ArrayBuffer.isView(value) || depth === 0) return false;
  if (typeof value.next === 'function') return true;
  const inside = Array.isArray(value) ? value : Object.values(Object.getOwnPropertyDescriptors(value)).map((one) => one.value);
  return inside.some((one) => isReadOnce(one, depth - 1));
}

const copyOf = (entry) => (entry instanceof Uint8Array || typeof entry !== 'object' || entry === null ? entry : { ...entry });
const refill = (list, values) => { list.length = 0; list.push(...values); };

/** For a function that changes this.signatures: what `job` leaves there, or its error. The list itself ends up as it is now. */
function signedBy(job, transaction, start) {
  const { signatures } = transaction;
  const held = [...signatures];
  refill(signatures, start.map(copyOf));
  const outcome = as('fast', job);
  const value = [...signatures];
  refill(signatures, held);
  return 'error' in outcome ? outcome : { value };
}

/** What a replaced function does while the check is on. The original goes first, so the app's call is the same as without us. */
function compared(entry) {
  const { own, fast, again, signs } = entry;
  return function (...args) { // eslint-disable-line func-names
    if (!wanted()) return fast.apply(this, args);
    if (again !== undefined) { // random: does the original find the same for these random numbers?
      const made = as('fast', () => fast.apply(this, args));
      if ('error' in made) return finish(as('own', () => own.apply(this, args)));
      const theirs = as('own', () => again(made.value));
      compare(entry, made, theirs);
      return finish(theirs);
    }
    if (args.some((one) => isReadOnce(one))) return finish(as('own', () => own.apply(this, args)));
    const start = signs ? [...this.signatures].map(copyOf) : undefined;
    const theirs = as('own', () => own.apply(this, args));
    const run = () => fast.apply(this, args);
    compare(entry, signs ? signedBy(run, this, start) : as('fast', run), signs && 'value' in theirs ? { value: [...this.signatures] } : theirs);
    return finish(theirs);
  };
}

function update(entry) {
  if (entry.isOff) entry.run = entry.own;
  else entry.run = shared.check !== undefined && !entry.isReply ? compared(entry) : entry.fast;
}

/**
 * Replaces target[name] with make(original, entry), and returns a function that puts the original back.
 * label: the name in reports. isReply: compares by itself, with one server request for both. signs: changes this.signatures
 * and returns nothing. again: for random results, how the original makes the same one.
 */
export function install(target, name, make, { label, isReply = false, signs = false, again } = {}) {
  const old = Object.getOwnPropertyDescriptor(target, name);
  const own = target[name];
  const entry = { label, own, isReply, signs, again, isOff: false, fast: undefined, run: undefined, compare: (mine, theirs) => compare(entry, mine, theirs) };
  entry.fast = make(own, entry);
  update(entry);
  const replacement = function () { // eslint-disable-line func-names
    const kind = shared.running;
    return (kind === undefined ? entry.run : kind === 'own' ? own : entry.fast).apply(this, arguments);
  };
  for (const [one, value] of Object.entries(Object.getOwnPropertyDescriptors(own))) if (one !== 'arguments' && one !== 'caller') Object.defineProperty(replacement, one, value); // name, length and what hangs on it
  Object.defineProperty(target, name, { writable: true, configurable: true, enumerable: false, ...old, value: replacement });
  entry.update = () => update(entry);
  shared.entries.add(entry);
  return () => {
    if (target[name] === replacement) { // otherwise an app has put its own function around ours: that one stays, and reaches the original
      if (old) Object.defineProperty(target, name, old);
      else delete target[name];
    }
    entry.fast = own;
    entry.isOff = true;
    update(entry);
    shared.entries.delete(entry);
  };
}

const warn = ({ name, where }) => globalThis.console?.warn(`blood-web3: ${name} gave another result than the original${where ? ` (${where})` : ''}. It is off now. Please report this: https://github.com/echohtp/blood-web3/issues`);

/**
 * Check mode: runs a share of all calls twice, here and in the original function, and returns the original's result. A function
 * that gives another result is off from then on, and `report` hears its name. `check(false)` ends it.
 */
export function check(options = true) {
  const { rate = 1, report = warn } = typeof options === 'object' && options !== null ? options : { rate: Number(options) };
  if (!(rate >= 0 && rate <= 1) || typeof report !== 'function') throw new TypeError('Expected check({ rate: 0 to 1, report: function })');
  shared.check = rate > 0 ? { rate, report } : undefined;
  shared.entries.forEach((entry) => entry.update());
}

/** BLOOD_WEB3_CHECK=1, or a share such as 0.01. Node and Bun only: Deno would ask the user for permission. */
export function checkFromEnvironment() {
  if (globalThis.Deno !== undefined || shared.check !== undefined) return;
  let asked;
  try {
    asked = Number(globalThis.process?.env?.BLOOD_WEB3_CHECK);
  } catch {
    // not allowed to look
  }
  if (asked > 0 && asked <= 1) check({ rate: asked });
}
