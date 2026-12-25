// Key pairs, signing and signature checks with the Ed25519 that Node and Bun already have. Browsers keep web3.js's own.
const PKCS8 = [0x30, 0x2e, 2, 1, 0, 0x30, 5, 6, 3, 0x2b, 0x65, 0x70, 4, 0x22, 4, 0x20]; // then the 32-byte seed
const SPKI = [0x30, 0x2a, 0x30, 5, 6, 3, 0x2b, 0x65, 0x70, 3, 0x21, 0]; // then the 32-byte public key

const crypto = (() => {
  try {
    const found = globalThis.process?.getBuiltinModule?.('crypto');
    // RFC 8032, test 1: is Ed25519 here, and does it give the right signature?
    const secret = globalThis.Buffer.from('9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60', 'hex');
    const made = found.sign(null, new Uint8Array(0), privateKey(secret));
    return made.toString('hex').startsWith('e5564300c360ac729086e2cc806e828a') ? found : null;
  } catch {
    return null;
  }
})();

export const available = crypto !== null;

function wrap(head, body) {
  const key = globalThis.Buffer.alloc(head.length + 32);
  key.set(head);
  key.set(body, head.length);
  return key;
}
function privateKey(seed) {
  return { key: wrap(PKCS8, seed), format: 'der', type: 'pkcs8' };
}

const isBytes = (value, size) => value instanceof Uint8Array && value.length === size;

/** Runs `job` with the key and wipes the copy afterwards. */
function withKey(seed, job) {
  const key = privateKey(seed);
  try {
    return job(key);
  } finally {
    key.key.fill(0);
  }
}

/**
 * Keys that have signed before, ready for the next signature: signer object to { seed, key, publicKey }. An entry goes
 * away with its signer, and is only used while the signer still holds the same secret key.
 */
let ready = new WeakMap();

/** Signatures made here: signature object to copies of { signature, message, publicKey }. */
let made = new WeakMap();

/** Lets go of all of them. */
export function forget() {
  ready = new WeakMap();
  made = new WeakMap();
}

function readyKey(signer, seed) {
  const known = ready.get(signer);
  if (known !== undefined) {
    if (crypto.timingSafeEqual(known.seed, seed)) return known;
    known.seed.fill(0);
  }
  const entry = { seed: new Uint8Array(seed), key: withKey(seed, (key) => crypto.createPrivateKey(key)), publicKey: undefined };
  ready.set(signer, entry);
  return entry;
}

/** The signature, or undefined if this signer has no plain 64-byte secret key. */
function sign(message, signer) {
  const { secretKey } = signer;
  if (!isBytes(secretKey, 64) || !(message instanceof Uint8Array)) return undefined;
  return new Uint8Array(crypto.sign(null, message, readyKey(signer, secretKey.subarray(0, 32)).key));
}

/** Notes that `stored` holds a signature made here, so that nobody has to check it again. */
function remember(stored, signature, message, signer) {
  const entry = ready.get(signer);
  if (entry === undefined || typeof stored !== 'object' || stored === null) return;
  // The public key that belongs to the secret key, whatever the signer says it is.
  entry.publicKey ??= new Uint8Array(crypto.createPublicKey(entry.key).export({ format: 'der', type: 'spki' }).subarray(12));
  made.set(stored, { signature, message: new Uint8Array(message), publicKey: entry.publicKey });
}

const isEqual = (a, b) => globalThis.Buffer.compare(a, b) === 0;
const isKnown = (signature, message, publicKey) => {
  const known = made.get(signature);
  return known !== undefined && isEqual(known.signature, signature) && isEqual(known.publicKey, publicKey) && isEqual(known.message, message);
};

function publicKeyOf(seed) {
  return withKey(seed, (key) => new Uint8Array(crypto.createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(12)));
}

/** False for the few odd ways to write a point, where Ed25519 libraries disagree. */
const isPlainPoint = (bytes, at) => {
  const [top, next] = [bytes[at + 31] & 0x7f, bytes[at + 30]];
  return !(top === 0x7f && next === 0xff) && !(top === 0 && next === 0);
};

/** True: certainly valid. False: ask web3.js. */
function isValid(signature, message, publicKey) {
  if (!isBytes(signature, 64) || !isBytes(publicKey, 32) || !(message instanceof Uint8Array)) return false;
  if (!isPlainPoint(signature, 0) || !isPlainPoint(publicKey, 0)) return false;
  if (isKnown(signature, message, publicKey)) return true;
  return crypto.verify(null, message, { key: wrap(SPKI, publicKey), format: 'der', type: 'spki' }, signature);
}

/** The replacements, as [object, name, make(own function)]. */
export function keys({ Keypair, Transaction, VersionedTransaction }) {
  if (!available) return [];
  const allValid = (transaction, message, requireAll) => transaction.signatures.every(({ signature, publicKey }) =>
    (signature === null ? !requireAll : isValid(signature, message, publicKey.toBytes())));

  return [
    [Keypair, 'generate', () => function generate() {
      const { privateKey: secret, publicKey } = crypto.generateKeyPairSync('ed25519', {
        privateKeyEncoding: { format: 'der', type: 'pkcs8' }, publicKeyEncoding: { format: 'der', type: 'spki' },
      });
      const secretKey = new Uint8Array(64);
      secretKey.set(secret.subarray(16, 48));
      secretKey.set(publicKey.subarray(12), 32);
      secret.fill(0);
      return new Keypair({ publicKey: secretKey.slice(32), secretKey });
    }],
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
      const results = signers.map((signer) => [required.findIndex((key) => key.equals(signer.publicKey)), sign(message, signer)]);
      if (results.some(([index, signature]) => index < 0 || signature === undefined)) return own.apply(this, arguments);
      for (const [index, signature] of results) this.signatures[index] = signature;
      return undefined;
    }],
    [Transaction.prototype, '_partialSign', (own) => function (message, ...signers) {
      const bytes = message.serialize();
      const results = signers.map((signer) => sign(bytes, signer));
      if (results.includes(undefined)) return own.apply(this, arguments);
      signers.forEach((signer, i) => {
        this._addSignature(signer.publicKey, results[i]);
        remember(this.signatures.find(({ publicKey }) => publicKey.equals(signer.publicKey))?.signature, results[i], bytes, signer);
      });
      return undefined;
    }],
    [Transaction.prototype, '_getMessageSignednessErrors', (own) => function (message, requireAll) {
      return allValid(this, message, requireAll) ? undefined : own.apply(this, arguments);
    }],
    [Transaction.prototype, '_verifySignatures', (own) => function (message, requireAll) { // web3.js before 1.78
      return allValid(this, message, requireAll) ? true : own.apply(this, arguments);
    }],
  ];
}
