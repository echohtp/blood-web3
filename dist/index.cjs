// blood-web3: built by scripts/build.mjs from js/. Do not edit.
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// js/index.js
var index_exports = {};
__export(index_exports, {
  active: () => active,
  check: () => check,
  forget: () => forget,
  patch: () => patch,
  unpatch: () => unpatch
});
module.exports = __toCommonJS(index_exports);
var web3js = __toESM(require("@solana/web3.js"), 1);
var import_blood_pda = require("blood-pda");
var import_blood583 = require("blood58");
var import_bs58 = __toESM(require("bs58"), 1);

// js/bytes.js
function writeKey(key, to, at) {
  const { words, length, negative, red } = key._bn;
  if (length > 10 || negative !== 0 || red) return false;
  let held = 0;
  let bits = 0;
  let next = at + 31;
  for (let i = 0; i < 10; i++) {
    const word = i < length ? words[i] : 0;
    if (!(word >= 0 && word < 67108864)) return false;
    held |= word << bits;
    const rest = bits > 6 ? word >>> 32 - bits : 0;
    to[next--] = held;
    to[next--] = held >>> 8;
    to[next--] = held >>> 16;
    if (i === 9) return word < 4194304;
    if (bits >= 6) {
      to[next--] = held >>> 24;
      held = rest;
      bits -= 6;
    } else {
      held >>>= 24;
      bits += 2;
    }
  }
  return true;
}
function keyMaker(PublicKey2) {
  const { constructor: BN } = new PublicKey2(new Uint8Array(32).fill(1))._bn;
  const holder = { _bn: null };
  const direct = (bytes, at) => {
    const four = (i) => (bytes[at + i] << 24 | bytes[at + i + 1] << 16 | bytes[at + i + 2] << 8 | bytes[at + i + 3]) >>> 0;
    const a = four(28);
    const b = four(24);
    const c = four(20);
    const d = four(16);
    const e = four(12);
    const f = four(8);
    const g = four(4);
    const h = four(0);
    const words = [
      a & 67108863,
      (a >>> 26 | b << 6) & 67108863,
      (b >>> 20 | c << 12) & 67108863,
      (c >>> 14 | d << 18) & 67108863,
      (d >>> 8 | e << 24) & 67108863,
      e >>> 2 & 67108863,
      (e >>> 28 | f << 4) & 67108863,
      (f >>> 22 | g << 10) & 67108863,
      (g >>> 16 | h << 16) & 67108863,
      h >>> 10,
      0
    ];
    let length = 10;
    while (length > 1 && words[length - 1] === 0) length--;
    const number2 = new BN(null);
    number2.words = words;
    number2.length = length;
    holder._bn = number2;
    return new PublicKey2(holder);
  };
  const plain = (bytes, at) => new PublicKey2(bytes.subarray(at, at + 32));
  try {
    for (let i = 0; i < 40; i++) {
      const bytes = Uint8Array.from({ length: 32 }, (_, n) => n < i ? 0 : n * 37 + i * 101 + 129 & 255);
      const [ours, own] = [direct(bytes, 0)._bn, plain(bytes, 0)._bn];
      if (JSON.stringify([ours.words, ours.length, ours.negative, ours.red, Object.keys(ours)]) !== JSON.stringify([own.words, own.length, own.negative, own.red, Object.keys(own)])) return plain;
    }
    return direct;
  } catch {
    return plain;
  }
}
var noteOf = ({ _bn: { words, length, negative } }) => negative === 0 ? words.slice(0, length) : void 0;
function isNoted(note, { _bn: { words, length, negative, red } }) {
  if (note === void 0 || note.length !== length || negative !== 0 || red) return false;
  for (let i = 0; i < length; i++) if (note[i] !== words[i]) return false;
  return true;
}
function numberCopier(PublicKey2) {
  const { constructor: BN } = new PublicKey2(new Uint8Array(32).fill(1))._bn;
  return (key) => {
    const { words, length, negative, red } = key._bn;
    if (length > 10 || negative !== 0 || red || length === 10 && words[9] >= 4194304) throw new TypeError("an unusual key");
    const number2 = new BN(null);
    number2.words = words.slice();
    number2.length = length;
    return { _bn: number2 };
  };
}
function isSameKey(a, b) {
  const [x, y] = [a._bn, b._bn];
  if (x === y) return true;
  if (x.length !== y.length || x.negative !== y.negative) return false;
  for (let i = 0; i < x.length; i++) if (x.words[i] !== y.words[i]) return false;
  return true;
}
var shortId = ({ _bn: { words, length } }) => length > 1 ? words[0] + words[1] * 67108864 : words[0];

// js/same.js
function isSame(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null || Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (typeof a.toBase58 === "function") return a.toBase58() === b.toBase58();
  if (a instanceof Uint8Array) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  if (a instanceof Map) return isSame([...a], [...b]);
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every((name) => Object.hasOwn(b, name) && isSame(a[name], b[name]));
}

// js/shared.js
var NAME = /* @__PURE__ */ Symbol.for("blood-web3/1");
var fresh = () => ({
  web3: /* @__PURE__ */ new Map(),
  // PublicKey class: { undo, base58, addresses: the functions of blood-pda by name }
  bs58: /* @__PURE__ */ new Map(),
  // bs58 copy: { users, undo }
  layouts: /* @__PURE__ */ new Map(),
  // spl-token layout: undo
  nacl: /* @__PURE__ */ new Map(),
  // tweetnacl: undo
  entries: /* @__PURE__ */ new Set(),
  // every replaced function
  check: void 0,
  // { rate, report } while the check is on
  running: void 0,
  // 'own' or 'fast': what replaced functions do right now, for a comparison
  ready: /* @__PURE__ */ new WeakMap(),
  // keys.js
  made: /* @__PURE__ */ new WeakMap()
  // keys.js
});
function find() {
  try {
    if (globalThis[NAME] === void 0) Object.defineProperty(globalThis, NAME, { value: fresh() });
    return globalThis[NAME];
  } catch {
    return fresh();
  }
}
var shared = find();

// js/install.js
function as(kind, job) {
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
var finish = (outcome) => {
  if ("error" in outcome) throw outcome.error;
  return outcome.value;
};
var wanted = () => shared.check !== void 0 && Math.random() < shared.check.rate;
function placeOf(a, b, path = []) {
  const isPlain = (value) => typeof value === "object" && value !== null && typeof value.toBase58 !== "function";
  if (isPlain(a) && isPlain(b)) {
    for (const name of /* @__PURE__ */ new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (Object.hasOwn(a, name) !== Object.hasOwn(b, name) || !isSame(a[name], b[name])) return placeOf(a[name], b[name], [...path, name]);
    }
  }
  return path.join(".");
}
function compare(entry, fast, own) {
  const same = as("own", () => "error" in own ? "error" in fast && String(fast.error) === String(own.error) : "value" in fast && isSame(fast.value, own.value)).value;
  if (same) return;
  entry.isOff = true;
  update(entry);
  const where = "value" in fast && "value" in own ? as("own", () => placeOf(fast.value, own.value)).value : "error";
  try {
    shared.check?.report({ name: entry.label, where });
  } catch {
  }
}
function isReadOnce(value, depth = 4) {
  if (typeof value !== "object" || value === null || ArrayBuffer.isView(value) || depth === 0) return false;
  if (typeof value.next === "function") return true;
  const inside = Array.isArray(value) ? value : Object.values(Object.getOwnPropertyDescriptors(value)).map((one2) => one2.value);
  return inside.some((one2) => isReadOnce(one2, depth - 1));
}
var copyOf = (entry) => entry instanceof Uint8Array || typeof entry !== "object" || entry === null ? entry : { ...entry };
var refill = (list2, values) => {
  list2.length = 0;
  list2.push(...values);
};
function signedBy(job, transaction2, start) {
  const { signatures: signatures2 } = transaction2;
  const held = [...signatures2];
  refill(signatures2, start.map(copyOf));
  const outcome = as("fast", job);
  const value = [...signatures2];
  refill(signatures2, held);
  return "error" in outcome ? outcome : { value };
}
function compared(entry) {
  const { own, fast, again, signs } = entry;
  return function(...args) {
    if (!wanted()) return fast.apply(this, args);
    if (again !== void 0) {
      const made = as("fast", () => fast.apply(this, args));
      if ("error" in made) return finish(as("own", () => own.apply(this, args)));
      const theirs2 = as("own", () => again(made.value));
      compare(entry, made, theirs2);
      return finish(theirs2);
    }
    if (args.some((one2) => isReadOnce(one2))) return finish(as("own", () => own.apply(this, args)));
    const start = signs ? [...this.signatures].map(copyOf) : void 0;
    const theirs = as("own", () => own.apply(this, args));
    const run = () => fast.apply(this, args);
    compare(entry, signs ? signedBy(run, this, start) : as("fast", run), signs && "value" in theirs ? { value: [...this.signatures] } : theirs);
    return finish(theirs);
  };
}
function update(entry) {
  if (entry.isOff) entry.run = entry.own;
  else entry.run = shared.check !== void 0 && !entry.isReply ? compared(entry) : entry.fast;
}
function install(target, name, make, { label, isReply = false, signs = false, again } = {}) {
  const old = Object.getOwnPropertyDescriptor(target, name);
  const own = target[name];
  const entry = { label, own, isReply, signs, again, isOff: false, fast: void 0, run: void 0, compare: (mine, theirs) => compare(entry, mine, theirs) };
  entry.fast = make(own, entry);
  update(entry);
  const replacement = function() {
    const kind = shared.running;
    return (kind === void 0 ? entry.run : kind === "own" ? own : entry.fast).apply(this, arguments);
  };
  for (const [one2, value] of Object.entries(Object.getOwnPropertyDescriptors(own))) if (one2 !== "arguments" && one2 !== "caller") Object.defineProperty(replacement, one2, value);
  Object.defineProperty(target, name, { writable: true, configurable: true, enumerable: false, ...old, value: replacement });
  entry.update = () => update(entry);
  shared.entries.add(entry);
  return () => {
    if (target[name] === replacement) {
      if (old) Object.defineProperty(target, name, old);
      else delete target[name];
    }
    entry.fast = own;
    entry.isOff = true;
    update(entry);
    shared.entries.delete(entry);
  };
}
var warn = ({ name, where }) => globalThis.console?.warn(`blood-web3: ${name} gave another result than the original${where ? ` (${where})` : ""}. It is off now. Please report this: https://github.com/echohtp/blood-web3/issues`);
function check(options = true) {
  const { rate = 1, report = warn } = typeof options === "object" && options !== null ? options : { rate: Number(options) };
  if (!(rate >= 0 && rate <= 1) || typeof report !== "function") throw new TypeError("Expected check({ rate: 0 to 1, report: function })");
  shared.check = rate > 0 ? { rate, report } : void 0;
  shared.entries.forEach((entry) => entry.update());
}
function checkFromEnvironment() {
  if (globalThis.Deno !== void 0 || shared.check !== void 0) return;
  let asked;
  try {
    asked = Number(globalThis.process?.env?.BLOOD_WEB3_CHECK);
  } catch {
  }
  if (asked > 0 && asked <= 1) check({ rate: asked });
}

// js/keys.js
var PKCS8 = [48, 46, 2, 1, 0, 48, 5, 6, 3, 43, 101, 112, 4, 34, 4, 32];
var SPKI = [48, 42, 48, 5, 6, 3, 43, 101, 112, 3, 33, 0];
var crypto = null;
function wrap(head, body) {
  const key = globalThis.Buffer.alloc(head.length + 32);
  key.set(head);
  key.set(body, head.length);
  return key;
}
function privateKey(seed) {
  return { key: wrap(PKCS8, seed), format: "der", type: "pkcs8" };
}
var isBytes = (value, size) => value instanceof Uint8Array && value.length === size;
function withKey(seed, job) {
  const key = privateKey(seed);
  try {
    return job(key);
  } finally {
    key.key.fill(0);
  }
}
function forget() {
  shared.ready = /* @__PURE__ */ new WeakMap();
  shared.made = /* @__PURE__ */ new WeakMap();
}
function readyKey(signer, seed) {
  const known = shared.ready.get(signer);
  if (known !== void 0) {
    if (crypto.timingSafeEqual(known.seed, seed)) return known;
    known.seed.fill(0);
  }
  const entry = { seed: new Uint8Array(seed), key: withKey(seed, (key) => crypto.createPrivateKey(key)), publicKey: void 0 };
  shared.ready.set(signer, entry);
  return entry;
}
var pointOf = (key) => new Uint8Array(crypto.createPublicKey(key).export({ format: "der", type: "spki" }).subarray(12));
function derived(entry) {
  entry.publicKey ??= pointOf(entry.key);
  return entry.publicKey;
}
var signWith = ({ key }, message2) => new Uint8Array(crypto.sign(null, message2, key));
function sign(message2, signer) {
  const secretKey = signer.secretKey;
  if (!isBytes(secretKey, 64) || !(message2 instanceof Uint8Array)) return void 0;
  return signWith(readyKey(signer, secretKey.subarray(0, 32)), message2);
}
function remember(stored, signature, message2, signer) {
  const entry = shared.ready.get(signer);
  if (entry !== void 0 && typeof stored === "object" && stored !== null) shared.made.set(stored, { signature, message: new Uint8Array(message2), publicKey: derived(entry) });
}
var isEqual = (a, b) => globalThis.Buffer.compare(a, b) === 0;
var isKnown = (signature, message2, publicKey) => {
  const known = shared.made.get(signature);
  return known !== void 0 && isEqual(known.signature, signature) && isEqual(known.publicKey, publicKey) && isEqual(known.message, message2);
};
function publicKeyOf(seed) {
  return pointOf(withKey(seed, (key) => crypto.createPrivateKey(key)));
}
function newPair() {
  const { privateKey: secret, publicKey } = crypto.generateKeyPairSync("ed25519", {
    privateKeyEncoding: { format: "der", type: "pkcs8" },
    publicKeyEncoding: { format: "der", type: "spki" }
  });
  const secretKey = new Uint8Array(64);
  secretKey.set(secret.subarray(16, 48));
  secretKey.set(publicKey.subarray(12), 32);
  secret.fill(0);
  return secretKey;
}
var isPlainPoint = (bytes, at) => {
  const [top, next] = [bytes[at + 31] & 127, bytes[at + 30]];
  return !(top === 127 && next === 255) && !(top === 0 && next === 0);
};
function verify(signature, message2, publicKey) {
  return crypto.verify(null, message2, { key: wrap(SPKI, publicKey), format: "der", type: "spki" }, signature);
}
var sha512 = (data) => new Uint8Array(crypto.createHash("sha512").update(data).digest());
function isValid(signature, message2, publicKey) {
  if (!isBytes(signature, 64) || !isBytes(publicKey, 32) || !(message2 instanceof Uint8Array)) return false;
  if (!isPlainPoint(signature, 0) || !isPlainPoint(publicKey, 0)) return false;
  return isKnown(signature, message2, publicKey) || verify(signature, message2, publicKey);
}
try {
  crypto = globalThis.process?.getBuiltinModule?.("crypto") ?? null;
  if (crypto !== null && !works()) crypto = null;
} catch {
  crypto = null;
}
function works() {
  const { Buffer: Buffer2 } = globalThis;
  const seed = Buffer2.from("4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb", "hex");
  const publicKey = Buffer2.from("3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c", "hex");
  const signature = Buffer2.from("92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00", "hex");
  const message2 = Uint8Array.of(114);
  const entry = readyKey({}, seed);
  const pair = newPair();
  return isEqual(derived(entry), publicKey) && isEqual(publicKeyOf(seed), publicKey) && isEqual(signWith(entry, message2), signature) && verify(signature, message2, publicKey) && !verify(signature, Uint8Array.of(115), publicKey) && isEqual(publicKeyOf(pair.subarray(0, 32)), pair.subarray(32)) && sha512(message2).length === 64;
}
var available = crypto !== null;
function keys({ Keypair: Keypair2, Transaction: Transaction2, VersionedTransaction: VersionedTransaction2 }) {
  if (!available) return [];
  const allValid = ({ signatures: signatures2 }, message2, requireAll) => !signatures2.includes(void 0) && signatures2.every(({ signature, publicKey }) => signature === null ? !requireAll : isValid(signature, message2, publicKey.toBytes()));
  return [
    [Keypair2, "generate", () => function generate() {
      const secretKey = newPair();
      return new Keypair2({ publicKey: secretKey.slice(32), secretKey });
    }, { again: (made) => Keypair2.fromSeed(made.secretKey.slice(0, 32)) }],
    [Keypair2, "fromSeed", (own) => function fromSeed(seed) {
      if (!isBytes(seed, 32)) return own.apply(this, arguments);
      const publicKey = publicKeyOf(seed);
      const secretKey = new Uint8Array(64);
      secretKey.set(seed);
      secretKey.set(publicKey, 32);
      return new Keypair2({ publicKey, secretKey });
    }],
    [Keypair2, "fromSecretKey", (own) => function fromSecretKey(secretKey, options) {
      if (!isBytes(secretKey, 64) || options?.skipValidation) return own.apply(this, arguments);
      const found = publicKeyOf(secretKey.subarray(0, 32));
      if (found.some((byte, i) => byte !== secretKey[32 + i])) return own.apply(this, arguments);
      return new Keypair2({ publicKey: secretKey.slice(32, 64), secretKey });
    }],
    [VersionedTransaction2.prototype, "sign", (own) => function(signers) {
      if (!Array.isArray(signers)) return own.apply(this, arguments);
      const message2 = this.message.serialize();
      const required = this.message.staticAccountKeys.slice(0, this.message.header.numRequiredSignatures);
      for (let i = 0; i < signers.length; i++) {
        const signer = signers[i];
        const index = required.findIndex((key) => key.equals(signer.publicKey));
        const signature = index < 0 ? void 0 : sign(message2, signer);
        if (signature === void 0) return own.call(this, signers.slice(i));
        this.signatures[index] = signature;
      }
      return void 0;
    }, { signs: true }],
    [Transaction2.prototype, "_partialSign", (own) => function(message2, ...signers) {
      const bytes = message2.serialize();
      for (let i = 0; i < signers.length; i++) {
        const signer = signers[i];
        const signature = sign(bytes, signer);
        if (signature === void 0) return own.call(this, message2, ...signers.slice(i));
        this._addSignature(signer.publicKey, signature);
        remember(this.signatures.find(({ publicKey }) => publicKey.equals(signer.publicKey))?.signature, signature, bytes, signer);
      }
      return void 0;
    }, { signs: true }],
    [Transaction2.prototype, "_getMessageSignednessErrors", (own) => function(message2, requireAll) {
      return allValid(this, message2, requireAll) ? void 0 : own.apply(this, arguments);
    }],
    [Transaction2.prototype, "_verifySignatures", (own) => function(message2, requireAll) {
      return allValid(this, message2, requireAll) ? true : own.apply(this, arguments);
    }]
  ];
}

// js/messages.js
var import_blood58 = require("blood58");
var PACKET = 1232;
var isByte = (value) => Number.isInteger(value) && value >= 0 && value < 256;
var Writer = class {
  bytes = new Uint8Array(PACKET);
  at = 0;
  failed = false;
  byte(value) {
    if (!isByte(value) || this.at >= PACKET) this.failed = true;
    else this.bytes[this.at++] = value;
  }
  length(value) {
    let rest = value;
    while (rest > 127) {
      this.byte(rest & 127 | 128);
      rest >>= 7;
    }
    this.byte(rest);
  }
  many(values) {
    if (!(values instanceof Uint8Array) || this.at + values.length > PACKET) this.failed = true;
    else {
      this.bytes.set(values, this.at);
      this.at += values.length;
    }
  }
  /** A length, then that many bytes. */
  list(values) {
    this.length(values.length);
    if (values instanceof Uint8Array) this.many(values);
    else if (Array.isArray(values)) for (let i = 0; i < values.length; i++) this.byte(values[i]);
    else this.failed = true;
  }
  /** The 32 bytes behind an address in text form. */
  text(address2) {
    const bytes = (0, import_blood58.decode)(address2);
    if (bytes.length !== 32) this.failed = true;
    else this.many(bytes);
  }
  key(key) {
    if (this.at + 32 > PACKET || !writeKey(key, this.bytes, this.at)) this.failed = true;
    else this.at += 32;
  }
};
var Reader = class {
  constructor(bytes) {
    this.bytes = bytes;
    this.at = 0;
    this.failed = false;
  }
  byte() {
    if (this.at >= this.bytes.length) {
      this.failed = true;
      return 0;
    }
    return this.bytes[this.at++];
  }
  length() {
    let value = 0;
    for (let shift = 0; shift < 21; shift += 7) {
      const byte = this.byte();
      value |= (byte & 127) << shift;
      if (byte < 128) return value;
    }
    this.failed = true;
    return 0;
  }
  /** A view of the next bytes. */
  view(size) {
    if (this.at + size > this.bytes.length) {
      this.failed = true;
      return this.bytes.subarray(0, 0);
    }
    this.at += size;
    return this.bytes.subarray(this.at - size, this.at);
  }
  list() {
    return Array.from(this.view(this.length()));
  }
  /** A little-endian number of 4 bytes. */
  four() {
    return this.byte() + this.byte() * 2 ** 8 + this.byte() * 2 ** 16 + this.byte() * 2 ** 24;
  }
};
function accountsOf(instructions, payerKey) {
  if (!Array.isArray(instructions)) return void 0;
  const accounts2 = [];
  const byId = /* @__PURE__ */ new Map();
  const add = (key) => {
    const id = shortId(key);
    const last = byId.get(id);
    for (let account3 = last; account3 !== void 0; account3 = account3.before) if (isSameKey(account3.key, key)) return account3;
    const account2 = { key, isSigner: false, isWritable: false, isInvoked: false, index: -1, before: last };
    byId.set(id, account2);
    accounts2.push(account2);
    return account2;
  };
  const payer = add(payerKey);
  payer.isSigner = true;
  payer.isWritable = true;
  const used = [];
  for (const { programId, keys: keys2 } of instructions) {
    if (!Array.isArray(keys2) || keys2.includes(void 0)) return void 0;
    const program = add(programId);
    program.isInvoked = true;
    const list2 = keys2.map(({ pubkey, isSigner, isWritable }) => {
      const account2 = add(pubkey);
      if (isSigner) account2.isSigner = true;
      if (isWritable) account2.isWritable = true;
      return account2;
    });
    used.push({ program, list: list2 });
  }
  return accounts2.length > 256 ? void 0 : { accounts: accounts2, used };
}
var indexes = /* @__PURE__ */ new WeakMap();
function placesOf(addresses) {
  const known = indexes.get(addresses);
  if (known !== void 0 && known.ids.length === addresses.length) {
    let i = 0;
    while (i < addresses.length && shortId(addresses[i]) === known.ids[i]) i++;
    if (i === addresses.length) return known.places;
  }
  const places = /* @__PURE__ */ new Map();
  const ids = [];
  for (let i = 0; i < addresses.length; i++) {
    const id = shortId(addresses[i]);
    const same = places.get(id);
    if (same === void 0) places.set(id, [i]);
    else same.push(i);
    ids.push(id);
  }
  indexes.set(addresses, { ids, places });
  return places;
}
function lookUp(table2, accounts2, found, isWritable) {
  const { addresses } = table2.state;
  if (!Array.isArray(addresses)) return void 0;
  const places = placesOf(addresses);
  const positions = [];
  for (let i = 0; i < accounts2.length; i++) {
    const account2 = accounts2[i];
    if (account2 === void 0 || account2.isSigner || account2.isInvoked || account2.isWritable !== isWritable) continue;
    const index = places.get(shortId(account2.key))?.find((place) => isSameKey(addresses[place], account2.key));
    if (index === void 0) continue;
    if (index > 255) return void 0;
    positions.push(index);
    found.push(account2);
    accounts2[i] = void 0;
  }
  return positions;
}
function arrange(accounts2) {
  const groups = [[], [], [], []];
  for (const account2 of accounts2) if (account2 !== void 0) groups[(account2.isSigner ? 0 : 2) + (account2.isWritable ? 0 : 1)].push(account2);
  const ordered = groups.flat();
  ordered.forEach((account2, i) => {
    account2.index = i;
  });
  return {
    ordered,
    header: { numRequiredSignatures: groups[0].length + groups[1].length, numReadonlySignedAccounts: groups[1].length, numReadonlyUnsignedAccounts: groups[3].length }
  };
}
var order;
var RANKS = new Uint8Array(128);
for (const [i, letters] of [..."0123456789", ...Array.from({ length: 26 }, (_, n) => String.fromCharCode(97 + n))].entries()) for (const letter of [letters, letters.toUpperCase()]) RANKS[letter.charCodeAt(0)] = i;
function rankOf(address2) {
  let rank = 0;
  for (let i = 0; i < 10; i++) rank = rank * 36 + RANKS[address2.charCodeAt(i)];
  return rank;
}
var compiled = /* @__PURE__ */ new WeakMap();
function inputsOf(recentBlockhash, feePayer, instructions) {
  const notes = /* @__PURE__ */ new Map();
  const note = (key) => {
    let made = notes.get(key);
    if (made === void 0) notes.set(key, made = noteOf(key));
    return made;
  };
  const list2 = [recentBlockhash, note(feePayer)];
  for (const { programId, keys: keys2, data } of instructions) {
    list2.push(note(programId), keys2.length, new Uint8Array(data));
    for (const { pubkey, isSigner, isWritable } of keys2) list2.push(note(pubkey), isSigner, isWritable);
  }
  return list2;
}
function isSameData(a, b) {
  if (!(b instanceof Uint8Array) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
function isUnchanged(list2, recentBlockhash, feePayer, instructions) {
  if (list2[0] !== recentBlockhash || !isNoted(list2[1], feePayer)) return false;
  let at = 2;
  for (const { programId, keys: keys2, data } of instructions) {
    if (at >= list2.length || !isNoted(list2[at], programId) || list2[at + 1] !== keys2.length || !isSameData(list2[at + 2], data)) return false;
    at += 3;
    for (const { pubkey, isSigner, isWritable } of keys2) {
      if (!isNoted(list2[at], pubkey) || list2[at + 1] !== isSigner || list2[at + 2] !== isWritable) return false;
      at += 3;
    }
  }
  return at === list2.length;
}
function messages({ AddressLookupTableAccount: AddressLookupTableAccount2, PublicKey: PublicKey2, Message: Message2, MessageV0: MessageV02, MessageV1: MessageV12, VersionedMessage: VersionedMessage2, Transaction: Transaction2, TransactionInstruction: TransactionInstruction2, VersionedTransaction: VersionedTransaction2 }) {
  const { constructor: Buffer2 } = new PublicKey2(new Uint8Array(32)).toBuffer();
  const keyFrom = keyMaker(PublicKey2);
  const numberOf = numberCopier(PublicKey2);
  function compileV0({ payerKey, instructions, recentBlockhash, addressLookupTableAccounts }) {
    if (addressLookupTableAccounts && !Array.isArray(addressLookupTableAccounts)) return void 0;
    const found = accountsOf(instructions, payerKey);
    if (found === void 0) return void 0;
    const { accounts: accounts2, used } = found;
    const writable = [];
    const readonly = [];
    const addressTableLookups = [];
    for (const table2 of addressLookupTableAccounts || []) {
      const writableIndexes = lookUp(table2, accounts2, writable, true);
      const readonlyIndexes = lookUp(table2, accounts2, readonly, false);
      if (writableIndexes === void 0 || readonlyIndexes === void 0) return void 0;
      if (writableIndexes.length + readonlyIndexes.length > 0) addressTableLookups.push({ accountKey: table2.key, writableIndexes, readonlyIndexes });
    }
    const { ordered, header: header2 } = arrange(accounts2);
    let next = ordered.length;
    for (const account2 of writable) account2.index = next++;
    for (const account2 of readonly) account2.index = next++;
    return new MessageV02({
      header: header2,
      staticAccountKeys: ordered.map(({ key: key2 }) => new PublicKey2(numberOf(key2))),
      recentBlockhash,
      compiledInstructions: used.map(({ program, list: list2 }, i) => ({
        programIdIndex: program.index,
        accountKeyIndexes: list2.map(({ index }) => index),
        data: instructions[i].data
      })),
      addressTableLookups
    });
  }
  function compileLegacy({ payerKey, instructions, recentBlockhash }) {
    const found = accountsOf(instructions, payerKey);
    if (found === void 0 || instructions.some(({ data }) => !(data instanceof Uint8Array))) return void 0;
    const { ordered, header: header2 } = arrange(found.accounts);
    return new Message2({
      header: header2,
      accountKeys: ordered.map(({ key: key2 }) => numberOf(key2)),
      // Message makes keys of them
      recentBlockhash,
      instructions: found.used.map(({ program, list: list2 }, i) => ({
        programIdIndex: program.index,
        accounts: list2.map(({ index }) => index),
        data: (0, import_blood58.encode)(instructions[i].data)
      }))
    });
  }
  const messageFrom = ({ header: header2, accountKeys, recentBlockhash, instructions }) => new Message2({
    header: { ...header2 },
    accountKeys: accountKeys.map(numberOf),
    recentBlockhash,
    instructions: instructions.map(({ programIdIndex, accounts: accounts2, data }) => ({ programIdIndex, accounts: accounts2.slice(), data }))
  });
  function compileTransaction() {
    if (this.signatures.includes(void 0)) return void 0;
    const known = compiled.get(this);
    if (this._message) {
      if (known?.message === this._message && known.json === this._json && !this.nonceInfo && this.feePayer && isUnchanged(known.inputs, this.recentBlockhash, this.feePayer, this.instructions) && known.signers.length === this.signatures.length && known.signers.every((note, i) => isNoted(note, this.signatures[i].publicKey))) return this._message;
      if (JSON.stringify(this.toJSON()) === JSON.stringify(this._json)) return this._message;
    }
    let { recentBlockhash, instructions } = this;
    if (this.nonceInfo) {
      const { nonce, nonceInstruction } = this.nonceInfo;
      recentBlockhash = nonce;
      if (instructions[0] != nonceInstruction) instructions = [nonceInstruction, ...instructions];
    }
    const feePayer = this.feePayer || this.signatures[0]?.publicKey;
    if (!recentBlockhash || !feePayer || instructions.length === 0) return void 0;
    if (known !== void 0 && known.json === void 0 && isUnchanged(known.inputs, recentBlockhash, feePayer, instructions)) {
      const { header: header3, accountKeys } = known.message;
      if (this.signatures.some(({ publicKey }) => accountKeys.findIndex((key2) => isSameKey(key2, publicKey)) >>> 0 >= header3.numRequiredSignatures)) return void 0;
      return messageFrom(known.message);
    }
    const accounts2 = /* @__PURE__ */ new Map();
    const programs = [];
    const used = [];
    for (const { programId, keys: keys2, data } of instructions) {
      if (programId === void 0 || !Array.isArray(keys2) || !(data instanceof Uint8Array)) return void 0;
      const list2 = [];
      for (const meta2 of keys2) {
        const { pubkey, isSigner, isWritable } = meta2;
        if (typeof isSigner !== "boolean" || typeof isWritable !== "boolean") return void 0;
        if (Object.getPrototypeOf(meta2) !== Object.prototype && !["pubkey", "isSigner", "isWritable"].every((name) => Object.hasOwn(meta2, name))) return void 0;
        const address3 = pubkey.toBase58();
        let account2 = accounts2.get(address3);
        if (account2 === void 0) accounts2.set(address3, account2 = { key: pubkey, address: address3, rank: rankOf(address3), isSigner, isWritable, index: -1 });
        else {
          account2.isWritable ||= isWritable;
          account2.isSigner ||= isSigner;
        }
        list2.push(account2);
      }
      const address2 = programId.toBase58();
      programs.push([address2, programId]);
      used.push({ address: address2, list: list2, data });
    }
    for (const [address2, key2] of programs) if (!accounts2.has(address2)) accounts2.set(address2, { key: key2, address: address2, rank: rankOf(address2), isSigner: false, isWritable: false, index: -1 });
    order ??= new Intl.Collator("en", { localeMatcher: "best fit", usage: "sort", sensitivity: "variant", ignorePunctuation: false, numeric: false, caseFirst: "lower" }).compare;
    const payerAddress = feePayer.toBase58();
    const payer = accounts2.get(payerAddress) ?? { key: feePayer, address: payerAddress, index: -1 };
    accounts2.delete(payerAddress);
    payer.isSigner = true;
    payer.isWritable = true;
    const sorted = [...accounts2.values()].sort((x, y) => {
      if (x.isSigner !== y.isSigner) return x.isSigner ? -1 : 1;
      if (x.isWritable !== y.isWritable) return x.isWritable ? -1 : 1;
      return x.rank - y.rank || order(x.address, y.address);
    });
    accounts2.set(payerAddress, payer);
    if (this.signatures.some(({ publicKey }) => !accounts2.get(publicKey.toBase58())?.isSigner)) return void 0;
    const { ordered, header: header2 } = arrange([payer, ...sorted]);
    const message2 = {
      header: header2,
      accountKeys: ordered.map(({ key: key2 }) => numberOf(key2)),
      recentBlockhash,
      instructions: used.map(({ address: address2, list: list2, data }) => ({
        programIdIndex: accounts2.get(address2).index,
        accounts: list2.map(({ index }) => index),
        data: (0, import_blood58.encode)(data)
      }))
    };
    compiled.set(this, { message: message2, json: void 0, inputs: inputsOf(recentBlockhash, feePayer, instructions) });
    return messageFrom(message2);
  }
  function keysIn(bytes, start) {
    const keys2 = [];
    for (let at = start; at < bytes.length; at += 32) keys2.push(keyFrom(bytes, at));
    return keys2;
  }
  function writeHeader(to, { numRequiredSignatures, numReadonlySignedAccounts, numReadonlyUnsignedAccounts }, keys2, recentBlockhash) {
    if (!Array.isArray(keys2)) to.failed = true;
    to.byte(numRequiredSignatures);
    to.byte(numReadonlySignedAccounts);
    to.byte(numReadonlyUnsignedAccounts);
    to.length(keys2.length);
    for (const key2 of keys2) to.key(key2);
    to.text(recentBlockhash);
  }
  function writeV0() {
    if (!Array.isArray(this.compiledInstructions) || !Array.isArray(this.addressTableLookups)) return void 0;
    const to = new Writer();
    to.byte(128);
    writeHeader(to, this.header, this.staticAccountKeys, this.recentBlockhash);
    to.length(this.compiledInstructions.length);
    for (const { programIdIndex, accountKeyIndexes, data } of this.compiledInstructions) {
      if (!(data instanceof Uint8Array)) return void 0;
      to.byte(programIdIndex);
      to.list(accountKeyIndexes);
      to.list(data);
    }
    to.length(this.addressTableLookups.length);
    for (const { accountKey, writableIndexes, readonlyIndexes } of this.addressTableLookups) {
      to.key(accountKey);
      to.list(writableIndexes);
      to.list(readonlyIndexes);
    }
    return to.failed ? void 0 : to.bytes.slice(0, to.at);
  }
  function writeLegacy() {
    if (!Array.isArray(this.instructions)) return void 0;
    const to = new Writer();
    writeHeader(to, this.header, this.accountKeys, this.recentBlockhash);
    to.length(this.instructions.length);
    for (const { programIdIndex, accounts: accounts2, data } of this.instructions) {
      to.byte(programIdIndex);
      to.list(accounts2);
      to.list((0, import_blood58.decode)(data));
    }
    if (to.failed) return void 0;
    const bytes = Buffer2.alloc(2048);
    bytes.set(to.bytes.subarray(0, to.at));
    return bytes.slice(0, to.at);
  }
  function writeVersioned() {
    const message2 = this.message.serialize();
    const count = this.signatures.length;
    if (count > 127 || this.signatures.includes(void 0) || this.signatures.some((signature) => !(signature instanceof Uint8Array) || signature.length !== 64)) return void 0;
    const bytes = new Uint8Array(1 + count * 64 + message2.length);
    if (bytes.length > 2048 || message2[0] === 129) return void 0;
    bytes[0] = count;
    this.signatures.forEach((signature, i) => bytes.set(signature, 1 + i * 64));
    bytes.set(message2, 1 + count * 64);
    return bytes;
  }
  function readHeader(from) {
    const header2 = { numRequiredSignatures: from.byte(), numReadonlySignedAccounts: from.byte(), numReadonlyUnsignedAccounts: from.byte() };
    const count = from.length();
    const keys2 = from.view(count * 32);
    const recentBlockhash = from.view(32);
    return from.failed ? void 0 : { header: header2, keys: keysIn(keys2, 0), recentBlockhash: (0, import_blood58.encode)(recentBlockhash) };
  }
  function readV0(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes[0] !== 128) return void 0;
    const from = new Reader(bytes);
    from.byte();
    const start = readHeader(from);
    if (start === void 0) return void 0;
    const compiledInstructions = [];
    for (let left = from.length(); left > 0 && !from.failed; left--) {
      compiledInstructions.push({ programIdIndex: from.byte(), accountKeyIndexes: from.list(), data: new Uint8Array(from.view(from.length())) });
    }
    const addressTableLookups = [];
    for (let left = from.length(); left > 0 && !from.failed; left--) {
      const key2 = from.view(32);
      if (from.failed) return void 0;
      addressTableLookups.push({ accountKey: keyFrom(key2, 0), writableIndexes: from.list(), readonlyIndexes: from.list() });
    }
    if (from.failed) return void 0;
    return new MessageV02({ header: start.header, staticAccountKeys: start.keys, recentBlockhash: start.recentBlockhash, compiledInstructions, addressTableLookups });
  }
  function readV1(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes[0] !== 129) return void 0;
    const from = new Reader(bytes);
    from.byte();
    const header2 = { numRequiredSignatures: from.byte(), numReadonlySignedAccounts: from.byte(), numReadonlyUnsignedAccounts: from.byte() };
    const settings = from.four();
    const recentBlockhash = from.view(32);
    const instructionCount = from.byte();
    const keys2 = from.view(from.byte() * 32);
    if (from.failed || settings > 31 || (settings & 3) === 1 || (settings & 3) === 2) return void 0;
    const transactionConfig = { computeUnitLimit: null, heapSize: null, loadedAccountsDataSizeLimit: null, priorityFee: null };
    if (settings & 3) transactionConfig.priorityFee = from.four() + from.four() * 2 ** 32;
    if (settings & 4) transactionConfig.computeUnitLimit = from.four();
    if (settings & 8) transactionConfig.loadedAccountsDataSizeLimit = from.four();
    if (settings & 16) transactionConfig.heapSize = from.four();
    const sizes = [];
    for (let left = instructionCount; left > 0 && !from.failed; left--) sizes.push([from.byte(), from.byte(), from.byte() + from.byte() * 256]);
    const compiledInstructions = sizes.map(([programIdIndex, accounts2, data]) => ({
      programIdIndex,
      accountKeyIndexes: Array.from(from.view(accounts2)),
      data: new Uint8Array(from.view(data))
    }));
    if (from.failed || from.at !== bytes.length || transactionConfig.priorityFee > Number.MAX_SAFE_INTEGER) return void 0;
    return new MessageV12({ header: header2, staticAccountKeys: keysIn(keys2, 0), recentBlockhash: (0, import_blood58.encode)(recentBlockhash), compiledInstructions, transactionConfig });
  }
  function readLegacy(source) {
    const bytes = Array.isArray(source) && source.every(isByte) ? Uint8Array.from(source) : source;
    if (!(bytes instanceof Uint8Array) || bytes[0] > 127) return void 0;
    const from = new Reader(bytes);
    const start = readHeader(from);
    if (start === void 0) return void 0;
    const instructions = [];
    for (let left = from.length(); left > 0 && !from.failed; left--) {
      instructions.push({ programIdIndex: from.byte(), accounts: from.list(), data: (0, import_blood58.encode)(from.view(from.length())) });
    }
    if (from.failed) return void 0;
    return new Message2({ header: start.header, recentBlockhash: start.recentBlockhash, accountKeys: start.keys, instructions });
  }
  function readSignatures(bytes) {
    const count = bytes instanceof Uint8Array ? bytes[0] : 128;
    if (!(count < 128) || bytes.length <= 1 + count * 64) return void 0;
    const signatures2 = Array.from({ length: count }, (_, i) => bytes.subarray(1 + i * 64, 65 + i * 64));
    return { signatures: signatures2, rest: bytes.subarray(1 + count * 64) };
  }
  function readVersioned(bytes) {
    const start = readSignatures(bytes);
    if (start === void 0) return void 0;
    return new VersionedTransaction2(VersionedMessage2.deserialize(start.rest), start.signatures.map((signature) => new Uint8Array(signature)));
  }
  function readTransaction(bytes) {
    const start = readSignatures(bytes);
    if (start === void 0) return void 0;
    const message2 = Message2.from(start.rest);
    const { accountKeys, header: header2 } = message2;
    const count = start.signatures.length;
    const has = (index) => index < accountKeys.length;
    if (count !== header2.numRequiredSignatures || count === 0 || !has(count - 1)) return void 0;
    if (new Set(accountKeys.map((key2) => key2.toBase58())).size !== accountKeys.length) return void 0;
    if (!message2.instructions.every(({ programIdIndex, accounts: accounts2 }) => has(programIdIndex) && accounts2.every(has))) return void 0;
    const transaction2 = new Transaction2();
    transaction2.recentBlockhash = message2.recentBlockhash;
    [transaction2.feePayer] = accountKeys;
    transaction2.signatures = start.signatures.map((signature, i) => ({
      signature: signature.every((byte) => byte === 0) ? null : Buffer2.from(signature),
      publicKey: accountKeys[i]
    }));
    transaction2.instructions = message2.instructions.map(({ programIdIndex, accounts: accounts2, data }) => new TransactionInstruction2({
      keys: accounts2.map((index) => ({ pubkey: accountKeys[index], isSigner: index < count, isWritable: message2.isAccountWritable(index) })),
      programId: accountKeys[programIdIndex],
      data: Buffer2.from((0, import_blood58.decode)(data))
    }));
    transaction2._message = message2;
    transaction2._json = transaction2.toJSON();
    compiled.set(transaction2, { message: message2, json: transaction2._json, signers: accountKeys.slice(0, count).map(noteOf), inputs: inputsOf(message2.recentBlockhash, accountKeys[0], transaction2.instructions) });
    return transaction2;
  }
  function readTable(data) {
    if (!(data instanceof Uint8Array) || data.length < 56 || data.length % 32 !== 24 || data[21] > 1) return void 0;
    const view = new DataView(data.buffer, data.byteOffset, data.length);
    if (!(data.buffer instanceof ArrayBuffer) || view.getUint32(0, true) !== 1) return void 0;
    return {
      deactivationSlot: view.getBigUint64(4, true),
      lastExtendedSlot: view.getUint32(12, true) + view.getUint32(16, true) * 2 ** 32,
      lastExtendedSlotStartIndex: data[20],
      authority: data[21] === 1 ? keyFrom(data, 22) : void 0,
      addresses: keysIn(data, 56)
    };
  }
  const key = (n) => new PublicKey2(Uint8Array.from({ length: 32 }, (_, i) => n * 167 + i * i * 31 + n * i * 13 + 7 & 255));
  const meta = (n, isSigner, isWritable) => ({ pubkey: key(n), isSigner, isWritable });
  const sample = () => {
    const instructions = [0, 1, 2].map((n) => new TransactionInstruction2({
      programId: key(40 + (n >> 1)),
      keys: Array.from({ length: 5 }, (_, i) => meta((n * 7 + i) % 12, [3, 4, 9, 10].includes((n * 7 + i) % 12), (i * 5 + n) % 3 === 0)),
      data: Buffer2.from(Array.from({ length: 5 + n * 20 }, (_, i) => i * 37 + n & 255))
    }));
    return { payerKey: key(30), recentBlockhash: key(31).toBase58(), instructions };
  };
  const tables = () => [1, 2].map((n) => ({ key: key(50 + n), state: { addresses: Array.from({ length: 12 }, (_, i) => key(i * 2 + n * 3)) } }));
  const legacy = () => {
    const { payerKey, recentBlockhash, instructions } = sample();
    const transaction2 = new Transaction2();
    transaction2.feePayer = payerKey;
    transaction2.recentBlockhash = recentBlockhash;
    transaction2.instructions = instructions;
    return transaction2;
  };
  const withSignatures = (message2, count) => {
    const bytes = new Uint8Array(1 + count * 64 + message2.length).fill(9, 65);
    bytes[0] = count;
    bytes.set(message2, 1 + count * 64);
    return bytes;
  };
  const v0 = () => compileV0({ ...sample(), addressLookupTableAccounts: tables() });
  const old = () => compileLegacy(sample());
  const v1 = () => {
    const keys2 = Array.from({ length: 5 }, (_, i) => [...key(i).toBytes()]);
    const instructions = [[4, [0, 1, 2], [7, 8]], [3, [], []], [4, [2, 3], Array(300).fill(5)]];
    return Uint8Array.from([
      129,
      2,
      1,
      1,
      31,
      0,
      0,
      0,
      ...key(31).toBytes(),
      instructions.length,
      keys2.length,
      ...keys2.flat(),
      1,
      2,
      3,
      4,
      5,
      6,
      0,
      0,
      1,
      0,
      0,
      128,
      9,
      8,
      7,
      0,
      0,
      0,
      4,
      0,
      ...instructions.flatMap(([program, accounts2, data]) => [program, accounts2.length, data.length & 255, data.length >> 8]),
      ...instructions.flatMap(([, accounts2, data]) => [...accounts2, ...data])
    ]);
  };
  return [
    [MessageV02, "compile", compileV0, () => [MessageV02, [{ ...sample(), addressLookupTableAccounts: tables() }]]],
    [MessageV02.prototype, "serialize", writeV0, () => [v0(), []]],
    [MessageV02, "deserialize", readV0, () => [MessageV02, [writeV0.call(v0())]]],
    [AddressLookupTableAccount2, "deserialize", readTable, () => [AddressLookupTableAccount2, [Uint8Array.from({ length: 56 + 96 }, (_, i) => [1, 0, 0, 0][i] ?? (i === 21 ? 1 : i * 29 + 5 & 255))]]],
    ...typeof MessageV12 === "function" ? [[MessageV12, "deserialize", readV1, () => [MessageV12, [v1()]]]] : [],
    [Message2, "compile", compileLegacy, () => [Message2, [sample()]]],
    [Message2.prototype, "serialize", writeLegacy, () => [old(), []]],
    [Message2, "from", readLegacy, () => [Message2, [writeLegacy.call(old())]]],
    [Transaction2.prototype, "compileMessage", compileTransaction, () => [legacy(), []]],
    [Transaction2, "from", readTransaction, () => [Transaction2, [withSignatures(writeLegacy.call(old()), 5)]]],
    [VersionedTransaction2.prototype, "serialize", writeVersioned, () => [new VersionedTransaction2(v0()), []]],
    [VersionedTransaction2, "deserialize", readVersioned, () => [VersionedTransaction2, [withSignatures(writeV0.call(v0()), 5)]]]
  ];
}

// js/replies.js
var import_blood582 = require("blood58");
var BAD = /* @__PURE__ */ Symbol("not a reply this file reads");
var LATER = /* @__PURE__ */ Symbol("an address, see `later`");
var text = (value) => typeof value === "string" ? value : BAD;
var isNumber = (value) => typeof value === "number" && value === value;
var number = (value) => isNumber(value) ? value : BAD;
var flag = (value) => typeof value === "boolean" ? value : BAD;
var present = (value) => value === void 0 ? BAD : value;
var isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var nullable = (check2) => (value) => value === null ? null : check2(value);
var optional = (check2) => (value) => value === void 0 ? void 0 : check2(value);
var oneOf = (...values) => (value) => values.includes(value) ? value : BAD;
var web;
var isFresh = false;
var fill = false;
var later = [];
var isAddress = (value) => typeof value === "string" && value.length > 31 && value.length < 45 && value.charCodeAt(value.length - 1) !== 10;
var address = (value) => isAddress(value) ? LATER : BAD;
var isBase64 = (value) => Array.isArray(value) && value.length === 2 && typeof value[0] === "string" && value[1] === "base64";
var base64 = (value) => isBase64(value) ? web.Buffer.from(value[0], "base64") : BAD;
var base58 = (value) => typeof value === "string" ? web.Buffer.from((0, import_blood582.decode)(value)) : BAD;
function isAccountList(entries, keys2) {
  if (!Array.isArray(entries)) return false;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (keys2 && !(isObject(entry) && isAddress(entry.pubkey))) return false;
    const info = keys2 ? entry.account : entry;
    if (info === null && !keys2) continue;
    if (!isObject(info)) return false;
    const { data, executable, lamports, owner, rentEpoch } = info;
    if (!isAddress(owner) || typeof executable !== "boolean" || !isNumber(lamports) || !isNumber(rentEpoch) || !isBase64(data)) return false;
  }
  return true;
}
var accounts = (keys2) => (entries) => {
  if (!isAccountList(entries, keys2)) return BAD;
  const { Buffer: Buffer2, keyFrom } = web;
  const owners = /* @__PURE__ */ new Map();
  let last;
  for (const entry of entries) {
    const owner = (keys2 ? entry.account : entry)?.owner;
    if (owner !== void 0 && owner !== last) owners.set(last = owner, 0);
  }
  const names = [...owners.keys()];
  const ownerBytes = (0, import_blood582.decodeMany)(names, 32);
  names.forEach((name, i) => owners.set(name, i * 32));
  const bytes = keys2 ? (0, import_blood582.decodeMany)(entries.map((entry) => entry.pubkey), 32) : void 0;
  const made = isFresh ? entries : entries.map((entry) => keys2 ? { ...entry, account: { ...entry.account } } : entry && { ...entry });
  for (let i = 0; i < made.length; i++) {
    const info = keys2 ? made[i].account : made[i];
    if (info === null) continue;
    info.data = Buffer2.from(info.data[0], "base64");
    info.owner = keyFrom(ownerBytes, owners.get(info.owner));
    if (keys2) made[i].pubkey = keyFrom(bytes, i * 32);
  }
  return made;
};
var accountList = accounts(true);
var infoList = accounts(false);
var list = (check2) => (value) => {
  if (!Array.isArray(value)) return BAD;
  let made = isFresh ? value : value.slice();
  for (let i = 0; i < value.length; i++) {
    const read = check2(value[i]);
    if (read === value[i]) continue;
    if (read === BAD) return BAD;
    if (made === value) made = value.slice();
    if (read === LATER) later.push(made, i);
    else made[i] = read;
  }
  return made;
};
var numbers = (value) => {
  if (!Array.isArray(value)) return BAD;
  for (let i = 0; i < value.length; i++) if (!isNumber(value[i])) return BAD;
  return isFresh ? value : value.slice();
};
var table = (check2) => (value) => {
  if (!isObject(value) || Object.hasOwn(value, "__proto__")) return BAD;
  const made = isFresh ? value : { ...value };
  for (const name of Object.keys(made)) {
    const read = check2(made[name]);
    if (read === BAD) return BAD;
    if (read !== made[name]) made[name] = read;
  }
  return made;
};
var shape = (fields) => {
  const names = Object.keys(fields);
  const checks = Object.values(fields);
  return (value) => {
    if (!isObject(value)) return BAD;
    let made = isFresh ? value : { ...value };
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      const field = made[name];
      const read = checks[i](field);
      if (read === field && !(fill && read === void 0)) continue;
      if (read === BAD) return BAD;
      if (made === value) made = { ...value };
      if (read === LATER) later.push(made, name);
      else made[name] = read;
    }
    return made;
  };
};
var problem = nullable((value) => isObject(value) ? { ...value } : text(value));
var withContext = (value) => shape({ context: shape({ slot: number }), value });
var accountWith = (data) => shape({ executable: flag, owner: address, lamports: number, data, rentEpoch: number });
var account = accountWith(base64);
var parsedData = shape({ program: text, parsed: present, space: number });
var parsedOnly = accountWith(parsedData);
var parsedData64 = shape({ executable: flag, owner: address, lamports: number, data: base64, rentEpoch: number });
var parsedAccount = (value) => Array.isArray(value?.data) ? parsedData64(value) : parsedOnly(value);
var keyed = (check2) => list(shape({ pubkey: address, account: check2 }));
var signatures = list(shape({ signature: text, slot: number, err: problem, memo: nullable(text), blockTime: optional(nullable(number)) }));
var lookups = list(shape({ accountKey: address, writableIndexes: numbers, readonlyIndexes: numbers }));
var header = shape({ numRequiredSignatures: number, numReadonlySignedAccounts: number, numReadonlyUnsignedAccounts: number });
var compiled2 = (data) => list(shape({ accounts: numbers, data, programIdIndex: number }));
var message = (data, more) => shape({
  accountKeys: list(address),
  header,
  instructions: compiled2(data),
  recentBlockhash: text,
  addressTableLookups: optional(lookups),
  ...more
});
var transaction = (data, more) => shape({ signatures: list(text), message: message(data, more) });
var annotated = list(shape({ pubkey: address, signer: flag, writable: flag, source: optional(oneOf("transaction", "lookupTable")) }));
var rawInstruction = shape({ accounts: list(address), data: text, programId: address });
var parsedInstruction = shape({ parsed: present, program: text, programId: address });
var eitherInstruction = (value) => isObject(value) && "accounts" in value !== "parsed" in value ? ("accounts" in value ? rawInstruction : parsedInstruction)(value) : BAD;
var accountsTransaction = shape({ accountKeys: annotated, signatures: list(text) });
function metaChecks(late) {
  const balances = optional(nullable(list(shape({
    accountIndex: number,
    mint: text,
    owner: optional(text),
    ...late && { programId: optional(text) },
    uiTokenAmount: shape({ amount: text, uiAmount: nullable(number), decimals: number, uiAmountString: optional(text) })
  }))));
  const metaWith = (instructions) => nullable(shape({
    err: problem,
    fee: number,
    innerInstructions: optional(nullable(list(shape({ index: number, instructions })))),
    preBalances: numbers,
    postBalances: numbers,
    logMessages: optional(nullable(list(text))),
    preTokenBalances: balances,
    postTokenBalances: balances,
    loadedAddresses: optional(shape({ writable: list(address), readonly: list(address) })),
    computeUnitsConsumed: optional(number),
    ...late && { costUnits: optional(number) }
  }));
  return { meta: metaWith(compiled2(text)), parsedMeta: metaWith(list(eitherInstruction)) };
}
var voteAccounts = list(shape({
  votePubkey: text,
  nodePubkey: text,
  activatedStake: number,
  epochVoteAccount: flag,
  epochCredits: list((value) => value?.length === 3 ? numbers(value) : BAD),
  commission: number,
  lastVote: number,
  rootSlot: nullable(number)
}));
var status = shape({ slot: number, confirmations: nullable(number), err: problem, confirmationStatus: optional(oneOf("processed", "confirmed", "finalized")) });
var contact = shape({ pubkey: text, gossip: nullable(text), tpu: nullable(text), rpc: nullable(text), version: nullable(text) });
var simulationWith = (more) => withContext(shape({
  err: problem,
  logs: nullable(list(text)),
  accounts: optional(nullable(list(nullable(shape({ executable: flag, owner: text, lamports: number, data: list(text), rentEpoch: optional(number) }))))),
  unitsConsumed: optional(number),
  returnData: optional(nullable(shape({ programId: text, data: (value) => isBase64(value) ? value.slice() : BAD }))),
  ...more
}));
var simulations = [simulationWith({ innerInstructions: optional(nullable(list(shape({ index: number, instructions: list(eitherInstruction) })))) }), simulationWith()];
var config = shape({ computeUnitLimit: nullable(number), heapSize: nullable(number), loadedAccountsDataSizeLimit: nullable(number), priorityFee: nullable(number) });
function transactionChecks(hasV1, late, commission) {
  const { meta, parsedMeta } = metaChecks(late);
  const rewards = optional(list(shape({
    pubkey: text,
    lamports: number,
    postBalance: nullable(number),
    rewardType: nullable(text),
    ...commission && { commission: optional(nullable(number)) }
  })));
  const blockOf = (entry) => nullable(shape({
    blockhash: text,
    previousBlockhash: text,
    parentSlot: number,
    transactions: list(entry),
    rewards,
    blockTime: nullable(number),
    blockHeight: nullable(number)
  }));
  const complete = (check2) => late ? check2 : (value) => value?.meta === null ? BAD : check2(value);
  const version = optional(hasV1 ? oneOf(0, 1, "legacy") : oneOf(0, "legacy"));
  const configField = hasV1 ? { transactionConfig: optional(nullable(config)) } : null;
  const parsedTransaction = shape({
    signatures: list(text),
    message: shape({ accountKeys: annotated, instructions: list(eitherInstruction), recentBlockhash: text, addressTableLookups: optional(nullable(lookups)), ...configField })
  });
  const plainEntry = { meta, version };
  const entryLegacy = { ...plainEntry, transaction: transaction(text, configField) };
  const entryV0 = { ...plainEntry, transaction: transaction(base58, configField) };
  const entryV1 = { ...plainEntry, transaction: transaction(base58, { transactionConfig: config }) };
  const parsedEntry = { transaction: parsedTransaction, meta: parsedMeta, version };
  const single = { slot: number, blockTime: optional(nullable(number)) };
  const byVersion = (more) => {
    const [v0, v1, legacy] = [entryV0, entryV1, entryLegacy].map((entry) => shape({ ...more, ...entry }));
    return (value) => (value?.version === 0 ? v0 : value?.version === 1 ? v1 : legacy)(value);
  };
  const compiledEntry = byVersion();
  const compiledSingle = nullable(complete(byVersion(single)));
  const parsedSingle = nullable(complete(shape({ ...single, ...parsedEntry })));
  const block = blockOf(compiledEntry);
  const parsedBlock = blockOf(shape(parsedEntry));
  const accountsBlock = blockOf(shape({ transaction: accountsTransaction, meta, version }));
  return { compiledSingle, parsedSingle, block, parsedBlock, accountsBlock };
}
var KEY = "Vote111111111111111111111111111111111111111";
var HASH = "4vJ9JU1bJJE96FWSJKvHsmmFADCg4gpZQff4P3bkLKi";
var sampleAccount = (data) => ({ executable: false, owner: KEY, lamports: 5, data, rentEpoch: 1, space: 3 });
var samples = {
  accounts: () => [{ pubkey: HASH, account: sampleAccount(["AQID", "base64"]) }],
  parsedAccounts: () => [{ pubkey: HASH, account: sampleAccount({ program: "a", parsed: { b: 1 }, space: 2 }) }, { pubkey: KEY, account: sampleAccount(["AQID", "base64"]) }],
  meta: (instructions) => ({
    err: { a: 1 },
    fee: 1,
    innerInstructions: [{ index: 0, instructions }],
    preBalances: [1],
    postBalances: [2],
    logMessages: ["a"],
    loadedAddresses: { writable: [KEY], readonly: [HASH] },
    preTokenBalances: [{ accountIndex: 0, mint: KEY, uiTokenAmount: { amount: "1", uiAmount: null, decimals: 0 } }],
    status: { Ok: null }
  }),
  compiled: () => [{ accounts: [0], data: "2Uw1", programIdIndex: 1, stackHeight: null }],
  lookups: () => [{ accountKey: KEY, writableIndexes: [1], readonlyIndexes: [2] }],
  entries: (hasV1) => [0, "legacy", ...hasV1 ? [1] : []].map((kind) => ({
    version: kind,
    meta: samples.meta(samples.compiled()),
    transaction: {
      signatures: ["a"],
      message: {
        accountKeys: [HASH, KEY],
        header: { numRequiredSignatures: 1, numReadonlySignedAccounts: 0, numReadonlyUnsignedAccounts: 1 },
        instructions: samples.compiled(),
        recentBlockhash: HASH,
        ...kind === 0 ? { addressTableLookups: samples.lookups() } : null,
        ...kind === 1 ? { transactionConfig: { computeUnitLimit: 1, heapSize: null, loadedAccountsDataSizeLimit: null, priorityFee: 2 } } : null
      }
    }
  })),
  annotated: () => [{ pubkey: KEY, signer: true, writable: false, source: "transaction" }, { pubkey: HASH, signer: false, writable: false }],
  parsedEntries: () => {
    const instructions = () => [{ parsed: { a: 1 }, program: "a", programId: KEY }, { accounts: [HASH], data: "2Uw1", programId: KEY, stackHeight: 1 }];
    return [{
      version: 0,
      meta: samples.meta(instructions()),
      transaction: { signatures: ["a"], message: { accountKeys: samples.annotated(), instructions: instructions(), recentBlockhash: HASH, addressTableLookups: samples.lookups() } }
    }, { meta: null, transaction: { signatures: [], message: { accountKeys: [], instructions: [], recentBlockhash: HASH } } }];
  },
  block: (transactions) => ({
    blockhash: HASH,
    previousBlockhash: KEY,
    parentSlot: 1,
    transactions,
    rewards: [{ pubkey: KEY, lamports: 1, postBalance: 2, rewardType: "fee" }],
    blockTime: null,
    blockHeight: 3
  })
};
var sampleVotes = () => [{ votePubkey: KEY, nodePubkey: HASH, activatedStake: 1, epochVoteAccount: true, epochCredits: [[1, 2, 3]], commission: 4, lastVote: 5, rootSlot: null, extra: 6 }];
var inContext = (value) => ({ context: { slot: 1, apiVersion: "a" }, value });
var amount = shape({ amount: text, uiAmount: nullable(number), decimals: number, uiAmountString: optional(text) });
var sampleAmount = () => ({ amount: "1", uiAmount: null, decimals: 0 });
var one = (check2, sample) => () => ["plain", check2, () => JSON.parse(JSON.stringify(sample))];
var oneInContext = (check2, sample) => one(withContext(check2), { context: { slot: 1, apiVersion: "a" }, value: sample });
var smallKinds = {
  getBalanceAndContext: oneInContext(number, 5),
  getLatestBlockhashAndContext: oneInContext(shape({ blockhash: text, lastValidBlockHeight: number }), { blockhash: "a", lastValidBlockHeight: 1 }),
  isBlockhashValid: oneInContext(flag, true),
  getFeeForMessage: oneInContext(nullable(number), 5),
  sendEncodedTransaction: one(text, "a"),
  getTokenAccountBalance: oneInContext(amount, sampleAmount()),
  getTokenSupply: oneInContext(amount, sampleAmount()),
  getParsedAccountInfo: () => ["plain", withContext(nullable(parsedAccount)), () => inContext(samples.parsedAccounts()[0].account)],
  getMinimumBalanceForRentExemption: one(number, 5),
  getEpochInfo: one(shape({ epoch: number, slotIndex: number, slotsInEpoch: number, absoluteSlot: number, blockHeight: optional(number), transactionCount: optional(number) }), { epoch: 1, slotIndex: 2, slotsInEpoch: 3, absoluteSlot: 4 }),
  getInflationRate: one(shape({ total: number, validator: number, foundation: number, epoch: number }), { total: 1, validator: 2, foundation: 3, epoch: 4 }),
  getSlot: one(number, 5),
  getSlotLeader: one(text, "a"),
  getSlotLeaders: () => ["plain", list(address), () => [KEY, HASH]],
  getBlockTime: one(nullable(number), 5),
  getTransactionCount: one(number, 5),
  getFirstAvailableBlock: one(number, 5),
  getMinimumLedgerSlot: one(number, 5),
  getGenesisHash: one(text, "a"),
  requestAirdrop: one(text, "a")
};
var blockSignatures = shape({ blockhash: text, previousBlockhash: text, parentSlot: number, signatures: list(text), blockTime: nullable(number) });
var sampleBlockSignatures = () => ({ blockhash: HASH, previousBlockhash: KEY, parentSlot: 1, signatures: ["a"], blockTime: null });
var kindsFor = (hasV1, { compiledSingle, parsedSingle, block, parsedBlock, accountsBlock }) => ({
  ...smallKinds,
  getProgramAccounts: (_, options) => {
    if (options?.encoding !== void 0 && options.encoding !== "base64") return void 0;
    return options?.withContext === true ? ["context", withContext(accountList), () => inContext(samples.accounts())] : ["plain", accountList, samples.accounts];
  },
  getParsedProgramAccounts: () => ["plain", keyed(parsedAccount), samples.parsedAccounts],
  getAccountInfoAndContext: () => ["plain", withContext(nullable(account)), () => inContext(samples.accounts()[0].account)],
  getMultipleAccountsInfoAndContext: () => ["plain", withContext(infoList), () => inContext([null, samples.accounts()[0].account])],
  getMultipleParsedAccounts: () => ["plain", withContext(list(nullable(parsedAccount))), () => inContext([null, ...samples.parsedAccounts().map((entry) => entry.account)])],
  getTokenAccountsByOwner: () => ["plain", withContext(accountList), () => inContext(samples.accounts())],
  getParsedTokenAccountsByOwner: () => ["plain", withContext(keyed(parsedOnly)), () => inContext(samples.parsedAccounts().slice(0, 1))],
  getSignaturesForAddress: () => ["plain", signatures, () => [{ signature: "a", slot: 1, err: null, memo: null }, { signature: "b", slot: 2, err: { a: 1 }, memo: "c", blockTime: 3, confirmationStatus: "finalized" }]],
  getTransaction: () => ["plain", compiledSingle, () => ({ slot: 1, ...samples.entries()[0] }), build],
  getTransactions: () => ["plain", compiledSingle, () => ({ slot: 1, blockTime: 2, ...samples.entries()[1] }), build],
  getParsedTransaction: () => ["plain", parsedSingle, () => ({ slot: 1, ...samples.parsedEntries()[0] })],
  getParsedTransactions: () => ["plain", parsedSingle, () => ({ slot: 1, blockTime: 2, ...samples.parsedEntries()[0] })],
  getBlock: (_, options) => {
    if (options?.transactionDetails === "accounts") return ["accounts", accountsBlock, () => samples.block([{ version: 0, transaction: { accountKeys: samples.annotated(), signatures: ["a"] }, meta: samples.meta(samples.compiled()) }])];
    return options?.transactionDetails === void 0 || options.transactionDetails === "full" ? ["full", block, () => samples.block(samples.entries(hasV1)), buildAll] : void 0;
  },
  getBlockSignatures: () => ["plain", blockSignatures, sampleBlockSignatures],
  getConfirmedBlockSignatures: () => ["plain", blockSignatures, sampleBlockSignatures],
  getBlocks: () => ["plain", numbers, () => [1, 2]],
  getSignatureStatuses: () => ["plain", withContext(list(nullable(status))), () => inContext([null, { slot: 1, confirmations: null, err: { a: 1 }, status: 2 }, { slot: 1, confirmations: 2, err: null, confirmationStatus: "confirmed" }])],
  getLeaderSchedule: () => ["plain", table(numbers), () => ({ [KEY]: [1, 2], [HASH]: [] })],
  getBlockProduction: () => ["plain", withContext(shape({ byIdentity: table(numbers), range: shape({ firstSlot: number, lastSlot: number }) })), () => inContext({ byIdentity: { [KEY]: [1, 2] }, range: { firstSlot: 1, lastSlot: 2 } })],
  getVoteAccounts: () => ["plain", shape({ current: voteAccounts, delinquent: voteAccounts }), () => ({ current: sampleVotes(), delinquent: [] })],
  getClusterNodes: () => ["plain", list(contact), () => [{ pubkey: KEY, gossip: "a", tpu: null, rpc: null, version: "1", extra: 2 }]],
  getRecentPrioritizationFees: () => ["plain", list(shape({ slot: number, prioritizationFee: number })), () => [{ slot: 1, prioritizationFee: 2 }]],
  getRecentPerformanceSamples: () => ["plain", list(shape({ slot: number, numTransactions: number, numSlots: number, samplePeriodSecs: number })), () => [{ slot: 1, numTransactions: 2, numSlots: 3, samplePeriodSecs: 4, numNonVoteTransactions: 5 }]],
  getInflationReward: () => ["plain", list(nullable(shape({ epoch: number, effectiveSlot: number, amount: number, postBalance: number, commission: optional(nullable(number)) }))), () => [null, { epoch: 1, effectiveSlot: 2, amount: 3, postBalance: 4 }]],
  getSupply: () => ["plain", withContext(shape({ total: number, circulating: number, nonCirculating: number, nonCirculatingAccounts: list(address) })), () => inContext({ total: 1, circulating: 2, nonCirculating: 3, nonCirculatingAccounts: [KEY] })],
  getLargestAccounts: () => ["plain", withContext(list(shape({ lamports: number, address }))), () => inContext([{ lamports: 1, address: KEY }])],
  getTokenLargestAccounts: () => ["plain", withContext(list(shape({ address, amount: text, uiAmount: nullable(number), decimals: number, uiAmountString: optional(text) }))), () => inContext([{ address: KEY, amount: "1", uiAmount: null, decimals: 0 }])],
  /** Only for version 0 transactions: the older kind signs and asks for a blockhash on the way. */
  simulateTransaction: (transaction2) => isObject(transaction2) && "message" in transaction2 ? ["plain", simulations, () => inContext({
    err: { a: 1 },
    logs: ["a"],
    accounts: [null, { executable: false, owner: KEY, lamports: 1, data: ["AQID", "base64"] }],
    returnData: { programId: KEY, data: ["AQID", "base64"] },
    innerInstructions: [{ index: 0, instructions: [{ parsed: { a: 1 }, program: "a", programId: KEY }, { accounts: [HASH], data: "2Uw1", programId: KEY, stackHeight: 1 }] }]
  })] : void 0,
  getParsedBlock: (_, options) => options?.transactionDetails === void 0 || options.transactionDetails === "full" ? ["full", parsedBlock, () => samples.block(samples.parsedEntries())] : void 0
});
var updates = {
  _wsOnAccountNotification: [account, (value) => value, () => samples.accounts()[0].account],
  _wsOnProgramAccountNotification: [shape({ pubkey: address, account }), ({ pubkey, account: info }) => ({ accountId: pubkey, accountInfo: info }), () => samples.accounts()[0]],
  _wsOnLogsNotification: [shape({ err: problem, logs: list(text), signature: text }), (value) => value, () => ({ err: null, logs: ["a"], signature: "b" })]
};
for (const update2 of Object.values(updates)) update2[0] = shape({ subscription: number, result: withContext(update2[0]) });
function build(result, { Message: Message2, MessageV0: MessageV02, MessageV1: MessageV12 }) {
  if (result === null) return null;
  const { transaction: made, version: kind } = result;
  const { message: reply } = made;
  if (kind !== 0 && kind !== 1) made.message = new Message2(reply);
  else {
    const parts = {
      header: reply.header,
      staticAccountKeys: reply.accountKeys,
      recentBlockhash: reply.recentBlockhash,
      compiledInstructions: reply.instructions.map(({ programIdIndex, accounts: accountKeyIndexes, data }) => ({ programIdIndex, accountKeyIndexes, data }))
    };
    made.message = kind === 0 ? new MessageV02({ ...parts, addressTableLookups: reply.addressTableLookups }) : new MessageV12({ ...parts, transactionConfig: reply.transactionConfig });
  }
  return result;
}
function buildAll(result, web3) {
  if (result === null) return null;
  const { transactions } = result;
  for (let i = 0; i < transactions.length; i++) {
    const { meta: info, transaction: made, version: kind } = build(transactions[i], web3);
    transactions[i] = { meta: info, transaction: made, version: kind };
  }
  return result;
}
function through(connection, channel, answer, own, args) {
  const { value: before } = Object.getOwnPropertyDescriptor(connection, channel);
  const instead = (...request) => {
    connection[channel] = before;
    return answer(request);
  };
  connection[channel] = instead;
  try {
    return own.apply(connection, args);
  } finally {
    if (connection[channel] === instead) connection[channel] = before;
  }
}
function isOpen(connection, channel) {
  const slot = Object.getOwnPropertyDescriptor(connection, channel);
  return slot !== void 0 && slot.writable === true && connection[channel] === slot.value && typeof slot.value === "function";
}
function replies(web3, isSame2) {
  const { PublicKey: PublicKey2, Connection: Connection2 } = web3;
  const { constructor: Buffer2 } = new PublicKey2(new Uint8Array(32)).toBuffer();
  const mine = { Buffer: Buffer2, keyFrom: keyMaker(PublicKey2) };
  function accept(check2, value, fills, finish2, fresh2 = false) {
    web = mine;
    isFresh = fresh2;
    fill = fills;
    later = [];
    try {
      const made = check2(value);
      if (made === BAD || made === LATER) return BAD;
      if (later.length > 0) {
        const places = /* @__PURE__ */ new Map();
        for (let i = 0; i < later.length; i += 2) places.set(later[i][later[i + 1]], 0);
        const texts = [...places.keys()];
        const bytes = (0, import_blood582.decodeMany)(texts, 32);
        texts.forEach((name, i) => places.set(name, i * 32));
        for (let i = 0; i < later.length; i += 2) {
          const holder = later[i];
          const field = later[i + 1];
          holder[field] = mine.keyFrom(bytes, places.get(holder[field]));
        }
      }
      return finish2 ? finish2(made, web3) : made;
    } catch {
      return BAD;
    } finally {
      later = [];
    }
  }
  function read(reply, check2, finish2, fills, fresh2) {
    if (!isObject(reply) || reply.jsonrpc !== "2.0" || typeof reply.id !== "string" || reply.result === void 0 || "error" in reply) return BAD;
    return accept(check2, reply.result, fills, finish2, fresh2);
  }
  const replyOf = (result) => ({ jsonrpc: "2.0", id: "a", result });
  const known = /* @__PURE__ */ new WeakMap();
  let usual;
  function isOwn(connection, channel, send) {
    if (Object.hasOwn(connection._rpcClient ?? {}, "request")) return false;
    if (!known.has(send)) {
      try {
        usual ??= new Connection2("http://127.0.0.1");
        known.set(send, String(send) === String(usual[channel]));
      } catch {
        known.set(send, false);
      }
    }
    return known.get(send);
  }
  const hasV1 = typeof web3.MessageV1 === "function";
  const versions = [transactionChecks(hasV1, true, true), transactionChecks(hasV1, false, true), transactionChecks(hasV1, false, false)];
  const kinds = kindsFor(hasV1, Object.fromEntries(Object.keys(versions[0]).map((name) => [name, versions.map((checks) => checks[name])])));
  const methods = Object.entries(kinds).map(([name, kindOf]) => [Connection2.prototype, name, (own, entry) => {
    const modes = /* @__PURE__ */ new Map();
    const isBatch = name.endsWith("Transactions");
    const channel = isBatch ? "_rpcBatchRequest" : "_rpcRequest";
    const readAll = (reply, { check: check2, fills }, finish2, fresh2) => {
      if (!isBatch) return read(reply, check2, finish2, fills, fresh2);
      const made = Array.isArray(reply) ? reply.map((one2) => read(one2, check2, finish2, fills, fresh2)) : [BAD];
      return made.includes(BAD) ? BAD : made;
    };
    const wrap2 = (result) => isBatch ? [replyOf(result)] : replyOf(result);
    async function learn(connection, args, [id, checks, sample, finish2]) {
      let expected;
      try {
        expected = await through(connection, channel, async () => wrap2(sample()), own, args);
      } catch {
        return void 0;
      }
      const options = [checks].flat().flatMap((check2) => [{ check: check2, fills: false }, { check: check2, fills: true }]);
      modes.set(id, options.find((mode) => [true, false].every((fresh2) => isSame2(expected, readAll(wrap2(sample()), mode, finish2, fresh2)))) ?? null);
      return modes.get(id);
    }
    return async function(...args) {
      const kind = kindOf(...args);
      if (kind === void 0 || entry?.isOff || modes.get(kind[0]) === null || this._buildArgs !== Connection2.prototype._buildArgs || !isOpen(this, channel)) return own.apply(this, args);
      const [id, , , finish2] = kind;
      const learned = modes.get(id) ?? learn(this, args, kind);
      const send = this[channel];
      const done = {};
      try {
        const value = await through(this, channel, async (request) => {
          const reply = await send.apply(this, request);
          const mode = learned instanceof Promise ? await learned : learned;
          const compared2 = wanted();
          const result = mode ? readAll(reply, mode, finish2, !compared2 && isOwn(this, channel, send)) : BAD;
          if (result === BAD) return reply;
          done.result = result;
          done.compared = compared2;
          if (compared2) return reply;
          throw done;
        }, own, args);
        if (done.compared) entry.compare({ value: done.result }, { value });
        return value;
      } catch (error) {
        if (error === done) return done.result;
        if (done.compared) entry.compare({ value: done.result }, { error });
        throw error;
      }
    };
  }]);
  const live = Object.entries(updates).map(([name, [check2, passOn, sample]]) => [Connection2.prototype, name, (own, entry) => {
    let mode;
    const readUpdate = (update2, fills) => {
      const made = accept(check2, update2, fills);
      return made === BAD ? void 0 : [made.subscription, [passOn(made.result.value), made.result.context]];
    };
    return function(update2) {
      if (mode === void 0) {
        const reply = () => ({ subscription: 1, result: inContext(sample()) });
        let expected;
        own.call({ _handleServerNotification: (...args) => {
          expected = args;
        } }, reply());
        mode = [false, true].find((fills) => isSame2(expected, readUpdate(reply(), fills))) ?? null;
      }
      const made = mode === null || entry.isOff ? void 0 : readUpdate(update2, mode);
      if (made === void 0) own.call(this, update2);
      else if (!wanted()) this._handleServerNotification(...made);
      else {
        let theirs;
        own.call({ _handleServerNotification: (...args) => {
          theirs = args;
        } }, update2);
        entry.compare({ value: made }, { value: theirs });
        this._handleServerNotification(...theirs);
      }
    };
  }]);
  return [...methods, ...live];
}

// js/index.js
var WEB3 = {
  // MessageV1 is missing in older versions
  AddressLookupTableAccount: web3js.AddressLookupTableAccount,
  Connection: web3js.Connection,
  Keypair: web3js.Keypair,
  Message: web3js.Message,
  MessageV0: web3js.MessageV0,
  MessageV1: web3js.MessageV1,
  PublicKey: web3js.PublicKey,
  Transaction: web3js.Transaction,
  TransactionInstruction: web3js.TransactionInstruction,
  VersionedMessage: web3js.VersionedMessage,
  VersionedTransaction: web3js.VersionedTransaction
};
function checked(own, fast, sample) {
  let trusted;
  const attempt = (target, args) => {
    try {
      return fast.apply(target, args);
    } catch {
      return void 0;
    }
  };
  return function(...args) {
    if (trusted === void 0) {
      trusted = false;
      try {
        const [target, input] = sample();
        const [other, again] = sample();
        const result = as("fast", () => attempt(target, input)).value;
        const expected = as("own", () => own.apply(other, again));
        trusted = result !== void 0 && "value" in expected && isSame(result, expected.value);
      } catch {
      }
    }
    return (trusted ? attempt(this, args) : void 0) ?? own.apply(this, args);
  };
}
function textOf(own) {
  const scratch = new Uint8Array(32);
  const notes = new Array(1024).fill(void 0);
  const texts = new Array(1024).fill("");
  return function toBase58() {
    const slot = this._bn?.words?.[0] & 1023;
    if (notes[slot] !== void 0 && isNoted(notes[slot], this)) return texts[slot];
    if (!this._bn || !writeKey(this, scratch, 0)) return own.call(this);
    const text2 = (0, import_blood583.encode)(scratch);
    notes[slot] = noteOf(this);
    texts[slot] = text2;
    return text2;
  };
}
function bytesOf(PublicKey2) {
  const { constructor: Buffer2 } = new PublicKey2(new Uint8Array(32)).toBuffer();
  return (own) => function toBuffer() {
    const bytes = Buffer2.allocUnsafe(32);
    return this._bn && writeKey(this, bytes, 0) ? bytes : own.call(this);
  };
}
function sharedBase58(web3Key) {
  const reaches = (copy) => {
    let seen = false;
    const own = copy?.decode;
    if (typeof own !== "function") return false;
    try {
      copy.decode = (value) => {
        seen = true;
        return own(value);
      };
      new web3Key("11111111111111111111111111111111");
    } catch {
    }
    try {
      copy.decode = own;
    } catch {
    }
    return seen;
  };
  if (reaches(import_bs58.default)) return import_bs58.default;
  try {
    const { createRequire } = globalThis.process.getBuiltinModule("module");
    const from = createRequire(`${globalThis.process.cwd()}/x.js`);
    const copy = createRequire(from.resolve("@solana/web3.js"))("bs58");
    return reaches(copy) ? copy : void 0;
  } catch {
    return void 0;
  }
}
function base582(copy) {
  const { constructor: Buffer2 } = copy.decode("11");
  return [
    [copy, "encode", (own) => (source) => source instanceof Uint8Array && source.length === 32 ? (0, import_blood583.encode)(source) : own(source)],
    [copy, "decode", (own) => (text2) => {
      if (typeof text2 === "string" && text2.length > 31 && text2.length < 45) {
        try {
          const bytes = (0, import_blood583.decode)(text2);
          if (bytes.length === 32) return Buffer2.from(bytes.buffer, bytes.byteOffset, 32);
        } catch {
        }
      }
      return own(text2);
    }]
  ];
}
function isVersion1(web3) {
  const { PublicKey: Key } = web3;
  try {
    return Object.keys(WEB3).every((name) => name === "MessageV1" || Boolean(web3[name])) && Array.isArray(new Key(new Uint8Array(32).fill(5))._bn.words);
  } catch {
    return false;
  }
}
function withoutPda(key, addresses) {
  const before = [...addresses.keys()].map((name) => key[name]);
  (0, import_blood_pda.unpatch)(key);
  [...addresses].forEach(([name, value], i) => {
    if (key[name] !== before[i] && key[name] !== value) Object.defineProperty(key, name, { value });
  });
}
function patch(web3 = WEB3) {
  if (!isVersion1(web3)) throw new TypeError("Expected @solana/web3.js 1.x");
  const { PublicKey: key } = web3;
  const known = shared.web3.get(key);
  if (known) {
    withoutPda(key, known.addresses);
    return active(web3);
  }
  const undo = [];
  const putAll = (list2, options) => {
    for (const [target, name, make, more] of list2) {
      if (typeof target?.[name] !== "function" || !Object.hasOwn(target, name)) continue;
      const owner = Object.keys(web3).find((one2) => web3[one2] === target || web3[one2]?.prototype === target);
      undo.push(install(target, name, make, { label: `${owner ?? "bs58"}.${name}`, ...options, ...more }));
    }
  };
  let copy;
  let addresses;
  try {
    copy = sharedBase58(key);
    if (copy) {
      const state = shared.bs58.get(copy) ?? { users: 0, undo: [] };
      shared.bs58.set(copy, state);
      if (state.users++ === 0) state.undo = base582(copy).map(([target, name, make]) => install(target, name, make, { label: `bs58.${name}` }));
      undo.push(() => {
        if (--state.users > 0) return;
        state.undo.forEach((back) => back());
        shared.bs58.delete(copy);
      });
    }
    putAll([[key.prototype, "toBase58", textOf], [key.prototype, "toBuffer", bytesOf(key)]]);
    putAll(messages(web3).map(([target, name, fast, sample]) => [target, name, (own) => checked(own, fast, sample)]));
    putAll(keys(web3));
    putAll(replies(web3, isSame), { isReply: true });
    (0, import_blood_pda.unpatch)(key);
    const before = Object.getOwnPropertyDescriptors(key);
    (0, import_blood_pda.patch)(key);
    const found = Object.keys(before).filter((name) => typeof before[name].value === "function" && key[name] !== before[name].value).map((name) => [name, key[name]]);
    (0, import_blood_pda.unpatch)(key);
    putAll(found.map(([name, fast]) => [key, name, () => fast]));
    addresses = new Map(found.map(([name]) => [name, key[name]]));
  } catch (error) {
    undo.reverse().forEach((back) => back());
    throw error;
  }
  shared.web3.set(key, { undo, base58: copy !== void 0, addresses });
  return active(web3);
}
function unpatch(web3 = WEB3) {
  const state = shared.web3.get(web3.PublicKey);
  if (!state) return;
  state.undo.reverse().forEach((back) => back());
  shared.web3.delete(web3.PublicKey);
  forget();
}
function active(web3 = WEB3) {
  const state = shared.web3.get(web3.PublicKey);
  return {
    replies: state !== void 0,
    // big server replies
    transactions: state !== void 0,
    // building, writing and reading them
    signing: state !== void 0 && available,
    // keys, signing and signature checks: Node, Bun and Deno
    addresses: state !== void 0 && state.addresses.size > 0,
    // program and token addresses
    base58: state !== void 0 && state.base58 && (0, import_blood583.engine)() === "wasm"
    // new PublicKey(text)
  };
}
checkFromEnvironment();
patch();
