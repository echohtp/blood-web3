// Building, writing and reading transactions. Every function here handles the usual case and returns undefined for
// anything else (odd types, bad input, too long), which sends the call to the function web3.js came with.
import { encode, decode } from 'blood58';
import { isNoted, isSameKey, keyMaker, noteOf, numberCopier, shortId, writeKey } from './bytes.js';

const PACKET = 1232; // Solana's size limit for a transaction

const isByte = (value) => Number.isInteger(value) && value >= 0 && value < 256;

/** Writes Solana's wire format into a packet. `failed` is set when something does not fit. */
class Writer {
  bytes = new Uint8Array(PACKET);

  at = 0;

  failed = false;

  byte(value) {
    if (!isByte(value) || this.at >= PACKET) this.failed = true;
    else this.bytes[this.at++] = value;
  }

  length(value) {
    let rest = value;
    while (rest > 0x7f) {
      this.byte((rest & 0x7f) | 0x80);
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
  text(address) {
    const bytes = decode(address);
    if (bytes.length !== 32) this.failed = true;
    else this.many(bytes);
  }

  key(key) {
    if (this.at + 32 > PACKET || !writeKey(key, this.bytes, this.at)) this.failed = true;
    else this.at += 32;
  }
}

/** Reads the same format. `failed` is set at the end of the data. */
class Reader {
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
      value |= (byte & 0x7f) << shift;
      if (byte < 0x80) return value;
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
}

/** Every account an instruction list uses, once, in order of appearance. Undefined if an instruction is unusual. */
function accountsOf(instructions, payerKey) {
  if (!Array.isArray(instructions)) return undefined;
  const accounts = [];
  const byId = new Map(); // short id: the last account with it, which knows the one before
  const add = (key) => {
    const id = shortId(key);
    const last = byId.get(id);
    for (let account = last; account !== undefined; account = account.before) if (isSameKey(account.key, key)) return account;
    const account = { key, isSigner: false, isWritable: false, isInvoked: false, index: -1, before: last };
    byId.set(id, account);
    accounts.push(account);
    return account;
  };
  const payer = add(payerKey);
  payer.isSigner = true;
  payer.isWritable = true;
  const used = [];
  for (const { programId, keys } of instructions) {
    if (!Array.isArray(keys) || keys.includes(undefined)) return undefined; // map() skips holes
    const program = add(programId);
    program.isInvoked = true;
    const list = keys.map(({ pubkey, isSigner, isWritable }) => {
      const account = add(pubkey);
      if (isSigner) account.isSigner = true;
      if (isWritable) account.isWritable = true;
      return account;
    });
    used.push({ program, list });
  }
  return accounts.length > 256 ? undefined : { accounts, used };
}

const indexes = new WeakMap(); // address list of a lookup table: { the short ids in it, short id to positions }

/** Where each address of a lookup table is. Made once per table, and again if an address in it was replaced. */
function placesOf(addresses) {
  const known = indexes.get(addresses);
  if (known !== undefined && known.ids.length === addresses.length) {
    let i = 0;
    while (i < addresses.length && shortId(addresses[i]) === known.ids[i]) i++;
    if (i === addresses.length) return known.places;
  }
  const places = new Map();
  const ids = [];
  for (let i = 0; i < addresses.length; i++) {
    const id = shortId(addresses[i]);
    const same = places.get(id);
    if (same === undefined) places.set(id, [i]); else same.push(i);
    ids.push(id);
  }
  indexes.set(addresses, { ids, places });
  return places;
}

/** Moves the accounts a lookup table holds out of `accounts` and into `found`. */
function lookUp(table, accounts, found, isWritable) {
  const { addresses } = table.state;
  if (!Array.isArray(addresses)) return undefined;
  const places = placesOf(addresses);
  const positions = [];
  for (let i = 0; i < accounts.length; i++) {
    const account = accounts[i];
    if (account === undefined || account.isSigner || account.isInvoked || account.isWritable !== isWritable) continue;
    const index = places.get(shortId(account.key))?.find((place) => isSameKey(addresses[place], account.key));
    if (index === undefined) continue;
    if (index > 255) return undefined;
    positions.push(index);
    found.push(account);
    accounts[i] = undefined;
  }
  return positions;
}

/** Signers first, then writable accounts. Sets each account's index and returns the message header. */
function arrange(accounts) {
  const groups = [[], [], [], []];
  for (const account of accounts) if (account !== undefined) groups[(account.isSigner ? 0 : 2) + (account.isWritable ? 0 : 1)].push(account);
  const ordered = groups.flat();
  ordered.forEach((account, i) => { account.index = i; });
  return {
    ordered,
    header: { numRequiredSignatures: groups[0].length + groups[1].length, numReadonlySignedAccounts: groups[1].length, numReadonlyUnsignedAccounts: groups[3].length },
  };
}

let order; // compares addresses the way web3.js does, without setting up a new comparison for every pair

const RANKS = new Uint8Array(128); // digits, then letters without regard to case
for (const [i, letters] of [...'0123456789', ...Array.from({ length: 26 }, (_, n) => String.fromCharCode(97 + n))].entries()) for (const letter of [letters, letters.toUpperCase()]) RANKS[letter.charCodeAt(0)] = i;
/** The first ten letters of an address as one number. Two addresses with different numbers sort the same way as the numbers. */
function rankOf(address) {
  let rank = 0;
  for (let i = 0; i < 10; i++) rank = rank * 36 + RANKS[address.charCodeAt(i)];
  return rank;
}

const compiled = new WeakMap(); // Transaction: { message, json, and what they were made from }

/** Notes everything in a transaction that decides its message. */
function inputsOf(recentBlockhash, feePayer, instructions) {
  const notes = new Map(); // most keys are there several times
  const note = (key) => {
    let made = notes.get(key);
    if (made === undefined) notes.set(key, made = noteOf(key));
    return made;
  };
  const list = [recentBlockhash, note(feePayer)];
  for (const { programId, keys, data } of instructions) {
    list.push(note(programId), keys.length, new Uint8Array(data));
    for (const { pubkey, isSigner, isWritable } of keys) list.push(note(pubkey), isSigner, isWritable);
  }
  return list;
}

function isSameData(a, b) {
  if (!(b instanceof Uint8Array) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Is everything still as it was noted? */
function isUnchanged(list, recentBlockhash, feePayer, instructions) {
  if (list[0] !== recentBlockhash || !isNoted(list[1], feePayer)) return false;
  let at = 2;
  for (const { programId, keys, data } of instructions) {
    if (at >= list.length || !isNoted(list[at], programId) || list[at + 1] !== keys.length || !isSameData(list[at + 2], data)) return false;
    at += 3;
    for (const { pubkey, isSigner, isWritable } of keys) {
      if (!isNoted(list[at], pubkey) || list[at + 1] !== isSigner || list[at + 2] !== isWritable) return false;
      at += 3;
    }
  }
  return at === list.length;
}

/** The replacements, as [object, name, fast function, sample call]. */
export function messages({ AddressLookupTableAccount, PublicKey, Message, MessageV0, MessageV1, VersionedMessage, Transaction, TransactionInstruction, VersionedTransaction }) {
  const { constructor: Buffer } = new PublicKey(new Uint8Array(32)).toBuffer(); // web3.js's own Buffer, also in browsers
  const keyFrom = keyMaker(PublicKey);
  const numberOf = numberCopier(PublicKey);

  function compileV0({ payerKey, instructions, recentBlockhash, addressLookupTableAccounts }) {
    if (addressLookupTableAccounts && !Array.isArray(addressLookupTableAccounts)) return undefined; // a list that can only be read once
    const found = accountsOf(instructions, payerKey);
    if (found === undefined) return undefined;
    const { accounts, used } = found;
    const writable = [];
    const readonly = [];
    const addressTableLookups = [];
    for (const table of addressLookupTableAccounts || []) {
      const writableIndexes = lookUp(table, accounts, writable, true);
      const readonlyIndexes = lookUp(table, accounts, readonly, false);
      if (writableIndexes === undefined || readonlyIndexes === undefined) return undefined;
      if (writableIndexes.length + readonlyIndexes.length > 0) addressTableLookups.push({ accountKey: table.key, writableIndexes, readonlyIndexes });
    }
    const { ordered, header } = arrange(accounts);
    let next = ordered.length;
    for (const account of writable) account.index = next++;
    for (const account of readonly) account.index = next++;
    return new MessageV0({
      header,
      staticAccountKeys: ordered.map(({ key }) => new PublicKey(numberOf(key))),
      recentBlockhash,
      compiledInstructions: used.map(({ program, list }, i) => ({
        programIdIndex: program.index, accountKeyIndexes: list.map(({ index }) => index), data: instructions[i].data,
      })),
      addressTableLookups,
    });
  }

  function compileLegacy({ payerKey, instructions, recentBlockhash }) {
    const found = accountsOf(instructions, payerKey);
    if (found === undefined || instructions.some(({ data }) => !(data instanceof Uint8Array))) return undefined;
    const { ordered, header } = arrange(found.accounts);
    return new Message({
      header,
      accountKeys: ordered.map(({ key }) => numberOf(key)), // Message makes keys of them
      recentBlockhash,
      instructions: found.used.map(({ program, list }, i) => ({
        programIdIndex: program.index, accounts: list.map(({ index }) => index), data: encode(instructions[i].data),
      })),
    });
  }

  /** A message that shares nothing with `parts`, which stay here for the next call. */
  const messageFrom = ({ header, accountKeys, recentBlockhash, instructions }) => new Message({
    header: { ...header },
    accountKeys: accountKeys.map(numberOf),
    recentBlockhash,
    instructions: instructions.map(({ programIdIndex, accounts, data }) => ({ programIdIndex, accounts: accounts.slice(), data })),
  });

  /** Transaction.compileMessage: the older format, with its accounts sorted by address. */
  function compileTransaction() {
    if (this.signatures.includes(undefined)) return undefined; // some() skips holes
    const known = compiled.get(this);
    if (this._message) { // it was read from bytes: that message counts for as long as nothing changes
      if (known?.message === this._message && known.json === this._json && !this.nonceInfo && this.feePayer && isUnchanged(known.inputs, this.recentBlockhash, this.feePayer, this.instructions)
        && known.signers.length === this.signatures.length && known.signers.every((note, i) => isNoted(note, this.signatures[i].publicKey))) return this._message;
      if (JSON.stringify(this.toJSON()) === JSON.stringify(this._json)) return this._message;
    }
    let { recentBlockhash, instructions } = this;
    if (this.nonceInfo) {
      const { nonce, nonceInstruction } = this.nonceInfo;
      recentBlockhash = nonce;
      if (instructions[0] != nonceInstruction) instructions = [nonceInstruction, ...instructions]; // eslint-disable-line eqeqeq
    }
    const feePayer = this.feePayer || this.signatures[0]?.publicKey;
    if (!recentBlockhash || !feePayer || instructions.length === 0) return undefined;
    if (known !== undefined && known.json === undefined && isUnchanged(known.inputs, recentBlockhash, feePayer, instructions)) { // sign() and serialize() both ask
      const { header, accountKeys } = known.message;
      if (this.signatures.some(({ publicKey }) => accountKeys.findIndex((key) => isSameKey(key, publicKey)) >>> 0 >= header.numRequiredSignatures)) return undefined;
      return messageFrom(known.message);
    }
    const accounts = new Map();
    const programs = [];
    const used = [];
    for (const { programId, keys, data } of instructions) {
      if (programId === undefined || !Array.isArray(keys) || !(data instanceof Uint8Array)) return undefined;
      const list = [];
      for (const meta of keys) {
        const { pubkey, isSigner, isWritable } = meta;
        if (typeof isSigner !== 'boolean' || typeof isWritable !== 'boolean') return undefined;
        if (Object.getPrototypeOf(meta) !== Object.prototype && !['pubkey', 'isSigner', 'isWritable'].every((name) => Object.hasOwn(meta, name))) return undefined; // web3.js copies own fields only
        const address = pubkey.toBase58();
        let account = accounts.get(address);
        if (account === undefined) accounts.set(address, account = { key: pubkey, address, rank: rankOf(address), isSigner, isWritable, index: -1 });
        else {
          account.isWritable ||= isWritable;
          account.isSigner ||= isSigner;
        }
        list.push(account);
      }
      const address = programId.toBase58();
      programs.push([address, programId]);
      used.push({ address, list, data });
    }
    for (const [address, key] of programs) if (!accounts.has(address)) accounts.set(address, { key, address, rank: rankOf(address), isSigner: false, isWritable: false, index: -1 });

    order ??= new Intl.Collator('en', { localeMatcher: 'best fit', usage: 'sort', sensitivity: 'variant', ignorePunctuation: false, numeric: false, caseFirst: 'lower' }).compare;
    const payerAddress = feePayer.toBase58();
    const payer = accounts.get(payerAddress) ?? { key: feePayer, address: payerAddress, index: -1 };
    accounts.delete(payerAddress);
    payer.isSigner = true;
    payer.isWritable = true;
    const sorted = [...accounts.values()].sort((x, y) => {
      if (x.isSigner !== y.isSigner) return x.isSigner ? -1 : 1;
      if (x.isWritable !== y.isWritable) return x.isWritable ? -1 : 1;
      return x.rank - y.rank || order(x.address, y.address);
    });
    accounts.set(payerAddress, payer);
    // A signature from someone who does not have to sign gets a warning or an error: that is up to web3.js.
    if (this.signatures.some(({ publicKey }) => !accounts.get(publicKey.toBase58())?.isSigner)) return undefined;
    const { ordered, header } = arrange([payer, ...sorted]);
    const message = {
      header,
      accountKeys: ordered.map(({ key }) => numberOf(key)),
      recentBlockhash,
      instructions: used.map(({ address, list, data }) => ({
        programIdIndex: accounts.get(address).index, accounts: list.map(({ index }) => index), data: encode(data),
      })),
    };
    compiled.set(this, { message, json: undefined, inputs: inputsOf(recentBlockhash, feePayer, instructions) });
    return messageFrom(message);
  }

  /** All keys in these bytes, from `start` on. */
  function keysIn(bytes, start) {
    const keys = [];
    for (let at = start; at < bytes.length; at += 32) keys.push(keyFrom(bytes, at));
    return keys;
  }

  function writeHeader(to, { numRequiredSignatures, numReadonlySignedAccounts, numReadonlyUnsignedAccounts }, keys, recentBlockhash) {
    if (!Array.isArray(keys)) to.failed = true;
    to.byte(numRequiredSignatures);
    to.byte(numReadonlySignedAccounts);
    to.byte(numReadonlyUnsignedAccounts);
    to.length(keys.length);
    for (const key of keys) to.key(key);
    to.text(recentBlockhash);
  }

  function writeV0() {
    if (!Array.isArray(this.compiledInstructions) || !Array.isArray(this.addressTableLookups)) return undefined;
    const to = new Writer();
    to.byte(0x80);
    writeHeader(to, this.header, this.staticAccountKeys, this.recentBlockhash);
    to.length(this.compiledInstructions.length);
    for (const { programIdIndex, accountKeyIndexes, data } of this.compiledInstructions) {
      if (!(data instanceof Uint8Array)) return undefined;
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
    return to.failed ? undefined : to.bytes.slice(0, to.at);
  }

  function writeLegacy() {
    if (!Array.isArray(this.instructions)) return undefined;
    const to = new Writer();
    writeHeader(to, this.header, this.accountKeys, this.recentBlockhash);
    to.length(this.instructions.length);
    for (const { programIdIndex, accounts, data } of this.instructions) {
      to.byte(programIdIndex);
      to.list(accounts);
      to.list(decode(data));
    }
    if (to.failed) return undefined;
    const bytes = Buffer.alloc(2048); // the size web3.js uses
    bytes.set(to.bytes.subarray(0, to.at));
    return bytes.slice(0, to.at);
  }

  function writeVersioned() {
    const message = this.message.serialize();
    const count = this.signatures.length;
    if (count > 127 || this.signatures.includes(undefined) || this.signatures.some((signature) => !(signature instanceof Uint8Array) || signature.length !== 64)) return undefined;
    const bytes = new Uint8Array(1 + count * 64 + message.length);
    if (bytes.length > 2048 || message[0] === 0x81) return undefined; // version 1 puts its signatures last
    bytes[0] = count;
    this.signatures.forEach((signature, i) => bytes.set(signature, 1 + i * 64));
    bytes.set(message, 1 + count * 64);
    return bytes;
  }

  function readHeader(from) {
    const header = { numRequiredSignatures: from.byte(), numReadonlySignedAccounts: from.byte(), numReadonlyUnsignedAccounts: from.byte() };
    const count = from.length();
    const keys = from.view(count * 32);
    const recentBlockhash = from.view(32);
    return from.failed ? undefined : { header, keys: keysIn(keys, 0), recentBlockhash: encode(recentBlockhash) };
  }

  function readV0(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes[0] !== 0x80) return undefined;
    const from = new Reader(bytes);
    from.byte();
    const start = readHeader(from);
    if (start === undefined) return undefined;
    const compiledInstructions = [];
    for (let left = from.length(); left > 0 && !from.failed; left--) {
      compiledInstructions.push({ programIdIndex: from.byte(), accountKeyIndexes: from.list(), data: new Uint8Array(from.view(from.length())) });
    }
    const addressTableLookups = [];
    for (let left = from.length(); left > 0 && !from.failed; left--) {
      const key = from.view(32);
      if (from.failed) return undefined;
      addressTableLookups.push({ accountKey: keyFrom(key, 0), writableIndexes: from.list(), readonlyIndexes: from.list() });
    }
    if (from.failed) return undefined;
    return new MessageV0({ header: start.header, staticAccountKeys: start.keys, recentBlockhash: start.recentBlockhash, compiledInstructions, addressTableLookups });
  }

  /** Version 1: settings up front, then all accounts, then all instruction sizes, then their contents. */
  function readV1(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes[0] !== 0x81) return undefined;
    const from = new Reader(bytes);
    from.byte();
    const header = { numRequiredSignatures: from.byte(), numReadonlySignedAccounts: from.byte(), numReadonlyUnsignedAccounts: from.byte() };
    const settings = from.four();
    const recentBlockhash = from.view(32);
    const instructionCount = from.byte();
    const keys = from.view(from.byte() * 32);
    if (from.failed || settings > 0b11111 || (settings & 0b11) === 1 || (settings & 0b11) === 2) return undefined;
    const transactionConfig = { computeUnitLimit: null, heapSize: null, loadedAccountsDataSizeLimit: null, priorityFee: null };
    if (settings & 0b11) transactionConfig.priorityFee = from.four() + from.four() * 2 ** 32;
    if (settings & 0b100) transactionConfig.computeUnitLimit = from.four();
    if (settings & 0b1000) transactionConfig.loadedAccountsDataSizeLimit = from.four();
    if (settings & 0b10000) transactionConfig.heapSize = from.four();
    const sizes = [];
    for (let left = instructionCount; left > 0 && !from.failed; left--) sizes.push([from.byte(), from.byte(), from.byte() + from.byte() * 256]);
    const compiledInstructions = sizes.map(([programIdIndex, accounts, data]) => ({
      programIdIndex, accountKeyIndexes: Array.from(from.view(accounts)), data: new Uint8Array(from.view(data)),
    }));
    if (from.failed || from.at !== bytes.length || transactionConfig.priorityFee > Number.MAX_SAFE_INTEGER) return undefined;
    return new MessageV1({ header, staticAccountKeys: keysIn(keys, 0), recentBlockhash: encode(recentBlockhash), compiledInstructions, transactionConfig });
  }

  function readLegacy(source) {
    const bytes = Array.isArray(source) && source.every(isByte) ? Uint8Array.from(source) : source;
    if (!(bytes instanceof Uint8Array) || bytes[0] > 0x7f) return undefined;
    const from = new Reader(bytes);
    const start = readHeader(from);
    if (start === undefined) return undefined;
    const instructions = [];
    for (let left = from.length(); left > 0 && !from.failed; left--) {
      instructions.push({ programIdIndex: from.byte(), accounts: from.list(), data: encode(from.view(from.length())) });
    }
    if (from.failed) return undefined;
    return new Message({ header: start.header, recentBlockhash: start.recentBlockhash, accountKeys: start.keys, instructions });
  }

  /** The signatures at the start of a transaction, and what follows them. */
  function readSignatures(bytes) {
    const count = bytes instanceof Uint8Array ? bytes[0] : 128;
    if (!(count < 128) || bytes.length <= 1 + count * 64) return undefined;
    const signatures = Array.from({ length: count }, (_, i) => bytes.subarray(1 + i * 64, 65 + i * 64));
    return { signatures, rest: bytes.subarray(1 + count * 64) };
  }

  function readVersioned(bytes) {
    const start = readSignatures(bytes);
    if (start === undefined) return undefined;
    return new VersionedTransaction(VersionedMessage.deserialize(start.rest), start.signatures.map((signature) => new Uint8Array(signature)));
  }

  function readTransaction(bytes) {
    const start = readSignatures(bytes);
    if (start === undefined) return undefined;
    const message = Message.from(start.rest);
    const { accountKeys, header } = message;
    const count = start.signatures.length;
    const has = (index) => index < accountKeys.length;
    if (count !== header.numRequiredSignatures || count === 0 || !has(count - 1)) return undefined;
    if (new Set(accountKeys.map((key) => key.toBase58())).size !== accountKeys.length) return undefined;
    if (!message.instructions.every(({ programIdIndex, accounts }) => has(programIdIndex) && accounts.every(has))) return undefined;
    const transaction = new Transaction();
    transaction.recentBlockhash = message.recentBlockhash;
    [transaction.feePayer] = accountKeys;
    transaction.signatures = start.signatures.map((signature, i) => ({
      signature: signature.every((byte) => byte === 0) ? null : Buffer.from(signature), publicKey: accountKeys[i],
    }));
    transaction.instructions = message.instructions.map(({ programIdIndex, accounts, data }) => new TransactionInstruction({
      keys: accounts.map((index) => ({ pubkey: accountKeys[index], isSigner: index < count, isWritable: message.isAccountWritable(index) })),
      programId: accountKeys[programIdIndex],
      data: Buffer.from(decode(data)),
    }));
    transaction._message = message;
    transaction._json = transaction.toJSON();
    compiled.set(transaction, { message, json: transaction._json, signers: accountKeys.slice(0, count).map(noteOf), inputs: inputsOf(message.recentBlockhash, accountKeys[0], transaction.instructions) });
    return transaction;
  }

  /** The contents of a lookup table account. */
  function readTable(data) {
    if (!(data instanceof Uint8Array) || data.length < 56 || data.length % 32 !== 24 || data[21] > 1) return undefined;
    const view = new DataView(data.buffer, data.byteOffset, data.length);
    if (!(data.buffer instanceof ArrayBuffer) || view.getUint32(0, true) !== 1) return undefined;
    return {
      deactivationSlot: view.getBigUint64(4, true),
      lastExtendedSlot: view.getUint32(12, true) + view.getUint32(16, true) * 2 ** 32,
      lastExtendedSlotStartIndex: data[20],
      authority: data[21] === 1 ? keyFrom(data, 22) : undefined,
      addresses: keysIn(data, 56),
    };
  }

  // A made-up transaction for the self-check: enough accounts to show every sorting rule, and no more. web3.js sets up a new
  // comparison for every pair it sorts, and an app waits for that once.
  const key = (n) => new PublicKey(Uint8Array.from({ length: 32 }, (_, i) => (n * 167 + i * i * 31 + n * i * 13 + 7) & 0xff));
  const meta = (n, isSigner, isWritable) => ({ pubkey: key(n), isSigner, isWritable });
  const sample = () => {
    const instructions = [0, 1, 2].map((n) => new TransactionInstruction({
      programId: key(40 + (n >> 1)),
      keys: Array.from({ length: 5 }, (_, i) => meta((n * 7 + i) % 12, [3, 4, 9, 10].includes((n * 7 + i) % 12), (i * 5 + n) % 3 === 0)),
      data: Buffer.from(Array.from({ length: 5 + n * 20 }, (_, i) => (i * 37 + n) & 0xff)),
    }));
    return { payerKey: key(30), recentBlockhash: key(31).toBase58(), instructions };
  };
  const tables = () => [1, 2].map((n) => ({ key: key(50 + n), state: { addresses: Array.from({ length: 12 }, (_, i) => key(i * 2 + n * 3)) } }));
  const legacy = () => {
    const { payerKey, recentBlockhash, instructions } = sample();
    const transaction = new Transaction();
    transaction.feePayer = payerKey;
    transaction.recentBlockhash = recentBlockhash;
    transaction.instructions = instructions;
    return transaction;
  };
  const withSignatures = (message, count) => {
    const bytes = new Uint8Array(1 + count * 64 + message.length).fill(9, 65);
    bytes[0] = count;
    bytes.set(message, 1 + count * 64);
    return bytes;
  };
  const v0 = () => compileV0({ ...sample(), addressLookupTableAccounts: tables() });
  const old = () => compileLegacy(sample());
  const v1 = () => { // web3.js reads version 1 but does not write it
    const keys = Array.from({ length: 5 }, (_, i) => [...key(i).toBytes()]);
    const instructions = [[4, [0, 1, 2], [7, 8]], [3, [], []], [4, [2, 3], Array(300).fill(5)]];
    return Uint8Array.from([
      0x81, 2, 1, 1, 0b11111, 0, 0, 0, ...key(31).toBytes(), instructions.length, keys.length, ...keys.flat(),
      1, 2, 3, 4, 5, 6, 0, 0, 1, 0, 0, 128, 9, 8, 7, 0, 0, 0, 4, 0,
      ...instructions.flatMap(([program, accounts, data]) => [program, accounts.length, data.length & 255, data.length >> 8]),
      ...instructions.flatMap(([, accounts, data]) => [...accounts, ...data]),
    ]);
  };

  return [
    [MessageV0, 'compile', compileV0, () => [MessageV0, [{ ...sample(), addressLookupTableAccounts: tables() }]]],
    [MessageV0.prototype, 'serialize', writeV0, () => [v0(), []]],
    [MessageV0, 'deserialize', readV0, () => [MessageV0, [writeV0.call(v0())]]],
    [AddressLookupTableAccount, 'deserialize', readTable, () => [AddressLookupTableAccount, [Uint8Array.from({ length: 56 + 96 }, (_, i) => [1, 0, 0, 0][i] ?? (i === 21 ? 1 : (i * 29 + 5) & 0xff))]]],
    ...(typeof MessageV1 === 'function' ? [[MessageV1, 'deserialize', readV1, () => [MessageV1, [v1()]]]] : []),
    [Message, 'compile', compileLegacy, () => [Message, [sample()]]],
    [Message.prototype, 'serialize', writeLegacy, () => [old(), []]],
    [Message, 'from', readLegacy, () => [Message, [writeLegacy.call(old())]]],
    [Transaction.prototype, 'compileMessage', compileTransaction, () => [legacy(), []]],
    [Transaction, 'from', readTransaction, () => [Transaction, [withSignatures(writeLegacy.call(old()), 5)]]],
    [VersionedTransaction.prototype, 'serialize', writeVersioned, () => [new VersionedTransaction(v0()), []]],
    [VersionedTransaction, 'deserialize', readVersioned, () => [VersionedTransaction, [withSignatures(writeV0.call(v0()), 5)]]],
  ];
}
