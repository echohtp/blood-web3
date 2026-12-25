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
var ready = /* @__PURE__ */ new WeakMap();
var made = /* @__PURE__ */ new WeakMap();
function forget() {
  ready = /* @__PURE__ */ new WeakMap();
  made = /* @__PURE__ */ new WeakMap();
}
function readyKey(signer, seed) {
  const known = ready.get(signer);
  if (known !== void 0) {
    if (crypto.timingSafeEqual(known.seed, seed)) return known;
    known.seed.fill(0);
  }
  const entry = { seed: new Uint8Array(seed), key: withKey(seed, (key) => crypto.createPrivateKey(key)), publicKey: void 0 };
  ready.set(signer, entry);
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

// js/nacl.js
function sign(message, secretKey) {
  if (!(message instanceof Uint8Array) || !isBytes(secretKey, 64)) return void 0;
  const entry = readyKey(secretKey, secretKey.subarray(0, 32));
  return isEqual(derived(entry), secretKey.subarray(32)) ? signWith(entry, message) : void 0;
}
var isValid = (message, signature, publicKey) => message instanceof Uint8Array && isBytes(signature, 64) && isBytes(publicKey, 32) && isPlainPoint(publicKey, 0) && verify(signature, message, publicKey);
var patched = /* @__PURE__ */ new Map();
function patch(nacl = import_tweetnacl.default) {
  if (typeof nacl?.sign?.detached?.verify !== "function" || typeof nacl.sign.keyPair?.fromSeed !== "function") throw new TypeError("Expected tweetnacl");
  if (!available || patched.has(nacl)) return active(nacl);
  const undo = [];
  const put = (holder, name, make) => {
    const own = holder[name];
    const old = Object.getOwnPropertyDescriptor(holder, name);
    Object.defineProperty(holder, name, { ...old, value: Object.defineProperties(make(own), Object.getOwnPropertyDescriptors(own)) });
    undo.push(() => Object.defineProperty(holder, name, old));
  };
  const { sign: box } = nacl;
  put(box.detached, "verify", (own) => function verifyDetached(message, signature, publicKey) {
    return isValid(message, signature, publicKey) || own.apply(this, arguments);
  });
  put(box, "detached", (own) => function detached(message, secretKey) {
    return sign(message, secretKey) ?? own.apply(this, arguments);
  });
  put(box, "open", (own) => function open(signed, publicKey) {
    if (!(signed instanceof Uint8Array) || !isValid(signed.subarray(64), signed.subarray(0, 64), publicKey)) return own.apply(this, arguments);
    return new Uint8Array(signed.subarray(64));
  });
  put(box.keyPair, "fromSeed", (own) => function fromSeed(seed) {
    if (!isBytes(seed, 32)) return own.apply(this, arguments);
    const publicKey = publicKeyOf(seed);
    const secretKey = new Uint8Array(64);
    secretKey.set(seed);
    secretKey.set(publicKey, 32);
    return { publicKey, secretKey };
  });
  put(box, "keyPair", () => function keyPair() {
    return box.keyPair.fromSeed(nacl.randomBytes(32));
  });
  put(nacl, "sign", (own) => function signed(message, secretKey) {
    const signature = sign(message, secretKey);
    if (signature === void 0) return own.apply(this, arguments);
    const all = new Uint8Array(64 + message.length);
    all.set(signature);
    all.set(message, 64);
    return all;
  });
  put(nacl, "hash", (own) => function hash(message) {
    return message instanceof Uint8Array ? sha512(message) : own.apply(this, arguments);
  });
  patched.set(nacl, undo);
  return true;
}
function unpatch(nacl = import_tweetnacl.default) {
  patched.get(nacl)?.reverse().forEach((put) => put());
  patched.delete(nacl);
  forget();
}
var active = (nacl = import_tweetnacl.default) => patched.has(nacl);
patch();
