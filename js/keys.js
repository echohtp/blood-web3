// Key pairs, signing and signature checks with the Ed25519 that Node, Bun and Deno already have. Browsers keep web3.js's own.
import { shared } from './shared.js';

const PKCS8 = [0x30, 0x2e, 2, 1, 0, 0x30, 5, 6, 3, 0x2b, 0x65, 0x70, 4, 0x22, 4, 0x20]; // then the 32-byte seed
const SPKI = [0x30, 0x2a, 0x30, 5, 6, 3, 0x2b, 0x65, 0x70, 3, 0x21, 0]; // then the 32-byte public key

let crypto = null; // Node's own, once it has shown that it works

function wrap(head, body) {
  const key = globalThis.Buffer.alloc(head.length + 32);
  key.set(head);
  key.set(body, head.length);
  return key;
}
function privateKey(seed) {
  return { key: wrap(PKCS8, seed), format: 'der', type: 'pkcs8' };
}

export const isBytes = (value, size) => value instanceof Uint8Array && value.length === size;

/** Runs `job` with the key and wipes the copy afterwards. */
function withKey(seed, job) {
  const key = privateKey(seed);
  try {
    return job(key);
  } finally {
    key.key.fill(0);
  }
}

// shared.ready: keys that have signed before, ready for the next signature. Signer object to { seed, key, publicKey }. An
// entry goes away with its signer, and is only used while the signer still holds the same secret key.
// shared.made: signatures made here. Signature object to copies of { signature, message, publicKey }.

/** Lets go of all of them. */
export function forget() {
  shared.ready = new WeakMap();
  shared.made = new WeakMap();
}

/** The entry for the object that holds a secret key: a signer, or for tweetnacl the secret key itself. */
export function readyKey(signer, seed) {
  const known = shared.ready.get(signer);
  if (known !== undefined) {
    if (crypto.timingSafeEqual(known.seed, seed)) return known;
    known.seed.fill(0);
  }
  const entry = { seed: new Uint8Array(seed), key: withKey(seed, (key) => crypto.createPrivateKey(key)), publicKey: undefined };
  shared.ready.set(signer, entry);
  return entry;
}

const pointOf = (key) => new Uint8Array(crypto.createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(12));

/** The public key that belongs to the secret key, whatever the signer says it is. */
export function derived(entry) {
  entry.publicKey ??= pointOf(entry.key);
  return entry.publicKey;
}

export const signWith = ({ key }, message) => new Uint8Array(crypto.sign(null, message, key));

/** The signature, or undefined if this signer has no plain 64-byte secret key. */
function sign(message, signer) {
  const secretKey = signer.secretKey; // eslint-disable-line prefer-destructuring -- web3.js's error if there is no signer
  if (!isBytes(secretKey, 64) || !(message instanceof Uint8Array)) return undefined;
  return signWith(readyKey(signer, secretKey.subarray(0, 32)), message);
}

/** Notes that `stored` holds a signature made here, so that nobody has to check it again. */
function remember(stored, signature, message, signer) {
  const entry = shared.ready.get(signer);
  if (entry !== undefined && typeof stored === 'object' && stored !== null) shared.made.set(stored, { signature, message: new Uint8Array(message), publicKey: derived(entry) });
}

export const isEqual = (a, b) => globalThis.Buffer.compare(a, b) === 0;
const isKnown = (signature, message, publicKey) => {
  const known = shared.made.get(signature);
  return known !== undefined && isEqual(known.signature, signature) && isEqual(known.publicKey, publicKey) && isEqual(known.message, message);
};

export function publicKeyOf(seed) {
  return pointOf(withKey(seed, (key) => crypto.createPrivateKey(key)));
}

/** The 64 bytes of a new secret key. */
function newPair() {
  const { privateKey: secret, publicKey } = crypto.generateKeyPairSync('ed25519', {
    privateKeyEncoding: { format: 'der', type: 'pkcs8' }, publicKeyEncoding: { format: 'der', type: 'spki' },
  });
  const secretKey = new Uint8Array(64);
  secretKey.set(secret.subarray(16, 48));
  secretKey.set(publicKey.subarray(12), 32);
  secret.fill(0);
  return secretKey;
}

/** False for the few odd ways to write a point, where Ed25519 libraries disagree. */
export const isPlainPoint = (bytes, at) => {
  const [top, next] = [bytes[at + 31] & 0x7f, bytes[at + 30]];
  return !(top === 0x7f && next === 0xff) && !(top === 0 && next === 0);
};

export function verify(signature, message, publicKey) {
  return crypto.verify(null, message, { key: wrap(SPKI, publicKey), format: 'der', type: 'spki' }, signature);
}

export const sha512 = (data) => new Uint8Array(crypto.createHash('sha512').update(data).digest());

/** True: certainly valid. False: ask web3.js. */
function isValid(signature, message, publicKey) {
  if (!isBytes(signature, 64) || !isBytes(publicKey, 32) || !(message instanceof Uint8Array)) return false;
  if (!isPlainPoint(signature, 0) || !isPlainPoint(publicKey, 0)) return false;
  return isKnown(signature, message, publicKey) || verify(signature, message, publicKey);
}

try {
  crypto = globalThis.process?.getBuiltinModule?.('crypto') ?? null;
  if (crypto !== null && !works()) crypto = null;
} catch {
  crypto = null;
}

/** Is everything here that this file uses, with the right answers? RFC 8032, test 2. Some engines have only a part of it. */
function works() {
  const { Buffer } = globalThis;
  const seed = Buffer.from('4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb', 'hex');
  const publicKey = Buffer.from('3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c', 'hex');
  const signature = Buffer.from('92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00', 'hex');
  const message = Uint8Array.of(0x72);
  const entry = readyKey({}, seed);
  const pair = newPair();
  return isEqual(derived(entry), publicKey) && isEqual(publicKeyOf(seed), publicKey) && isEqual(signWith(entry, message), signature)
    && verify(signature, message, publicKey) && !verify(signature, Uint8Array.of(0x73), publicKey)
    && isEqual(publicKeyOf(pair.subarray(0, 32)), pair.subarray(32)) && sha512(message).length === 64;
}

export const available = crypto !== null;

/** The replacements, as [object, name, make(own function), more for install()]. */
export function keys({ Keypair, Transaction, VersionedTransaction }) {
  if (!available) return [];
  const allValid = ({ signatures }, message, requireAll) => !signatures.includes(undefined) && signatures.every(({ signature, publicKey }) =>
    (signature === null ? !requireAll : isValid(signature, message, publicKey.toBytes())));

  return [
    [Keypair, 'generate', () => function generate() {
      const secretKey = newPair();
      return new Keypair({ publicKey: secretKey.slice(32), secretKey });
    }, { again: (made) => Keypair.fromSeed(made.secretKey.slice(0, 32)) }],
    [Keypair, 'fromSeed', (own) => function fromSeed(seed) {
      if (!isBytes(seed, 32)) return own.apply(this, arguments);
      const publicKey = publicKeyOf(seed);
      const secretKey = new Uint8Array(64);
      secretKey.set(seed);
      secretKey.set(publicKey, 32);
      return new Keypair({ publicKey, secretKey });
    }],
    [Keypair, 'fromSecretKey', (own) => function fromSecretKey(secretKey, options) {
      if (!isBytes(secretKey, 64) || options?.skipValidation) return own.apply(this, arguments);
      const found = publicKeyOf(secretKey.subarray(0, 32));
      if (found.some((byte, i) => byte !== secretKey[32 + i])) return own.apply(this, arguments);
      return new Keypair({ publicKey: secretKey.slice(32, 64), secretKey });
    }],
    [VersionedTransaction.prototype, 'sign', (own) => function (signers) {
      if (!Array.isArray(signers)) return own.apply(this, arguments);
      const message = this.message.serialize();
      const required = this.message.staticAccountKeys.slice(0, this.message.header.numRequiredSignatures);
      for (let i = 0; i < signers.length; i++) { // one by one: if a signer fails, the signatures before it stay
        const signer = signers[i];
        const index = required.findIndex((key) => key.equals(signer.publicKey));
        const signature = index < 0 ? undefined : sign(message, signer);
        if (signature === undefined) return own.call(this, signers.slice(i));
        this.signatures[index] = signature;
      }
      return undefined;
    }, { signs: true }],
    [Transaction.prototype, '_partialSign', (own) => function (message, ...signers) {
      const bytes = message.serialize();
      for (let i = 0; i < signers.length; i++) {
        const signer = signers[i];
        const signature = sign(bytes, signer);
        if (signature === undefined) return own.call(this, message, ...signers.slice(i));
        this._addSignature(signer.publicKey, signature);
        remember(this.signatures.find(({ publicKey }) => publicKey.equals(signer.publicKey))?.signature, signature, bytes, signer);
      }
      return undefined;
    }, { signs: true }],
    [Transaction.prototype, '_getMessageSignednessErrors', (own) => function (message, requireAll) {
      return allValid(this, message, requireAll) ? undefined : own.apply(this, arguments);
    }],
    [Transaction.prototype, '_verifySignatures', (own) => function (message, requireAll) { // web3.js before 1.78
      return allValid(this, message, requireAll) ? true : own.apply(this, arguments);
    }],
  ];
}
