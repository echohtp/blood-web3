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
  forget: () => forget,
  patch: () => patch,
  unpatch: () => unpatch
});
module.exports = __toCommonJS(index_exports);
var web3js = __toESM(require("@solana/web3.js"), 1);
var import_blood_pda = require("blood-pda");
var import_blood583 = require("blood58");
var import_bs58 = __toESM(require("bs58"), 1);

// js/keys.js
var PKCS8 = [48, 46, 2, 1, 0, 48, 5, 6, 3, 43, 101, 112, 4, 34, 4, 32];
var SPKI = [48, 42, 48, 5, 6, 3, 43, 101, 112, 3, 33, 0];
var crypto = (() => {
  try {
    const found = globalThis.process?.getBuiltinModule?.("crypto");
    const secret = globalThis.Buffer.from("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60", "hex");
    const made2 = found.sign(null, new Uint8Array(0), privateKey(secret));
    return made2.toString("hex").startsWith("e5564300c360ac729086e2cc806e828a") ? found : null;
  } catch {
    return null;
  }
})();
var available = crypto !== null;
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
function sign(message2, signer) {
  const { secretKey } = signer;
  if (!isBytes(secretKey, 64) || !(message2 instanceof Uint8Array)) return void 0;
  return new Uint8Array(crypto.sign(null, message2, readyKey(signer, secretKey.subarray(0, 32)).key));
}
function remember(stored, signature, message2, signer) {
  const entry = ready.get(signer);
  if (entry === void 0 || typeof stored !== "object" || stored === null) return;
  entry.publicKey ??= new Uint8Array(crypto.createPublicKey(entry.key).export({ format: "der", type: "spki" }).subarray(12));
  made.set(stored, { signature, message: new Uint8Array(message2), publicKey: entry.publicKey });
}
var isEqual = (a, b) => globalThis.Buffer.compare(a, b) === 0;
var isKnown = (signature, message2, publicKey) => {
  const known = made.get(signature);
  return known !== void 0 && isEqual(known.signature, signature) && isEqual(known.publicKey, publicKey) && isEqual(known.message, message2);
};
function publicKeyOf(seed) {
  return withKey(seed, (key) => new Uint8Array(crypto.createPublicKey(key).export({ format: "der", type: "spki" }).subarray(12)));
}
var isPlainPoint = (bytes, at) => {
  const [top, next] = [bytes[at + 31] & 127, bytes[at + 30]];
  return !(top === 127 && next === 255) && !(top === 0 && next === 0);
};
function isValid(signature, message2, publicKey) {
  if (!isBytes(signature, 64) || !isBytes(publicKey, 32) || !(message2 instanceof Uint8Array)) return false;
  if (!isPlainPoint(signature, 0) || !isPlainPoint(publicKey, 0)) return false;
  if (isKnown(signature, message2, publicKey)) return true;
  return crypto.verify(null, message2, { key: wrap(SPKI, publicKey), format: "der", type: "spki" }, signature);
}
function keys({ Keypair: Keypair2, Transaction: Transaction2, VersionedTransaction: VersionedTransaction2 }) {
  if (!available) return [];
  const allValid = (transaction2, message2, requireAll) => transaction2.signatures.every(({ signature, publicKey }) => signature === null ? !requireAll : isValid(signature, message2, publicKey.toBytes()));
  return [
    [Keypair2, "generate", () => function generate() {
      const { privateKey: secret, publicKey } = crypto.generateKeyPairSync("ed25519", {
        privateKeyEncoding: { format: "der", type: "pkcs8" },
        publicKeyEncoding: { format: "der", type: "spki" }
      });
      const secretKey = new Uint8Array(64);
      secretKey.set(secret.subarray(16, 48));
      secretKey.set(publicKey.subarray(12), 32);
      secret.fill(0);
      return new Keypair2({ publicKey: secretKey.slice(32), secretKey });
    }],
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
      const results = signers.map((signer) => [required.findIndex((key) => key.equals(signer.publicKey)), sign(message2, signer)]);
      if (results.some(([index, signature]) => index < 0 || signature === void 0)) return own.apply(this, arguments);
      for (const [index, signature] of results) this.signatures[index] = signature;
      return void 0;
    }],
    [Transaction2.prototype, "_partialSign", (own) => function(message2, ...signers) {
      const bytes = message2.serialize();
      const results = signers.map((signer) => sign(bytes, signer));
      if (results.includes(void 0)) return own.apply(this, arguments);
      signers.forEach((signer, i) => {
        this._addSignature(signer.publicKey, results[i]);
        remember(this.signatures.find(({ publicKey }) => publicKey.equals(signer.publicKey))?.signature, results[i], bytes, signer);
      });
      return void 0;
    }],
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
  key(bytes) {
    if (bytes.length !== 32) this.failed = true;
    else this.many(bytes);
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
  const accounts = /* @__PURE__ */ new Map();
  const add = (key) => {
    const address2 = key.toBase58();
    let account2 = accounts.get(address2);
    if (account2 === void 0) accounts.set(address2, account2 = { key, isSigner: false, isWritable: false, isInvoked: false, index: -1 });
    return account2;
  };
  const payer = add(payerKey);
  payer.isSigner = true;
  payer.isWritable = true;
  const used = [];
  for (const { programId, keys: keys2 } of instructions) {
    if (!Array.isArray(keys2)) return void 0;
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
  return accounts.size > 256 ? void 0 : { accounts: [...accounts.values()], used };
}
function lookUp(table2, accounts, found, isWritable) {
  const { addresses } = table2.state;
  const indexes = [];
  for (let i = 0; i < accounts.length; i++) {
    const account2 = accounts[i];
    if (account2 === void 0 || account2.isSigner || account2.isInvoked || account2.isWritable !== isWritable) continue;
    const { _bn: number2 } = account2.key;
    const word = number2.words[0];
    let index = 0;
    while (index < addresses.length && !(addresses[index]._bn.words[0] === word && addresses[index]._bn.eq(number2))) index++;
    if (index === addresses.length) continue;
    if (index > 255) return void 0;
    indexes.push(index);
    found.push(account2);
    accounts[i] = void 0;
  }
  return indexes;
}
function arrange(accounts) {
  const groups = [[], [], [], []];
  for (const account2 of accounts) if (account2 !== void 0) groups[(account2.isSigner ? 0 : 2) + (account2.isWritable ? 0 : 1)].push(account2);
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
function messages({ PublicKey: PublicKey2, Message: Message2, MessageV0: MessageV02, MessageV1: MessageV12, VersionedMessage: VersionedMessage2, Transaction: Transaction2, TransactionInstruction: TransactionInstruction2, VersionedTransaction: VersionedTransaction2 }) {
  const { constructor: Buffer2 } = new PublicKey2(new Uint8Array(32)).toBuffer();
  const copyOf = (key2) => new PublicKey2(key2);
  function compileV0({ payerKey, instructions, recentBlockhash, addressLookupTableAccounts }) {
    const found = accountsOf(instructions, payerKey);
    if (found === void 0) return void 0;
    const { accounts, used } = found;
    const writable = [];
    const readonly = [];
    const addressTableLookups = [];
    for (const table2 of addressLookupTableAccounts || []) {
      const writableIndexes = lookUp(table2, accounts, writable, true);
      const readonlyIndexes = lookUp(table2, accounts, readonly, false);
      if (writableIndexes === void 0 || readonlyIndexes === void 0) return void 0;
      if (writableIndexes.length + readonlyIndexes.length > 0) addressTableLookups.push({ accountKey: table2.key, writableIndexes, readonlyIndexes });
    }
    const { ordered, header: header2 } = arrange(accounts);
    let next = ordered.length;
    for (const account2 of writable) account2.index = next++;
    for (const account2 of readonly) account2.index = next++;
    return new MessageV02({
      header: header2,
      staticAccountKeys: ordered.map(({ key: key2 }) => copyOf(key2)),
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
      accountKeys: ordered.map(({ key: key2 }) => key2),
      recentBlockhash,
      instructions: found.used.map(({ program, list: list2 }, i) => ({
        programIdIndex: program.index,
        accounts: list2.map(({ index }) => index),
        data: (0, import_blood58.encode)(instructions[i].data)
      }))
    });
  }
  function compileTransaction() {
    if (this._message && JSON.stringify(this.toJSON()) === JSON.stringify(this._json)) return this._message;
    let { recentBlockhash, instructions } = this;
    if (this.nonceInfo) {
      const { nonce, nonceInstruction } = this.nonceInfo;
      recentBlockhash = nonce;
      if (instructions[0] != nonceInstruction) instructions = [nonceInstruction, ...instructions];
    }
    const feePayer = this.feePayer || this.signatures[0]?.publicKey;
    if (!recentBlockhash || !feePayer || instructions.length === 0) return void 0;
    const accounts = /* @__PURE__ */ new Map();
    const programs = [];
    const used = [];
    for (const { programId, keys: keys2, data } of instructions) {
      if (programId === void 0 || !Array.isArray(keys2) || !(data instanceof Uint8Array)) return void 0;
      const list2 = [];
      for (const { pubkey, isSigner, isWritable } of keys2) {
        if (typeof isSigner !== "boolean" || typeof isWritable !== "boolean") return void 0;
        const address3 = pubkey.toBase58();
        let account2 = accounts.get(address3);
        if (account2 === void 0) accounts.set(address3, account2 = { key: pubkey, address: address3, isSigner, isWritable, index: -1 });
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
    for (const [address2, key2] of programs) if (!accounts.has(address2)) accounts.set(address2, { key: key2, address: address2, isSigner: false, isWritable: false, index: -1 });
    order ??= new Intl.Collator("en", { localeMatcher: "best fit", usage: "sort", sensitivity: "variant", ignorePunctuation: false, numeric: false, caseFirst: "lower" }).compare;
    const payerAddress = feePayer.toBase58();
    const payer = accounts.get(payerAddress) ?? { key: feePayer, address: payerAddress, index: -1 };
    accounts.delete(payerAddress);
    payer.isSigner = true;
    payer.isWritable = true;
    const sorted = [...accounts.values()].sort((x, y) => {
      if (x.isSigner !== y.isSigner) return x.isSigner ? -1 : 1;
      if (x.isWritable !== y.isWritable) return x.isWritable ? -1 : 1;
      return order(x.address, y.address);
    });
    accounts.set(payerAddress, payer);
    if (this.signatures.some(({ publicKey }) => !accounts.get(publicKey.toBase58())?.isSigner)) return void 0;
    const { ordered, header: header2 } = arrange([payer, ...sorted]);
    return new Message2({
      header: header2,
      accountKeys: ordered.map(({ key: key2 }) => key2),
      recentBlockhash,
      instructions: used.map(({ address: address2, list: list2, data }) => ({
        programIdIndex: accounts.get(address2).index,
        accounts: list2.map(({ index }) => index),
        data: (0, import_blood58.encode)(data)
      }))
    });
  }
  function writeHeader(to, { numRequiredSignatures, numReadonlySignedAccounts, numReadonlyUnsignedAccounts }, keys2, recentBlockhash) {
    to.byte(numRequiredSignatures);
    to.byte(numReadonlySignedAccounts);
    to.byte(numReadonlyUnsignedAccounts);
    to.length(keys2.length);
    for (const key2 of keys2) to.key(key2.toBuffer());
    to.key((0, import_blood58.decode)(recentBlockhash));
  }
  function writeV0() {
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
      to.key(accountKey.toBuffer());
      to.list(writableIndexes);
      to.list(readonlyIndexes);
    }
    return to.failed ? void 0 : to.bytes.slice(0, to.at);
  }
  function writeLegacy() {
    const to = new Writer();
    writeHeader(to, this.header, this.accountKeys, this.recentBlockhash);
    to.length(this.instructions.length);
    for (const { programIdIndex, accounts, data } of this.instructions) {
      to.byte(programIdIndex);
      to.list(accounts);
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
    if (count > 127 || this.signatures.some((signature) => !(signature instanceof Uint8Array) || signature.length !== 64)) return void 0;
    const bytes = new Uint8Array(1 + count * 64 + message2.length);
    if (bytes.length > 2048 || message2[0] === 129) return void 0;
    bytes[0] = count;
    this.signatures.forEach((signature, i) => bytes.set(signature, 1 + i * 64));
    bytes.set(message2, 1 + count * 64);
    return bytes;
  }
  function readHeader(from) {
    const header2 = { numRequiredSignatures: from.byte(), numReadonlySignedAccounts: from.byte(), numReadonlyUnsignedAccounts: from.byte() };
    const keys2 = [];
    for (let left = from.length(); left > 0 && !from.failed; left--) keys2.push(from.view(32));
    const recentBlockhash = from.view(32);
    return from.failed ? void 0 : { header: header2, keys: keys2.map(copyOf), recentBlockhash: (0, import_blood58.encode)(recentBlockhash) };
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
      addressTableLookups.push({ accountKey: new PublicKey2(key2), writableIndexes: from.list(), readonlyIndexes: from.list() });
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
    const keys2 = [];
    for (let left = from.byte(); left > 0 && !from.failed; left--) keys2.push(from.view(32));
    if (from.failed || settings > 31 || (settings & 3) === 1 || (settings & 3) === 2) return void 0;
    const transactionConfig = { computeUnitLimit: null, heapSize: null, loadedAccountsDataSizeLimit: null, priorityFee: null };
    if (settings & 3) transactionConfig.priorityFee = from.four() + from.four() * 2 ** 32;
    if (settings & 4) transactionConfig.computeUnitLimit = from.four();
    if (settings & 8) transactionConfig.loadedAccountsDataSizeLimit = from.four();
    if (settings & 16) transactionConfig.heapSize = from.four();
    const sizes = [];
    for (let left = instructionCount; left > 0 && !from.failed; left--) sizes.push([from.byte(), from.byte(), from.byte() + from.byte() * 256]);
    const compiledInstructions = sizes.map(([programIdIndex, accounts, data]) => ({
      programIdIndex,
      accountKeyIndexes: Array.from(from.view(accounts)),
      data: new Uint8Array(from.view(data))
    }));
    if (from.failed || from.at !== bytes.length || transactionConfig.priorityFee > Number.MAX_SAFE_INTEGER) return void 0;
    return new MessageV12({ header: header2, staticAccountKeys: keys2.map(copyOf), recentBlockhash: (0, import_blood58.encode)(recentBlockhash), compiledInstructions, transactionConfig });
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
    if (!message2.instructions.every(({ programIdIndex, accounts }) => has(programIdIndex) && accounts.every(has))) return void 0;
    const transaction2 = new Transaction2();
    transaction2.recentBlockhash = message2.recentBlockhash;
    [transaction2.feePayer] = accountKeys;
    transaction2.signatures = start.signatures.map((signature, i) => ({
      signature: signature.every((byte) => byte === 0) ? null : Buffer2.from(signature),
      publicKey: accountKeys[i]
    }));
    transaction2.instructions = message2.instructions.map(({ programIdIndex, accounts, data }) => new TransactionInstruction2({
      keys: accounts.map((index) => ({ pubkey: accountKeys[index], isSigner: index < count, isWritable: message2.isAccountWritable(index) })),
      programId: accountKeys[programIdIndex],
      data: Buffer2.from((0, import_blood58.decode)(data))
    }));
    transaction2._message = message2;
    transaction2._json = transaction2.toJSON();
    return transaction2;
  }
  const key = (n) => new PublicKey2(Uint8Array.from({ length: 32 }, (_, i) => n * 167 + i * i * 31 + n * i * 13 + 7 & 255));
  const meta2 = (n, isSigner, isWritable) => ({ pubkey: key(n), isSigner, isWritable });
  const sample = () => {
    const instructions = [0, 1, 2].map((n) => new TransactionInstruction2({
      programId: key(40 + (n >> 1)),
      keys: Array.from({ length: 11 }, (_, i) => meta2((n * 7 + i) % 24, (n * 7 + i) % 24 === 3 || (n * 7 + i) % 24 === 4, (i * 5 + n) % 3 === 0)),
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
      ...instructions.flatMap(([program, accounts, data]) => [program, accounts.length, data.length & 255, data.length >> 8]),
      ...instructions.flatMap(([, accounts, data]) => [...accounts, ...data])
    ]);
  };
  return [
    [MessageV02, "compile", compileV0, () => [MessageV02, [{ ...sample(), addressLookupTableAccounts: tables() }]]],
    [MessageV02.prototype, "serialize", writeV0, () => [v0(), []]],
    [MessageV02, "deserialize", readV0, () => [MessageV02, [writeV0.call(v0())]]],
    ...typeof MessageV12 === "function" ? [[MessageV12, "deserialize", readV1, () => [MessageV12, [v1()]]]] : [],
    [Message2, "compile", compileLegacy, () => [Message2, [sample()]]],
    [Message2.prototype, "serialize", writeLegacy, () => [old(), []]],
    [Message2, "from", readLegacy, () => [Message2, [writeLegacy.call(old())]]],
    [Transaction2.prototype, "compileMessage", compileTransaction, () => [legacy(), []]],
    [Transaction2, "from", readTransaction, () => [Transaction2, [withSignatures(writeLegacy.call(old()), 3)]]],
    [VersionedTransaction2.prototype, "serialize", writeVersioned, () => [new VersionedTransaction2(v0()), []]],
    [VersionedTransaction2, "deserialize", readVersioned, () => [VersionedTransaction2, [withSignatures(writeV0.call(v0()), 3)]]]
  ];
}

// js/replies.js
var import_blood582 = require("blood58");
var text = (value) => typeof value === "string";
var number = (value) => typeof value === "number" && value === value;
var flag = (value) => typeof value === "boolean";
var present = (value) => value !== void 0;
var isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var nullable = (check) => (value) => value === null || check(value);
var optional = (check) => (value) => value === void 0 || check(value);
var oneOf = (...values) => (value) => values.includes(value);
var address = () => false;
var base64 = () => false;
var base58 = () => false;
var notes = [];
var fill = false;
function pass(check, value, holder, field) {
  if (check === address || check === base58) {
    if (typeof value !== "string") return false;
  } else if (check === base64) {
    if (!Array.isArray(value) || value.length !== 2 || typeof value[0] !== "string" || value[1] !== "base64") return false;
  } else return check(value);
  notes.push(holder, field, check);
  return true;
}
var list = (check) => (value) => {
  if (!Array.isArray(value)) return false;
  for (let i = 0; i < value.length; i++) if (!pass(check, value[i], value, i)) return false;
  return true;
};
var numbers = (value) => {
  if (!Array.isArray(value)) return false;
  for (let i = 0; i < value.length; i++) if (!number(value[i])) return false;
  return true;
};
var table = (check) => (value) => isObject(value) && !Object.hasOwn(value, "__proto__") && Object.values(value).every(check);
var shape = (fields) => {
  const names = Object.keys(fields);
  const checks = Object.values(fields);
  return (value) => {
    if (!isObject(value)) return false;
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      const field = value[name];
      if (field === void 0) {
        if (!checks[i](field)) return false;
        if (fill) value[name] = void 0;
      } else if (!pass(checks[i], field, value, name)) return false;
    }
    return true;
  };
};
var problem = nullable((value) => isObject(value) || text(value));
var withContext = (value) => shape({ context: shape({ slot: number }), value });
var accountWith = (data) => shape({ executable: flag, owner: address, lamports: number, data, rentEpoch: number });
var account = accountWith(base64);
var parsedData = shape({ program: text, parsed: present, space: number });
var parsedOnly = accountWith(parsedData);
var parsedData64 = shape({ executable: flag, owner: address, lamports: number, data: base64, rentEpoch: number });
var parsedAccount = (value) => Array.isArray(value?.data) ? parsedData64(value) : parsedOnly(value);
var keyed = (check) => list(shape({ pubkey: address, account: check }));
var signatures = list(shape({ signature: text, slot: number, err: problem, memo: nullable(text), blockTime: optional(nullable(number)) }));
var lookups = list(shape({ accountKey: address, writableIndexes: numbers, readonlyIndexes: numbers }));
var header = shape({ numRequiredSignatures: number, numReadonlySignedAccounts: number, numReadonlyUnsignedAccounts: number });
var compiled = (data) => list(shape({ accounts: numbers, data, programIdIndex: number }));
var message = (data, more) => shape({
  accountKeys: list(address),
  header,
  instructions: compiled(data),
  recentBlockhash: text,
  addressTableLookups: optional(lookups),
  ...more
});
var transaction = (data, more) => shape({ signatures: list(text), message: message(data, more) });
var annotated = list(shape({ pubkey: address, signer: flag, writable: flag, source: optional(oneOf("transaction", "lookupTable")) }));
var rawInstruction = shape({ accounts: list(address), data: text, programId: address });
var parsedInstruction = shape({ parsed: present, program: text, programId: address });
var eitherInstruction = (value) => isObject(value) && "accounts" in value !== "parsed" in value && ("accounts" in value ? rawInstruction : parsedInstruction)(value);
var accountsTransaction = shape({ accountKeys: annotated, signatures: list(text) });
var balances = optional(nullable(list(shape({
  accountIndex: number,
  mint: text,
  owner: optional(text),
  programId: optional(text),
  uiTokenAmount: shape({ amount: text, uiAmount: nullable(number), decimals: number, uiAmountString: optional(text) })
}))));
var metaWith = (instructions) => nullable(shape({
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
  costUnits: optional(number)
}));
var meta = metaWith(compiled(text));
var parsedMeta = metaWith(list(eitherInstruction));
var voteAccounts = list(shape({
  votePubkey: text,
  nodePubkey: text,
  activatedStake: number,
  epochVoteAccount: flag,
  epochCredits: list((value) => numbers(value) && value.length === 3),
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
  returnData: optional(nullable(shape({ programId: text, data: (value) => Array.isArray(value) && value.length === 2 && text(value[0]) && value[1] === "base64" }))),
  ...more
}));
var simulations = [simulationWith({ innerInstructions: optional(nullable(list(shape({ index: number, instructions: list(eitherInstruction) })))) }), simulationWith()];
var rewards = optional(list(shape({
  pubkey: text,
  lamports: number,
  postBalance: nullable(number),
  rewardType: nullable(text),
  commission: optional(nullable(number))
})));
var blockOf = (entry) => nullable(shape({
  blockhash: text,
  previousBlockhash: text,
  parentSlot: number,
  transactions: list(entry),
  rewards,
  blockTime: nullable(number),
  blockHeight: nullable(number)
}));
var config = shape({ computeUnitLimit: nullable(number), heapSize: nullable(number), loadedAccountsDataSizeLimit: nullable(number), priorityFee: nullable(number) });
function transactionChecks(hasV1) {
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
  const compiledSingle = nullable(byVersion(single));
  const parsedSingle = nullable(shape({ ...single, ...parsedEntry }));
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
var blockSignatures = shape({ blockhash: text, previousBlockhash: text, parentSlot: number, signatures: list(text), blockTime: nullable(number) });
var sampleBlockSignatures = () => ({ blockhash: HASH, previousBlockhash: KEY, parentSlot: 1, signatures: ["a"], blockTime: null });
var kindsFor = (hasV1, { compiledSingle, parsedSingle, block, parsedBlock, accountsBlock }) => ({
  getProgramAccounts: (_, options) => {
    if (options?.encoding !== void 0 && options.encoding !== "base64") return void 0;
    return options?.withContext === true ? ["context", withContext(keyed(account)), () => inContext(samples.accounts())] : ["plain", keyed(account), samples.accounts];
  },
  getParsedProgramAccounts: () => ["plain", keyed(parsedAccount), samples.parsedAccounts],
  getAccountInfoAndContext: () => ["plain", withContext(nullable(account)), () => inContext(samples.accounts()[0].account)],
  getMultipleAccountsInfoAndContext: () => ["plain", withContext(list(nullable(account))), () => inContext([null, samples.accounts()[0].account])],
  getMultipleParsedAccounts: () => ["plain", withContext(list(nullable(parsedAccount))), () => inContext([null, ...samples.parsedAccounts().map((entry) => entry.account)])],
  getTokenAccountsByOwner: () => ["plain", withContext(keyed(account)), () => inContext(samples.accounts())],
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
for (const update of Object.values(updates)) update[0] = shape({ subscription: number, result: withContext(update[0]) });
function build(result, { Message: Message2, MessageV0: MessageV02, MessageV1: MessageV12 }) {
  if (result === null) return null;
  const { message: reply } = result.transaction;
  if (result.version !== 0 && result.version !== 1) return { ...result, transaction: { ...result.transaction, message: new Message2(reply) } };
  const parts = {
    header: reply.header,
    staticAccountKeys: reply.accountKeys,
    recentBlockhash: reply.recentBlockhash,
    compiledInstructions: reply.instructions.map(({ programIdIndex, accounts, data }) => ({ programIdIndex, accountKeyIndexes: accounts, data }))
  };
  const made2 = result.version === 0 ? new MessageV02({ ...parts, addressTableLookups: reply.addressTableLookups }) : new MessageV12({ ...parts, transactionConfig: reply.transactionConfig });
  return { ...result, transaction: { ...result.transaction, message: made2 } };
}
function buildAll(result, web3) {
  if (result === null) return null;
  return {
    ...result,
    transactions: result.transactions.map((entry) => {
      const { meta: info, transaction: made2, version: kind } = build(entry, web3);
      return { meta: info, transaction: made2, version: kind };
    })
  };
}
function replies(web3, isSame2) {
  const { PublicKey: PublicKey2, Connection: Connection2 } = web3;
  const { constructor: Buffer2 } = new PublicKey2(new Uint8Array(32)).toBuffer();
  function accept(check, value, fills) {
    notes = [];
    fill = fills;
    try {
      const holder = { value };
      if (!pass(check, value, holder, "value")) return false;
      const known = /* @__PURE__ */ new Map();
      for (let i = 0; i < notes.length; i += 3) if (notes[i + 2] === address) known.set(notes[i][notes[i + 1]], void 0);
      const texts = [...known.keys()];
      const bytes = (0, import_blood582.decodeMany)(texts, 32);
      texts.forEach((name, i) => known.set(name, new PublicKey2(bytes.subarray(i * 32, i * 32 + 32))));
      const made2 = new Array(notes.length / 3);
      for (let i = 0; i < notes.length; i += 3) {
        const old = notes[i][notes[i + 1]];
        if (notes[i + 2] === address) made2[i / 3] = new PublicKey2(known.get(old));
        else made2[i / 3] = notes[i + 2] === base64 ? Buffer2.from(old[0], "base64") : Buffer2.from((0, import_blood582.decode)(old));
      }
      for (let i = 0; i < notes.length; i += 3) notes[i][notes[i + 1]] = made2[i / 3];
      return true;
    } catch {
      return false;
    } finally {
      notes = [];
    }
  }
  function read(reply, check, finish, fills) {
    if (!isObject(reply) || reply.jsonrpc !== "2.0" || typeof reply.id !== "string" || reply.result === void 0 || "error" in reply) return void 0;
    if (!accept(check, reply.result, fills)) return void 0;
    return finish ? finish(reply.result, web3) : reply.result;
  }
  const replyOf = (result) => ({ jsonrpc: "2.0", id: "a", result });
  const answering = (connection, name, answer) => Object.create(connection, { [name]: { value: answer } });
  const hasV1 = typeof web3.MessageV1 === "function";
  const kinds = kindsFor(hasV1, transactionChecks(hasV1));
  const methods = Object.entries(kinds).map(([name, kindOf]) => [Connection2.prototype, name, (own) => {
    const modes = /* @__PURE__ */ new Map();
    const isBatch = name.endsWith("Transactions");
    const channel = isBatch ? "_rpcBatchRequest" : "_rpcRequest";
    const readAll = (reply, check, finish, fills) => {
      if (!isBatch) return read(reply, check, finish, fills);
      const made2 = Array.isArray(reply) ? reply.map((one) => read(one, check, finish, fills)) : [void 0];
      return made2.includes(void 0) ? void 0 : made2;
    };
    const wrap2 = (result) => isBatch ? [replyOf(result)] : replyOf(result);
    return async function(...args) {
      const kind = kindOf(...args);
      if (kind === void 0 || modes.get(kind[0]) === null || this._buildArgs !== Connection2.prototype._buildArgs) return own.apply(this, args);
      const [id, checks, sample, finish] = kind;
      if (!modes.has(id)) {
        let expected;
        try {
          expected = await own.apply(answering(this, channel, async () => wrap2(sample())), args);
        } catch {
          return own.apply(this, args);
        }
        const options = [checks].flat().flatMap((check2) => [{ check: check2, fills: false }, { check: check2, fills: true }]);
        modes.set(id, options.find(({ check: check2, fills: fills2 }) => isSame2(expected, readAll(wrap2(sample()), check2, finish, fills2))) ?? null);
        if (modes.get(id) === null) return own.apply(this, args);
      }
      const { check, fills } = modes.get(id);
      const done = {};
      try {
        return await own.apply(answering(this, channel, async (...request) => {
          const reply = await this[channel](...request);
          const result = readAll(reply, check, finish, fills);
          if (result === void 0) return reply;
          done.result = result;
          throw done;
        }), args);
      } catch (error) {
        if (error === done) return done.result;
        throw error;
      }
    };
  }]);
  const live = Object.entries(updates).map(([name, [check, passOn, sample]]) => [Connection2.prototype, name, (own) => {
    let mode;
    const run = (connection, update, fills) => {
      if (!accept(check, update, fills)) return false;
      const { subscription, result } = update;
      connection._handleServerNotification(subscription, [passOn(result.value), result.context]);
      return true;
    };
    const seen = (job) => {
      let call;
      job({ _handleServerNotification: (...args) => {
        call = args;
      } }, { subscription: 1, result: inContext(sample()) });
      return call;
    };
    return function(update) {
      if (mode === void 0) {
        const expected = seen((target, made2) => own.call(target, made2));
        mode = [false, true].find((fills) => isSame2(expected, seen((target, made2) => run(target, made2, fills)))) ?? null;
      }
      if (mode === null || !run(this, update, mode)) own.call(this, update);
    };
  }]);
  return [...methods, ...live];
}

// js/same.js
function isSame(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null || Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (typeof a.toBase58 === "function") return a.toBase58() === b.toBase58();
  if (a instanceof Map) return isSame([...a], [...b]);
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every((name) => Object.hasOwn(b, name) && isSame(a[name], b[name]));
}

// js/index.js
var WEB3 = {
  // MessageV1 is missing in older versions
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
var patched = /* @__PURE__ */ new Map();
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
        const result = attempt(target, input);
        trusted = result !== void 0 && isSame(result, own.apply(other, again));
      } catch {
      }
    }
    return (trusted ? attempt(this, args) : void 0) ?? own.apply(this, args);
  };
}
function textOf(own) {
  const numbers2 = new Array(1024);
  const texts = new Array(1024);
  return function toBase58() {
    const number2 = this._bn;
    const slot = number2?.words?.[0] & 1023;
    if (numbers2[slot] === number2 && number2 !== void 0) return texts[slot];
    const bytes = this.toBuffer();
    if (bytes.length !== 32) return own.call(this);
    const text2 = (0, import_blood583.encode)(bytes);
    numbers2[slot] = number2;
    texts[slot] = text2;
    return text2;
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
function patch(web3 = WEB3) {
  const { PublicKey: key } = web3;
  if (typeof key?.prototype?.toBase58 !== "function" || typeof web3.Connection !== "function") throw new TypeError("Expected @solana/web3.js 1.x");
  if (patched.has(key)) return active(web3);
  const undo = [];
  const put = (target, name, value) => {
    const old = Object.getOwnPropertyDescriptor(target, name);
    Object.defineProperty(target, name, { ...old, value });
    undo.push(() => Object.defineProperty(target, name, old));
  };
  const putAll = (list2) => {
    for (const [target, name, make] of list2) if (typeof target?.[name] === "function" && Object.hasOwn(target, name)) put(target, name, make(target[name]));
  };
  const copy = sharedBase58(key);
  if (copy) putAll(base582(copy));
  putAll([[key.prototype, "toBase58", textOf]]);
  putAll(messages(web3).map(([target, name, fast, sample]) => [target, name, (own) => checked(own, fast, sample)]));
  putAll(keys(web3));
  putAll(replies(web3, isSame));
  patched.set(key, { undo, base58: copy !== void 0 });
  (0, import_blood_pda.patch)(key);
  return active(web3);
}
function unpatch(web3 = WEB3) {
  const state = patched.get(web3.PublicKey);
  if (!state) return;
  state.undo.reverse().forEach((put) => put());
  patched.delete(web3.PublicKey);
  forget();
  (0, import_blood_pda.unpatch)(web3.PublicKey);
}
function active(web3 = WEB3) {
  const state = patched.get(web3.PublicKey);
  return {
    replies: state !== void 0,
    // big server replies
    transactions: state !== void 0,
    // building, writing and reading them
    signing: state !== void 0 && available,
    // keys, signing and signature checks: Node and Bun
    addresses: (0, import_blood_pda.active)(web3.PublicKey),
    // program and token addresses
    base58: state !== void 0 && state.base58 && (0, import_blood583.engine)() === "wasm"
    // new PublicKey(text)
  };
}
patch();
