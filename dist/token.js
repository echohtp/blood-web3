// blood-web3: built by scripts/build.mjs from js/. Do not edit.

// js/token.js
import * as spl from "@solana/spl-token";

// js/same.js
function isSame(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null || Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (typeof a.toBase58 === "function") return a.toBase58() === b.toBase58();
  if (a instanceof Map) return isSame([...a], [...b]);
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every((name) => Object.hasOwn(b, name) && isSame(a[name], b[name]));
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
var patched = /* @__PURE__ */ new Map();
function put(layout, { sample, read }) {
  if (typeof layout?.decode !== "function") return false;
  if (patched.has(layout)) return true;
  const own = layout.decode;
  try {
    const bytes = Uint8Array.from({ length: sample }, (_, i) => i * 37 + 11 & 255);
    const expected = own.call(layout, bytes);
    const { constructor: PublicKey } = expected.mint ?? expected.mintAuthority;
    const fast = (data) => read(new DataView(data.buffer, data.byteOffset, sample), (at) => new PublicKey(data.subarray(at, at + 32)));
    if (typeof PublicKey.prototype.toBase58 !== "function" || !isSame(expected, fast(bytes))) return false;
    patched.set(layout, Object.getOwnPropertyDescriptor(layout, "decode"));
    const decode = function(data, offset) {
      return data instanceof Uint8Array && data.length >= sample && !offset ? fast(data) : own.apply(this, arguments);
    };
    Object.defineProperty(layout, "decode", { value: decode, writable: true, configurable: true, enumerable: false });
    return true;
  } catch {
    return false;
  }
}
function patch({ AccountLayout, MintLayout } = spl) {
  const accounts = put(AccountLayout, ACCOUNT);
  const mints = put(MintLayout, MINT);
  return { accounts, mints };
}
function unpatch({ AccountLayout, MintLayout } = spl) {
  for (const layout of [AccountLayout, MintLayout]) {
    if (!patched.has(layout)) continue;
    const old = patched.get(layout);
    if (old) Object.defineProperty(layout, "decode", old);
    else delete layout.decode;
    patched.delete(layout);
  }
}
var active = ({ AccountLayout, MintLayout } = spl) => ({ accounts: patched.has(AccountLayout), mints: patched.has(MintLayout) });
patch();
export {
  active,
  patch,
  unpatch
};
