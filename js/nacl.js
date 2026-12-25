// tweetnacl's signatures with the Ed25519 that Node, Bun and Deno already have: `import 'blood-web3/nacl'`. Browsers keep tweetnacl's
// own. Encryption (box, secretbox) stays as it is.
import tweetnacl from 'tweetnacl';
import { available, derived, forget, isBytes, isEqual, isPlainPoint, publicKeyOf, readyKey, sha512, signWith, verify } from './keys.js';

export { forget };

/** A signature, or undefined if tweetnacl should do it: odd types, or two halves of a secret key that do not belong together. */
function sign(message, secretKey) {
  if (!(message instanceof Uint8Array) || !isBytes(secretKey, 64)) return undefined;
  const entry = readyKey(secretKey, secretKey.subarray(0, 32));
  return isEqual(derived(entry), secretKey.subarray(32)) ? signWith(entry, message) : undefined;
}

/** True: certainly valid. False: tweetnacl decides, because it accepts a few odd signatures that Node refuses. */
const isValid = (message, signature, publicKey) => message instanceof Uint8Array && isBytes(signature, 64) && isBytes(publicKey, 32)
  && isPlainPoint(publicKey, 0) && verify(signature, message, publicKey);

const patched = new Map(); // tweetnacl: how to put it back

/** Speeds up one copy of tweetnacl. Importing this file already does it for the copy it finds. */
export function patch(nacl = tweetnacl) {
  if (typeof nacl?.sign?.detached?.verify !== 'function' || typeof nacl.sign.keyPair?.fromSeed !== 'function') throw new TypeError('Expected tweetnacl');
  if (!available || patched.has(nacl)) return active(nacl);
  const undo = [];
  /** Replaces a function. Everything that hangs on it, like `sign.detached`, moves along. */
  const put = (holder, name, make) => {
    const own = holder[name];
    const old = Object.getOwnPropertyDescriptor(holder, name);
    Object.defineProperty(holder, name, { ...old, value: Object.defineProperties(make(own), Object.getOwnPropertyDescriptors(own)) });
    undo.push(() => Object.defineProperty(holder, name, old));
  };
  const { sign: box } = nacl;
  put(box.detached, 'verify', (own) => function verifyDetached(message, signature, publicKey) {
    return isValid(message, signature, publicKey) || own.apply(this, arguments);
  });
  put(box, 'detached', (own) => function detached(message, secretKey) {
    return sign(message, secretKey) ?? own.apply(this, arguments);
  });
  put(box, 'open', (own) => function open(signed, publicKey) {
    if (!(signed instanceof Uint8Array) || !isValid(signed.subarray(64), signed.subarray(0, 64), publicKey)) return own.apply(this, arguments);
    return new Uint8Array(signed.subarray(64));
  });
  put(box.keyPair, 'fromSeed', (own) => function fromSeed(seed) {
    if (!isBytes(seed, 32)) return own.apply(this, arguments);
    const publicKey = publicKeyOf(seed);
    const secretKey = new Uint8Array(64);
    secretKey.set(seed);
    secretKey.set(publicKey, 32);
    return { publicKey, secretKey };
  });
  put(box, 'keyPair', () => function keyPair() { // tweetnacl's own random numbers, which an app can replace
    return box.keyPair.fromSeed(nacl.randomBytes(32));
  });
  put(nacl, 'sign', (own) => function signed(message, secretKey) {
    const signature = sign(message, secretKey);
    if (signature === undefined) return own.apply(this, arguments);
    const all = new Uint8Array(64 + message.length);
    all.set(signature);
    all.set(message, 64);
    return all;
  });
  put(nacl, 'hash', (own) => function hash(message) {
    return message instanceof Uint8Array ? sha512(message) : own.apply(this, arguments);
  });
  patched.set(nacl, undo);
  return true;
}

/** Puts back the functions tweetnacl came with, and lets go of the keys that were kept ready. */
export function unpatch(nacl = tweetnacl) {
  patched.get(nacl)?.reverse().forEach((put) => put());
  patched.delete(nacl);
  forget();
}

/** Is it on? Never in browsers. */
export const active = (nacl = tweetnacl) => patched.has(nacl);

patch();
