import * as web3js from '@solana/web3.js';
import { active as pdaActive, patch as patchPda, unpatch as unpatchPda } from 'blood-pda';
import { encode, decode, engine } from 'blood58';
import bs58 from 'bs58';
import { writeKey } from './bytes.js';
import { checkFromEnvironment, entryOf, setCheck } from './check.js';
import { available, forget, keys } from './keys.js';
import { messages } from './messages.js';
import { replies } from './replies.js';
import { isSame } from './same.js';

const WEB3 = { // MessageV1 is missing in older versions
  AddressLookupTableAccount: web3js.AddressLookupTableAccount, Connection: web3js.Connection, Keypair: web3js.Keypair, Message: web3js.Message, MessageV0: web3js.MessageV0, MessageV1: web3js.MessageV1, PublicKey: web3js.PublicKey,
  Transaction: web3js.Transaction, TransactionInstruction: web3js.TransactionInstruction, VersionedMessage: web3js.VersionedMessage, VersionedTransaction: web3js.VersionedTransaction,
};
const patched = new Map(); // PublicKey class: { undo, entries, base58 }

/** `fast` for the usual case, `own` for the rest. The first call compares both on a sample, and `own` stays if they differ. */
function checked(own, fast, sample) {
  let trusted;
  const attempt = (target, args) => {
    try {
      return fast.apply(target, args);
    } catch {
      return undefined; // web3.js throws its own error
    }
  };
  return function (...args) { // eslint-disable-line func-names
    if (trusted === undefined) {
      trusted = false; // the sample itself must not come back here
      try {
        const [target, input] = sample();
        const [other, again] = sample();
        const result = attempt(target, input);
        trusted = result !== undefined && isSame(result, own.apply(other, again));
      } catch {
        // stays off
      }
    }
    return (trusted ? attempt(this, args) : undefined) ?? own.apply(this, args);
  };
}

/** Address to text, remembering the last few hundred. */
function textOf(own) {
  const scratch = new Uint8Array(32);
  const numbers = new Array(1024);
  const texts = new Array(1024);
  return function toBase58() {
    const number = this._bn;
    const slot = number?.words?.[0] & 1023; // eslint-disable-line no-unsafe-optional-chaining
    if (numbers[slot] === number && number !== undefined) return texts[slot];
    if (number === undefined || !writeKey(this, scratch, 0)) return own.call(this);
    const text = encode(scratch);
    numbers[slot] = number;
    texts[slot] = text;
    return text;
  };
}

/** Address to bytes. toBytes() uses this too. */
function bytesOf(PublicKey) {
  const { constructor: Buffer } = new PublicKey(new Uint8Array(32)).toBuffer(); // web3.js's own Buffer, also in browsers
  return (own) => function toBuffer() {
    const bytes = Buffer.allocUnsafe(32);
    return this._bn && writeKey(this, bytes, 0) ? bytes : own.call(this);
  };
}

/** The bs58 copy this web3.js uses, if it can be found. */
function sharedBase58(web3Key) {
  const reaches = (copy) => {
    let seen = false;
    const own = copy?.decode;
    if (typeof own !== 'function') return false;
    try {
      copy.decode = (value) => { seen = true; return own(value); };
      new web3Key('11111111111111111111111111111111'); // eslint-disable-line no-new, new-cap
    } catch {
      // a copy that cannot be changed
    }
    try { copy.decode = own; } catch { /* the same */ }
    return seen;
  };
  if (reaches(bs58)) return bs58;
  try { // Node with several copies installed: look next to web3.js
    const { createRequire } = globalThis.process.getBuiltinModule('module');
    const from = createRequire(`${globalThis.process.cwd()}/x.js`);
    const copy = createRequire(from.resolve('@solana/web3.js'))('bs58');
    return reaches(copy) ? copy : undefined;
  } catch {
    return undefined;
  }
}

/** Faster base58 for addresses. Anything that is not 32 bytes goes to bs58 itself: signatures, secret keys, bad input. */
function base58(copy) {
  const { constructor: Buffer } = copy.decode('11');
  return [
    [copy, 'encode', (own) => (source) => (source instanceof Uint8Array && source.length === 32 ? encode(source) : own(source))],
    [copy, 'decode', (own) => (text) => {
      if (typeof text === 'string' && text.length > 31 && text.length < 45) {
        try {
          const bytes = decode(text);
          if (bytes.length === 32) return Buffer.from(bytes.buffer, bytes.byteOffset, 32);
        } catch {
          // bs58 throws its own error
        }
      }
      return own(text);
    }],
  ];
}

/** web3.js 2 and later work differently inside. */
function isVersion1({ PublicKey: Key, Connection }) {
  try {
    return typeof Connection === 'function' && Array.isArray(new Key(new Uint8Array(32).fill(5))._bn.words);
  } catch {
    return false;
  }
}

/**
 * Speeds up one copy of web3.js 1.x. Importing the package already does this for the copy it finds. Returns the parts
 * that are on, like `active`.
 */
export function patch(web3 = WEB3) {
  const { PublicKey: key } = web3;
  if (!isVersion1(web3)) throw new TypeError('Expected @solana/web3.js 1.x');
  if (patched.has(key)) return active(web3);
  const undo = [];
  const entries = [];
  const labelOf = (target, name) => `${Object.keys(web3).find((one) => web3[one] === target || (target !== undefined && web3[one]?.prototype === target)) ?? 'bs58'}.${name}`;
  const note = (target, name, own, isReply) => {
    const entry = entryOf({ target, name, label: labelOf(target, name), own, fast: target[name], isReply });
    entries.push(entry);
    return entry;
  };
  const putAll = (list, isReply = false) => {
    for (const [target, name, make] of list) {
      if (typeof target?.[name] !== 'function' || !Object.hasOwn(target, name)) continue;
      const old = Object.getOwnPropertyDescriptor(target, name);
      let entry; // only needed once the function runs
      Object.defineProperty(target, name, { ...old, value: make(target[name], (mine, theirs) => entry.compare(mine, theirs)) });
      undo.push(() => Object.defineProperty(target, name, old));
      entry = note(target, name, old.value, isReply);
    }
  };

  const copy = sharedBase58(key);
  if (copy) putAll(base58(copy));
  putAll([[key.prototype, 'toBase58', textOf], [key.prototype, 'toBuffer', bytesOf(key)]]);
  putAll(messages(web3).map(([target, name, fast, sample]) => [target, name, (own) => checked(own, fast, sample)]));
  putAll(keys(web3));
  putAll(replies(web3, isSame), true);
  patched.set(key, { undo, entries, base58: copy !== undefined });
  const before = Object.getOwnPropertyDescriptors(key);
  patchPda(key);
  for (const name of Object.keys(before)) if (typeof before[name].value === 'function' && key[name] !== before[name].value) note(key, name, before[name].value);
  entries.forEach((entry) => entry.update());
  return active(web3);
}

/** Drops the keys that were kept ready for the next signature. The parts stay on. */
export { forget };

/** Puts back the functions web3.js came with. */
export function unpatch(web3 = WEB3) {
  const state = patched.get(web3.PublicKey);
  if (!state) return;
  unpatchPda(web3.PublicKey);
  state.undo.reverse().forEach((put) => put());
  patched.delete(web3.PublicKey);
  forget(); // the keys that were kept ready
}

/**
 * Check mode: runs a share of all calls twice, here and in web3.js itself, and returns web3.js's result. A function that gives
 * another result goes back to web3.js's own, and `report` hears its name. `check(false)` ends it.
 */
export function check(options) {
  setCheck(options);
  for (const { entries } of patched.values()) entries.forEach((entry) => entry.update());
}

/** Which parts are on? */
export function active(web3 = WEB3) {
  const state = patched.get(web3.PublicKey);
  return {
    replies: state !== undefined, // big server replies
    transactions: state !== undefined, // building, writing and reading them
    signing: state !== undefined && available, // keys, signing and signature checks: Node, Bun and Deno
    addresses: pdaActive(web3.PublicKey), // program and token addresses
    base58: state !== undefined && state.base58 && engine() === 'wasm', // new PublicKey(text)
  };
}

checkFromEnvironment();
patch();
