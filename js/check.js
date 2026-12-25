// Check mode: a share of all calls runs twice, here and in web3.js itself. The app gets web3.js's result. If the two differ,
// that function goes back to web3.js's own and the app hears about it. Nothing here runs while the check is off.
import { isSame } from './same.js';

let settings; // { rate, report } while the check is on
let running; // 'own' or 'fast' while a compared call runs: the functions it calls do the same, without a check of their own

const wanted = () => settings !== undefined && Math.random() < settings.rate;

function as(kind, job) {
  const before = running;
  running = kind;
  try {
    return { value: job() };
  } catch (error) {
    return { error };
  } finally {
    running = before;
  }
}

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
  entry.off();
  const where = 'value' in fast && 'value' in own ? as('own', () => placeOf(fast.value, own.value)).value : 'error';
  try {
    settings?.report({ name: entry.label, where });
  } catch {
    // the app's own function: its errors must not reach the call that was compared
  }
}

const finish = (outcome) => {
  if ('error' in outcome) throw outcome.error;
  return outcome.value;
};

/** The signatures of a transaction, and a way to put them back. */
function signaturesOf({ signatures }) {
  const saved = signatures.map((entry) => (entry instanceof Uint8Array ? entry : { ...entry }));
  return { saved, restore: () => {
    signatures.length = 0;
    signatures.push(...saved.map((entry) => (entry instanceof Uint8Array ? entry : { ...entry })));
  } };
}

/** The function that runs instead of `fast` while the check is on. */
function compared(entry) {
  const { own, fast, name } = entry;
  return function (...args) { // eslint-disable-line func-names
    if (running !== undefined || !wanted()) return (running === 'own' ? own : fast).apply(this, args);
    if (name === 'generate') { // a new key each time: does web3.js find the same public key?
      const made = as('fast', () => fast.apply(this, args));
      const again = as('own', () => this.fromSeed(made.value.secretKey.slice(0, 32)));
      compare(entry, made, again);
      return finish(again);
    }
    const signs = name === 'sign' || name === '_partialSign';
    const before = signs ? signaturesOf(this) : undefined;
    const mine = as('fast', () => fast.apply(this, args));
    if (signs) {
      if ('value' in mine) mine.value = signaturesOf(this).saved;
      before.restore();
    }
    const theirs = as('own', () => own.apply(this, args));
    if (theirs.value instanceof Promise) {
      const settle = (outcome) => Promise.resolve(outcome.value).then((value) => ({ value }), (error) => ({ error }));
      return Promise.all(['error' in mine ? mine : settle(mine), settle(theirs)]).then(([a, b]) => {
        compare(entry, a, b);
        return finish(b);
      });
    }
    compare(entry, mine, signs && 'value' in theirs ? { value: signaturesOf(this).saved } : theirs);
    return finish(theirs);
  };
}

/** For server replies: a copy to read here, so that web3.js can read the original. Undefined if this one is not compared. */
export const copyOf = (reply) => (wanted() ? JSON.parse(JSON.stringify(reply)) : undefined);

/** One replaced function. `replies` functions compare by themselves, with one request for both. */
export function entryOf({ target, name, label, own, fast, isReply }) {
  const set = (value) => Object.defineProperty(target, name, { ...Object.getOwnPropertyDescriptor(target, name), value });
  const entry = {
    label, own, fast, name, isOff: false,
    /** Follows the settings. */
    update() {
      if (!entry.isOff && !isReply) set(settings === undefined ? fast : compared(entry));
    },
    off() {
      entry.isOff = true;
      set(own);
    },
    compare: (mine, theirs) => compare(entry, mine, theirs),
  };
  return entry;
}

const warn = ({ name, where }) => globalThis.console?.warn(`blood-web3: ${name} gave another result than web3.js${where ? ` (${where})` : ''}. It is off now. Please report this: https://github.com/echohtp/blood-web3/issues`);

/** Reads what the app asked for. */
export function setCheck(options) {
  const { rate = 1, report = warn } = typeof options === 'object' && options !== null ? options : { rate: options === true ? 1 : Number(options ?? 1) };
  if (!(rate >= 0 && rate <= 1) || typeof report !== 'function') throw new TypeError('Expected check({ rate: 0 to 1, report: function })');
  settings = rate > 0 ? { rate, report } : undefined;
}

/** BLOOD_WEB3_CHECK=1, or a share such as 0.01. Node and Bun only: Deno would ask the user for permission. */
export function checkFromEnvironment() {
  if (globalThis.Deno !== undefined) return;
  let asked;
  try {
    asked = Number(globalThis.process?.env?.BLOOD_WEB3_CHECK);
  } catch {
    // not allowed to look
  }
  if (asked > 0 && asked <= 1) setCheck({ rate: asked });
}
