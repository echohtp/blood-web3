import * as web3js from '@solana/web3.js';
import { patch as patchPda, unpatch as unpatchPda } from 'blood-pda';
import { encode, decode, engine } from 'blood58';
import bs58 from 'bs58';
import { isNoted, noteOf, writeKey } from './bytes.js';
import { as, check, checkFromEnvironment, install } from './install.js';
import { available, forget, keys } from './keys.js';
import { messages } from './messages.js';
import { replies } from './replies.js';
import { isSame } from './same.js';
import { shared } from './shared.js';

const WEB3 = { // MessageV1 is missing in older versions
  AddressLookupTableAccount: web3js.AddressLookupTableAccount, Connection: web3js.Connection, Keypair: web3js.Keypair, Message: web3js.Message, MessageV0: web3js.MessageV0, MessageV1: web3js.MessageV1, PublicKey: web3js.PublicKey,
  Transaction: web3js.Transaction, TransactionInstruction: web3js.TransactionInstruction, VersionedMessage: web3js.VersionedMessage, VersionedTransaction: web3js.VersionedTransaction,
};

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
        const result = as('fast', () => attempt(target, input)).value;
        const expected = as('own', () => own.apply(other, again));
        trusted = result !== undefined && 'value' in expected && isSame(result, expected.value);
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
  const notes = new Array(1024).fill(undefined);
  const texts = new Array(1024).fill('');
  return function toBase58() {
    const slot = this._bn?.words?.[0] & 1023; // eslint-disable-line no-unsafe-optional-chaining
    if (notes[slot] !== undefined && isNoted(notes[slot], this)) return texts[slot];
    if (!this._bn || !writeKey(this, scratch, 0)) return own.call(this);
    const text = encode(scratch);
    notes[slot] = noteOf(this);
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

/** All of web3.js 1.x? Version 2 and later work differently inside. */
function isVersion1(web3) {
  const { PublicKey: Key } = web3;
  try {
    return Object.keys(WEB3).every((name) => name === 'MessageV1' || Boolean(web3[name])) && Array.isArray(new Key(new Uint8Array(32).fill(5))._bn.words);
  } catch {
    return false;
  }
}

/** The other version of this package (`import` or `require`) was here first. Our blood-pda has put itself on top of it. */
function withoutPda(key, addresses) {
  const before = [...addresses.keys()].map((name) => key[name]);
  unpatchPda(key);
  [...addresses].forEach(([name, value], i) => { if (key[name] !== before[i] && key[name] !== value) Object.defineProperty(key, name, { value }); });
}

/**
 * Speeds up one copy of web3.js 1.x. Importing the package already does this for the copy it finds. Returns the parts
 * that are on, like `active`.
 */
export function patch(web3 = WEB3) {
  if (!isVersion1(web3)) throw new TypeError('Expected @solana/web3.js 1.x');
  const { PublicKey: key } = web3;
  const known = shared.web3.get(key);
  if (known) {
    withoutPda(key, known.addresses);
    return active(web3);
  }
  const undo = [];
  const putAll = (list, options) => {
    for (const [target, name, make, more] of list) {
      if (typeof target?.[name] !== 'function' || !Object.hasOwn(target, name)) continue;
      const owner = Object.keys(web3).find((one) => web3[one] === target || web3[one]?.prototype === target);
      undo.push(install(target, name, make, { label: `${owner ?? 'bs58'}.${name}`, ...options, ...more }));
    }
  };

  let copy;
  let addresses;
  try {
    copy = sharedBase58(key);
    if (copy) {
      const state = shared.bs58.get(copy) ?? { users: 0, undo: [] };
      shared.bs58.set(copy, state);
      if (state.users++ === 0) state.undo = base58(copy).map(([target, name, make]) => install(target, name, make, { label: `bs58.${name}` }));
      undo.push(() => {
        if (--state.users > 0) return;
        state.undo.forEach((back) => back());
        shared.bs58.delete(copy);
      });
    }
    putAll([[key.prototype, 'toBase58', textOf], [key.prototype, 'toBuffer', bytesOf(key)]]);
    putAll(messages(web3).map(([target, name, fast, sample]) => [target, name, (own) => checked(own, fast, sample)]));
    putAll(keys(web3));
    putAll(replies(web3, isSame), { isReply: true });

    unpatchPda(key); // it starts by itself when it is loaded
    const before = Object.getOwnPropertyDescriptors(key);
    patchPda(key);
    const found = Object.keys(before).filter((name) => typeof before[name].value === 'function' && key[name] !== before[name].value).map((name) => [name, key[name]]);
    unpatchPda(key); // from here on its functions are ours to put in and take out
    putAll(found.map(([name, fast]) => [key, name, () => fast]));
    addresses = new Map(found.map(([name]) => [name, key[name]]));
  } catch (error) { // all or nothing
    undo.reverse().forEach((back) => back());
    throw error;
  }
  shared.web3.set(key, { undo, base58: copy !== undefined, addresses });
  return active(web3);
}

export { check, forget };

/** Puts back the functions web3.js came with. */
export function unpatch(web3 = WEB3) {
  const state = shared.web3.get(web3.PublicKey);
  if (!state) return;
  state.undo.reverse().forEach((back) => back());
  shared.web3.delete(web3.PublicKey);
  forget(); // the keys that were kept ready
}

/** Which parts are on? */
export function active(web3 = WEB3) {
  const state = shared.web3.get(web3.PublicKey);
  return {
    replies: state !== undefined, // big server replies
    transactions: state !== undefined, // building, writing and reading them
    signing: state !== undefined && available, // keys, signing and signature checks: Node, Bun and Deno
    addresses: state !== undefined && state.addresses.size > 0, // program and token addresses
    base58: state !== undefined && state.base58 && engine() === 'wasm', // new PublicKey(text)
  };
}

checkFromEnvironment();
patch();
