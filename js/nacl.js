// tweetnacl's signatures with the Ed25519 that Node, Bun and Deno already have: `import 'blood-web3/nacl'`. Browsers keep tweetnacl's
// own. Encryption (box, secretbox) stays as it is.
import tweetnacl from 'tweetnacl';
import { available, derived, forget, isBytes, isEqual, isPlainPoint, publicKeyOf, readyKey, sha512, signWith, verify } from './keys.js';
import { checkFromEnvironment, install } from './install.js';
import { shared } from './shared.js';

export { forget };

/** A signature, or undefined if tweetnacl should do it: odd types, or two halves of a secret key that do not belong together. */
function sign(message, secretKey) {
  if (!(message instanceof Uint8Array) || message.length === 0 || !isBytes(secretKey, 64)) return undefined;
  const entry = readyKey(secretKey, secretKey.subarray(0, 32));
  return isEqual(derived(entry), secretKey.subarray(32)) ? signWith(entry, message) : undefined;
}

/** True: certainly valid. False: tweetnacl decides, because it accepts a few odd signatures that Node refuses. */
const isValid = (message, signature, publicKey) => message instanceof Uint8Array && isBytes(signature, 64) && isBytes(publicKey, 32)
  && isPlainPoint(publicKey, 0) && verify(signature, message, publicKey);

/** Speeds up one copy of tweetnacl. Importing this file already does it for the copy it finds. */
export function patch(nacl = tweetnacl) {
  if (typeof nacl?.sign?.detached?.verify !== 'function' || typeof nacl.sign.keyPair?.fromSeed !== 'function') throw new TypeError('Expected tweetnacl');
  if (!available || shared.nacl.has(nacl)) return active(nacl);
  const undo = [];
  const put = (target, name, label, make, more) => undo.push(install(target, name, make, { label, ...more }));
  const { sign: original, randomBytes } = nacl; // keyPair does not look at a randomBytes that an app puts there later
  put(nacl, 'sign', 'nacl.sign', (own) => function signed(message, secretKey) {
    const signature = sign(message, secretKey);
    if (signature === undefined) return own.apply(this, arguments);
    const all = new Uint8Array(64 + message.length);
    all.set(signature);
    all.set(message, 64);
    return all;
  });
  const { sign: outer } = nacl; // from here on the new one: tweetnacl's own functions keep what hangs on them
  put(outer, 'detached', 'nacl.sign.detached', (own) => function detached(message, secretKey) {
    return sign(message, secretKey) ?? own.apply(this, arguments);
  });
  put(outer.detached, 'verify', 'nacl.sign.detached.verify', (own) => function verifyDetached(message, signature, publicKey) {
    return isValid(message, signature, publicKey) || own.apply(this, arguments);
  });
  put(outer, 'open', 'nacl.sign.open', (own) => function open(signed, publicKey) {
    if (!(signed instanceof Uint8Array) || signed.length < 65 || !isValid(signed.subarray(64), signed.subarray(0, 64), publicKey)) return own.apply(this, arguments);
    return new Uint8Array(signed.subarray(64));
  });
  put(outer, 'keyPair', 'nacl.sign.keyPair', (own) => function keyPair() {
    const seed = randomBytes(32); // tweetnacl's own, also after nacl.setPRNG
    if (!isBytes(seed, 32)) return own.apply(this, arguments);
    const secretKey = new Uint8Array(64);
    const publicKey = publicKeyOf(seed);
    secretKey.set(seed);
    secretKey.set(publicKey, 32);
    seed.fill(0);
    return { publicKey, secretKey };
  }, { again: (made) => original.keyPair.fromSeed(made.secretKey.slice(0, 32)) });
  put(outer.keyPair, 'fromSeed', 'nacl.sign.keyPair.fromSeed', (own) => function fromSeed(seed) {
    if (!isBytes(seed, 32)) return own.apply(this, arguments);
    const publicKey = publicKeyOf(seed);
    const secretKey = new Uint8Array(64);
    secretKey.set(seed);
    secretKey.set(publicKey, 32);
    return { publicKey, secretKey };
  });
  put(nacl, 'hash', 'nacl.hash', (own) => function hash(message) {
    return message instanceof Uint8Array ? sha512(message) : own.apply(this, arguments);
  });
  shared.nacl.set(nacl, undo);
  return true;
}

/** Puts back the functions tweetnacl came with, and lets go of the keys that were kept ready. */
export function unpatch(nacl = tweetnacl) {
  shared.nacl.get(nacl)?.reverse().forEach((back) => back());
  shared.nacl.delete(nacl);
  forget();
}

/** Is it on? Never in browsers. */
export const active = (nacl = tweetnacl) => shared.nacl.has(nacl);

checkFromEnvironment();
patch();
