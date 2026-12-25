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

// js/nacl.js
var nacl_exports = {};
__export(nacl_exports, {
  active: () => active,
  forget: () => forget,
  patch: () => patch,
  unpatch: () => unpatch
});
module.exports = __toCommonJS(nacl_exports);
var import_tweetnacl = __toESM(require("tweetnacl"), 1);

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
var signWith = ({ key }, message) => new Uint8Array(crypto.sign(null, message, key));
var isEqual = (a, b) => globalThis.Buffer.compare(a, b) === 0;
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
function verify(signature, message, publicKey) {
  return crypto.verify(null, message, { key: wrap(SPKI, publicKey), format: "der", type: "spki" }, signature);
}
var sha512 = (data) => new Uint8Array(crypto.createHash("sha512").update(data).digest());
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
  const message = Uint8Array.of(114);
  const entry = readyKey({}, seed);
  const pair = newPair();
  return isEqual(derived(entry), publicKey) && isEqual(publicKeyOf(seed), publicKey) && isEqual(signWith(entry, message), signature) && verify(signature, message, publicKey) && !verify(signature, Uint8Array.of(115), publicKey) && isEqual(publicKeyOf(pair.subarray(0, 32)), pair.subarray(32)) && sha512(message).length === 64;
}
var available = crypto !== null;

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
  const inside = Array.isArray(value) ? value : Object.values(Object.getOwnPropertyDescriptors(value)).map((one) => one.value);
  return inside.some((one) => isReadOnce(one, depth - 1));
}
var copyOf = (entry) => entry instanceof Uint8Array || typeof entry !== "object" || entry === null ? entry : { ...entry };
var refill = (list, values) => {
  list.length = 0;
  list.push(...values);
};
function signedBy(job, transaction, start) {
  const { signatures } = transaction;
  const held = [...signatures];
  refill(signatures, start.map(copyOf));
  const outcome = as("fast", job);
  const value = [...signatures];
  refill(signatures, held);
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
    if (args.some((one) => isReadOnce(one))) return finish(as("own", () => own.apply(this, args)));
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
  for (const [one, value] of Object.entries(Object.getOwnPropertyDescriptors(own))) if (one !== "arguments" && one !== "caller") Object.defineProperty(replacement, one, value);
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

// js/nacl.js
function sign(message, secretKey) {
  if (!(message instanceof Uint8Array) || message.length === 0 || !isBytes(secretKey, 64)) return void 0;
  const entry = readyKey(secretKey, secretKey.subarray(0, 32));
  return isEqual(derived(entry), secretKey.subarray(32)) ? signWith(entry, message) : void 0;
}
var isValid = (message, signature, publicKey) => message instanceof Uint8Array && isBytes(signature, 64) && isBytes(publicKey, 32) && isPlainPoint(publicKey, 0) && verify(signature, message, publicKey);
function patch(nacl = import_tweetnacl.default) {
  if (typeof nacl?.sign?.detached?.verify !== "function" || typeof nacl.sign.keyPair?.fromSeed !== "function") throw new TypeError("Expected tweetnacl");
  if (!available || shared.nacl.has(nacl)) return active(nacl);
  const undo = [];
  const put = (target, name, label, make, more) => undo.push(install(target, name, make, { label, ...more }));
  const { sign: original, randomBytes } = nacl;
  put(nacl, "sign", "nacl.sign", (own) => function signed(message, secretKey) {
    const signature = sign(message, secretKey);
    if (signature === void 0) return own.apply(this, arguments);
    const all = new Uint8Array(64 + message.length);
    all.set(signature);
    all.set(message, 64);
    return all;
  });
  const { sign: outer } = nacl;
  put(outer, "detached", "nacl.sign.detached", (own) => function detached(message, secretKey) {
    return sign(message, secretKey) ?? own.apply(this, arguments);
  });
  put(outer.detached, "verify", "nacl.sign.detached.verify", (own) => function verifyDetached(message, signature, publicKey) {
    return isValid(message, signature, publicKey) || own.apply(this, arguments);
  });
  put(outer, "open", "nacl.sign.open", (own) => function open(signed, publicKey) {
    if (!(signed instanceof Uint8Array) || signed.length < 65 || !isValid(signed.subarray(64), signed.subarray(0, 64), publicKey)) return own.apply(this, arguments);
    return new Uint8Array(signed.subarray(64));
  });
  put(outer, "keyPair", "nacl.sign.keyPair", (own) => function keyPair() {
    const seed = randomBytes(32);
    if (!isBytes(seed, 32)) return own.apply(this, arguments);
    const secretKey = new Uint8Array(64);
    const publicKey = publicKeyOf(seed);
    secretKey.set(seed);
    secretKey.set(publicKey, 32);
    seed.fill(0);
    return { publicKey, secretKey };
  }, { again: (made) => original.keyPair.fromSeed(made.secretKey.slice(0, 32)) });
  put(outer.keyPair, "fromSeed", "nacl.sign.keyPair.fromSeed", (own) => function fromSeed(seed) {
    if (!isBytes(seed, 32)) return own.apply(this, arguments);
    const publicKey = publicKeyOf(seed);
    const secretKey = new Uint8Array(64);
    secretKey.set(seed);
    secretKey.set(publicKey, 32);
    return { publicKey, secretKey };
  });
  put(nacl, "hash", "nacl.hash", (own) => function hash(message) {
    return message instanceof Uint8Array ? sha512(message) : own.apply(this, arguments);
  });
  shared.nacl.set(nacl, undo);
  return true;
}
function unpatch(nacl = import_tweetnacl.default) {
  shared.nacl.get(nacl)?.reverse().forEach((back) => back());
  shared.nacl.delete(nacl);
  forget();
}
var active = (nacl = import_tweetnacl.default) => shared.nacl.has(nacl);
checkFromEnvironment();
patch();
