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

// js/token.js
var token_exports = {};
__export(token_exports, {
  active: () => active,
  patch: () => patch,
  unpatch: () => unpatch
});
module.exports = __toCommonJS(token_exports);
var spl = __toESM(require("@solana/spl-token"), 1);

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

// js/token.js
var ACCOUNT = { sample: 165, read: (from, key) => ({
  mint: key(0),
  owner: key(32),
  amount: from.getBigUint64(64, true),
  delegateOption: from.getUint32(72, true),
  delegate: key(76),
  state: from.getUint8(108),
  isNativeOption: from.getUint32(109, true),
  isNative: from.getBigUint64(113, true),
  delegatedAmount: from.getBigUint64(121, true),
  closeAuthorityOption: from.getUint32(129, true),
  closeAuthority: key(133)
}) };
var MINT = { sample: 82, read: (from, key) => ({
  mintAuthorityOption: from.getUint32(0, true),
  mintAuthority: key(4),
  supply: from.getBigUint64(36, true),
  decimals: from.getUint8(44),
  isInitialized: from.getUint8(45) !== 0,
  freezeAuthorityOption: from.getUint32(46, true),
  freezeAuthority: key(50)
}) };
function put(name, layout, { sample, read }) {
  if (typeof layout?.decode !== "function") return false;
  if (shared.layouts.has(layout)) return true;
  try {
    const bytes = Uint8Array.from({ length: sample }, (_, i) => i * 37 + 11 & 255);
    const expected = layout.decode(bytes);
    const { constructor: PublicKey } = expected.mint ?? expected.mintAuthority;
    const fast = (data) => read(new DataView(data.buffer, data.byteOffset, sample), (at) => new PublicKey(data.subarray(at, at + 32)));
    if (typeof PublicKey.prototype.toBase58 !== "function" || !isSame(expected, fast(bytes))) return false;
    shared.layouts.set(layout, install(layout, "decode", (own) => function decode(data, offset) {
      return data instanceof Uint8Array && data.length >= sample && (offset === void 0 || offset === 0) ? fast(data) : own.apply(this, arguments);
    }, { label: `${name}.decode` }));
    return true;
  } catch {
    return false;
  }
}
function patch({ AccountLayout, MintLayout } = spl) {
  const accounts = put("AccountLayout", AccountLayout, ACCOUNT);
  const mints = put("MintLayout", MintLayout, MINT);
  return { accounts, mints };
}
function unpatch({ AccountLayout, MintLayout } = spl) {
  for (const layout of [AccountLayout, MintLayout]) {
    shared.layouts.get(layout)?.();
    shared.layouts.delete(layout);
  }
}
var active = ({ AccountLayout, MintLayout } = spl) => ({ accounts: shared.layouts.has(AccountLayout), mints: shared.layouts.has(MintLayout) });
checkFromEnvironment();
patch();
