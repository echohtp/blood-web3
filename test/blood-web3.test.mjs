// Compares web3.js with blood-web3 against a second, untouched copy of web3.js. WEB3=path tests another version.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const path = process.env.WEB3 ?? require.resolve('@solana/web3.js');
const load = () => { delete require.cache[path]; return require(path); };
const bs58Path = createRequire(path).resolve('bs58');
const plain = load();
delete require.cache[bs58Path]; // the untouched copy keeps an untouched bs58
const web3 = load();
const plainBs58 = (() => { const now = require.cache[bs58Path]; delete require.cache[bs58Path]; const own = require(bs58Path); require.cache[bs58Path] = now; return own; })();
const { patch, unpatch, active, check, forget } = await import('../dist/index.js');
const main = await import('@solana/web3.js');
const parts = patch(web3);

// Random numbers that are the same on every run. SEED=number gives others.
let state = Number(process.env.SEED ?? 7);
const random = (below) => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return Math.floor((state / 2 ** 32) * below); };
const bytes = (size) => Uint8Array.from({ length: size }, () => random(256));
const pick = (list) => list[random(list.length)];

/** A value without its classes, so that results of both copies can be compared. Bytes keep their kind. */
function flat(value) {
  if (typeof value === 'function') return 'function';
  if (typeof value !== 'object' || value === null) return value;
  if (Buffer.isBuffer(value)) return `Buffer ${value.toString('hex')}`;
  if (value instanceof Uint8Array) return `Uint8Array ${Buffer.from(value).toString('hex')}`;
  if (value._bn) return `${value.constructor.name} ${Buffer.from(value.toBytes()).toString('hex')}`;
  if (value instanceof Error) return `${value.constructor.name}: ${value.message}`;
  if (Array.isArray(value)) return value.map(flat);
  if (value instanceof Map) return ['Map', ...[...value].map(flat)];
  return [value.constructor?.name, Object.fromEntries(Object.entries(value).map(([k, v]) => [k, flat(v)]))];
}
const outcome = (job) => { try { return flat(job()); } catch (e) { return `threw ${flat(e)}`; } };
const outcomeAsync = async (job) => { try { return flat(await job()); } catch (e) { return `threw ${flat(e)}`; } };
/** Same result, or the same error, from both copies. */
const same = (job, note) => { const [a, b] = [outcome(() => job(web3)), outcome(() => job(plain))]; assert.deepEqual(a, b, note); return a; };

test('all parts are on, and the other copy is untouched', () => {
  assert.notEqual(web3.PublicKey, plain.PublicKey);
  assert.deepEqual(parts, { replies: true, transactions: true, signing: true, addresses: true, base58: bs58Path === require.resolve('bs58') });
  assert.deepEqual(Object.values(active(plain)), [false, false, false, false, false]);
  assert.deepEqual(Object.values(active()), [true, true, true, true, true]);
  assert.equal(typeof main.PublicKey, 'function');
});

test('addresses: 3,000 random ones, zeros in front, bad text', () => {
  for (let i = 0; i < 3000; i++) {
    const raw = bytes(32).fill(0, 0, i % 5 === 0 ? random(33) : 0);
    const text = same((w) => new w.PublicKey(raw).toBase58());
    assert.equal(text, plainBs58.encode(raw));
    same((w) => { const k = new w.PublicKey(text); return [k, k.toBase58(), String(k), JSON.stringify(k), k.toBase58()]; });
  }
  for (const bad of ['', '0', 'l'.repeat(40), '1'.repeat(31), '1'.repeat(33), 'z'.repeat(44), 'z'.repeat(45), ' '.repeat(35), 'é'.repeat(35), null, undefined, 5, {}, bytes(33), bytes(31), [1, 2]]) {
    same((w) => new w.PublicKey(bad).toBase58(), String(bad));
  }
});

const HASH = plainBs58.encode(bytes(32));
const pool = Array.from({ length: 60 }, () => bytes(32));
const spec = () => ({
  payer: random(60), hash: HASH,
  instructions: Array.from({ length: 1 + random(5) }, () => ({ program: random(60), keys: Array.from({ length: random(14) }, () => [random(60), random(6) === 0, random(2) === 0]), data: bytes(random(90)) })),
  tables: Array.from({ length: random(4) }, () => [random(60), Array.from({ length: random(50) }, () => random(60))]),
});
const make = (w, { payer, hash, instructions, tables }) => {
  const key = (n) => new w.PublicKey(pool[n]);
  return {
    payerKey: key(payer), recentBlockhash: hash,
    instructions: instructions.map(({ program, keys, data }) => new w.TransactionInstruction({ programId: key(program), keys: keys.map(([n, isSigner, isWritable]) => ({ pubkey: key(n), isSigner, isWritable })), data: Buffer.from(data) })),
    addressLookupTableAccounts: tables.map(([n, list]) => ({ key: key(n), state: { addresses: list.map(key) } })),
  };
};

test('2,000 random transactions, both formats: build, write, read back', () => {
  for (let i = 0; i < 1000; i++) {
    const s = spec();
    const v0 = (w) => w.MessageV0.compile(make(w, s));
    same(v0);
    same((w) => new w.TransactionMessage({ ...make(w, s) }).compileToV0Message(make(w, s).addressLookupTableAccounts));
    const wire = outcome(() => new plain.VersionedTransaction(v0(plain)).serialize());
    same((w) => new w.VersionedTransaction(v0(w)).serialize());
    if (wire.startsWith('Uint8Array')) for (const kind of [Buffer, Uint8Array]) same((w) => w.VersionedTransaction.deserialize(kind.from(Buffer.from(wire.slice(11), 'hex'))));
    same((w) => w.Message.compile(make(w, s)));
    const old = (w) => {
      const { payerKey, recentBlockhash, instructions } = make(w, s);
      const transaction = new w.Transaction({ feePayer: payerKey, recentBlockhash });
      transaction.add(...instructions);
      return transaction;
    };
    same((w) => old(w).compileMessage());
    const bin = outcome(() => old(plain).serialize({ requireAllSignatures: false }));
    same((w) => old(w).serialize({ requireAllSignatures: false }));
    if (bin.startsWith('Buffer')) {
      const raw = Buffer.from(bin.slice(7), 'hex');
      same((w) => w.Transaction.from(raw));
      same((w) => w.Transaction.from([...raw]));
      same((w) => w.Transaction.from(raw).serialize({ requireAllSignatures: false }));
      same((w) => w.Transaction.from(raw).compileMessage());
      same((w) => { const t = w.Transaction.from(raw); t.recentBlockhash = plainBs58.encode(pool[1]); return t.compileMessage(); });
      same((w) => w.VersionedTransaction.deserialize(raw));
    }
  }
});

test('addresses that look alike: the same first letters, or the same last bytes', () => {
  const start = pool[2];
  const end = pool[3];
  const alike = Array.from({ length: 60 }, (_, i) => (i % 2 ? Uint8Array.from([...start.slice(0, 12 + (i % 19)), ...bytes(32)].slice(0, 32)) : Uint8Array.from([...bytes(32), ...end.slice(32 - 7 - (i % 23))].slice(-32))));
  const usual = pool.splice(0, 60, ...alike);
  try {
    for (let i = 0; i < 300; i++) {
      const s = spec();
      same((w) => w.MessageV0.compile(make(w, s)));
      same((w) => w.Message.compile(make(w, s)));
      same((w) => { const { payerKey, recentBlockhash, instructions } = make(w, s); return new w.Transaction({ feePayer: payerKey, recentBlockhash }).add(...instructions).compileMessage(); });
    }
  } finally {
    pool.splice(0, 60, ...usual);
  }
});

test('broken bytes: every cut and 4,000 random changes give the same result or error', () => {
  const s = { ...spec(), tables: [[1, [2, 3, 4, 5, 6, 7, 8, 9]]] };
  s.instructions.length = Math.min(s.instructions.length, 2); // short enough for web3.js
  const wires = [new plain.VersionedTransaction(plain.MessageV0.compile(make(plain, s))).serialize(), new plain.VersionedTransaction(plain.Message.compile(make(plain, s))).serialize()];
  const readers = [(w, b) => w.VersionedTransaction.deserialize(b), (w, b) => w.Transaction.from(b), (w, b) => w.MessageV0.deserialize(b), (w, b) => w.Message.from(b), (w, b) => w.VersionedMessage.deserialize(b)];
  for (const wire of wires) {
    for (let cut = 0; cut <= wire.length; cut += 1 + (cut > 200 ? 7 : 0)) for (const read of readers) same((w) => read(w, wire.slice(0, cut)));
    for (let i = 0; i < 400; i++) {
      const bad = wire.slice(random(2) * (1 + 64 * wire[0]));
      for (let n = random(4); n >= 0; n--) bad[random(Math.min(bad.length, pick([5, 80, 2000])))] = random(256);
      for (const read of readers) same((w) => read(w, bad));
    }
  }
});

/** A version 1 transaction. web3.js reads these but does not write them. */
function versionOne() {
  const [count, settings] = [1 + random(12), pick([0, 3, 4, 8, 16, 7, 31])];
  const parts = Array.from({ length: random(5) }, () => [random(count), Array.from({ length: random(9) }, () => random(count)), [...bytes(random(4) ? random(40) : 300)]]);
  const setting = (bit, size) => (settings & bit ? [...bytes(size - 2), 0, 0] : []);
  const message = [
    0x81, 1, 0, 1, settings, 0, 0, 0, ...pool[1], parts.length, count, ...pool.slice(0, count).flatMap((k) => [...k]), ...setting(1, 8), ...setting(4, 4), ...setting(8, 4), ...setting(16, 4),
    ...parts.flatMap(([program, accounts, data]) => [program, accounts.length, data.length & 255, data.length >> 8]), ...parts.flatMap(([, accounts, data]) => [...accounts, ...data]),
  ];
  return Uint8Array.from([...message, ...bytes(64)]);
}

test('version 1 transactions: 500 random ones, every cut and 3,000 random changes', { skip: !plain.MessageV1 }, () => {
  const readers = [(w, b) => w.VersionedTransaction.deserialize(b), (w, b) => w.MessageV1.deserialize(b), (w, b) => w.VersionedMessage.deserialize(b), (w, b) => w.MessageV1.deserialize([...b])];
  let good = 0;
  for (let i = 0; i < 500; i++) {
    const wire = versionOne();
    if (!String(same((w) => readers[0](w, wire))).startsWith('threw')) good++;
    same((w) => readers[0](w, Buffer.from(wire)));
    for (const read of readers) same((w) => read(w, wire.slice(0, -64)));
  }
  assert.ok(good > 450, `${good} were readable`);
  const wire = versionOne();
  for (let cut = 0; cut <= wire.length; cut++) for (const read of readers) same((w) => read(w, wire.slice(0, cut)));
  for (let i = 0; i < 1000; i++) {
    const bad = versionOne().slice(0, random(2) ? undefined : -64);
    for (let n = random(3); n >= 0; n--) bad[random(Math.min(bad.length, pick([9, 45, 2000])))] = random(256);
    for (const read of readers.slice(0, 3)) same((w) => read(w, bad));
  }
});

test('unusual transactions: errors and warnings stay', () => {
  const key = (w, n) => new w.PublicKey(pool[n]);
  const transfer = (w) => w.SystemProgram.transfer({ fromPubkey: key(w, 1), toPubkey: key(w, 2), lamports: 5 });
  const cases = [
    (w) => new w.Transaction().compileMessage(),
    (w) => new w.Transaction().add(transfer(w)).compileMessage(),
    (w) => { const t = new w.Transaction().add(transfer(w)); t.recentBlockhash = HASH; return t.compileMessage(); },
    (w) => { const t = new w.Transaction({ feePayer: key(w, 1), recentBlockhash: HASH }); t.instructions.push({ keys: [], data: Buffer.alloc(0) }); return t.compileMessage(); },
    (w) => { const t = new w.Transaction({ feePayer: key(w, 1), recentBlockhash: HASH }).add(transfer(w)); t.signatures = [{ signature: null, publicKey: key(w, 9) }]; return t.compileMessage(); },
    (w) => { const t = new w.Transaction({ feePayer: key(w, 1), recentBlockhash: HASH }).add(transfer(w)); t.addSignature(key(w, 1), Buffer.alloc(64, 3)); return t.serialize(); },
    (w) => new w.Transaction({ feePayer: key(w, 1), recentBlockhash: HASH }).add(transfer(w)).serialize(),
    (w) => { const t = new w.Transaction({ feePayer: key(w, 3), nonceInfo: { nonce: HASH, nonceInstruction: w.SystemProgram.nonceAdvance({ noncePubkey: key(w, 4), authorizedPubkey: key(w, 5) }) } }).add(transfer(w)); return [t.compileMessage(), t.serializeMessage()]; },
    (w) => w.MessageV0.compile({ payerKey: key(w, 1), recentBlockhash: 'bad', instructions: [transfer(w)] }).serialize(),
    (w) => w.MessageV0.compile({ payerKey: key(w, 1), recentBlockhash: HASH, instructions: [] }),
    (w) => w.MessageV0.compile({ payerKey: key(w, 1), recentBlockhash: HASH, instructions: Array.from({ length: 30 }, () => new w.TransactionInstruction({ programId: key(w, 2), keys: Array.from({ length: 10 }, () => ({ pubkey: new w.PublicKey(bytes(32)), isSigner: false, isWritable: true })), data: Buffer.alloc(0) })) }) && 0,
    (w) => w.MessageV0.compile({ payerKey: key(w, 1), recentBlockhash: HASH, instructions: [new w.TransactionInstruction({ programId: key(w, 2), keys: [], data: Buffer.alloc(1300) })] }).serialize(),
    (w) => w.MessageV0.compile(),
    (w) => w.VersionedTransaction.deserialize('text'),
    (w) => w.Transaction.from(undefined),
  ];
  const { warn } = console;
  console.warn = () => {};
  try { for (const [i, job] of cases.entries()) same(job, `case ${i}`); } finally { console.warn = warn; }
});

test('keys and signatures', () => {
  for (let i = 0; i < 40; i++) {
    const seed = bytes(32);
    const full = same((w) => w.Keypair.fromSeed(seed));
    assert.match(JSON.stringify(full), /Uint8Array/);
    const { secretKey } = plain.Keypair.fromSeed(seed);
    same((w) => w.Keypair.fromSecretKey(secretKey));
    same((w) => w.Keypair.fromSecretKey(Buffer.from(secretKey)));
    const fresh = web3.Keypair.generate();
    assert.equal(plain.Keypair.fromSecretKey(fresh.secretKey).publicKey.toBase58(), fresh.publicKey.toBase58());
    const sign = (w, signers) => {
      const list = signers.map((s) => w.Keypair.fromSeed(s));
      const instructions = [new w.TransactionInstruction({ programId: new w.PublicKey(pool[3]), keys: list.map(({ publicKey }) => ({ pubkey: publicKey, isSigner: true, isWritable: false })), data: Buffer.from(seed) })];
      const v0 = new w.VersionedTransaction(w.MessageV0.compile({ payerKey: list[0].publicKey, recentBlockhash: HASH, instructions }));
      v0.sign(list);
      const old = new w.Transaction({ feePayer: list[0].publicKey, recentBlockhash: HASH }).add(...instructions);
      old.sign(...list);
      const part = new w.Transaction({ feePayer: list[0].publicKey, recentBlockhash: HASH }).add(...instructions);
      part.partialSign(list[0]);
      return [v0, v0.serialize(), old, old.serialize(), old.verifySignatures(), part, outcome(() => part.serialize()), part.serialize({ requireAllSignatures: false })];
    };
    same((w) => sign(w, [seed, bytes(0), ...[1, 2].map((n) => pool[n + i])].filter((s) => s.length)));
  }
  assert.equal(new Set(Array.from({ length: 200 }, () => web3.Keypair.generate().publicKey.toBase58())).size, 200);
  const good = plain.Keypair.fromSeed(pool[0]).secretKey;
  const wrong = good.slice(); wrong[40] ^= 1;
  for (const bad of [wrong, good.slice(1), new Uint8Array(0), [...good], 'x', undefined]) same((w) => w.Keypair.fromSecretKey(bad));
  same((w) => w.Keypair.fromSecretKey(wrong, { skipValidation: true }));
  for (const bad of [new Uint8Array(31), new Uint8Array(33), [...pool[0]], undefined]) same((w) => w.Keypair.fromSeed(bad));
  same((w) => new w.VersionedTransaction(w.MessageV0.compile({ payerKey: w.Keypair.fromSeed(pool[0]).publicKey, recentBlockhash: HASH, instructions: [] })).sign([w.Keypair.fromSeed(pool[1])]));
});

test('keys kept ready: a changed, wiped or mismatched key is noticed at once', () => {
  const transfer = (w, from) => new w.Transaction({ feePayer: from, recentBlockhash: HASH }).add(w.SystemProgram.transfer({ fromPubkey: from, toPubkey: new w.PublicKey(pool[9]), lamports: 5 }));
  const v0 = (w, from) => new w.VersionedTransaction(w.MessageV0.compile({ payerKey: from, recentBlockhash: HASH, instructions: transfer(w, from).instructions }));
  const both = (w, signer) => {
    const [old, now] = [transfer(w, signer.publicKey), v0(w, signer.publicKey)];
    old.sign(signer);
    now.sign([signer]);
    return [old.signatures, now.signatures, outcome(() => old.serialize()), outcome(() => old.verifySignatures())];
  };
  const other = plain.Keypair.fromSeed(pool[5]).secretKey;
  for (const change of [
    (signer) => signer.secretKey.set(other), // another key in the same array
    (signer) => signer.secretKey.fill(0),
    (signer) => { signer.secretKey[0] ^= 1; },
    (signer) => { signer.secretKey[40] ^= 1; }, // the public half, which signing does not use
    (signer) => { signer.secretKey = other; },
    (signer) => { signer.secretKey = other.slice(0, 32); },
    (signer) => { signer.publicKey = new signer.publicKey.constructor(pool[7]); },
  ]) {
    same((w) => {
      const pair = w.Keypair.fromSeed(pool[4]);
      const signer = { publicKey: pair.publicKey, secretKey: pair.secretKey };
      const first = [both(w, signer), both(w, signer)];
      change(signer);
      return [...first, outcome(() => both(w, signer)), outcome(() => both(w, signer))];
    });
  }
  same((w) => { const pair = w.Keypair.fromSeed(pool[4]); const first = both(w, pair); pair._keypair.secretKey.fill(3); return [first, both(w, pair)]; });
  same((w) => { const pair = w.Keypair.fromSeed(pool[4]); const first = both(w, pair); if (w === web3) forget(); return [first, both(w, pair)]; });
  same((w) => { const wrong = pool[4].length && Uint8Array.from([...pool[4], ...pool[6]]); const pair = w.Keypair.fromSecretKey(wrong, { skipValidation: true }); return [both(w, pair), both(w, pair)]; });
  // A signature made here is trusted only for the very same bytes.
  for (const change of [
    (t) => { t.signatures[0].signature[5] ^= 1; },
    (t) => { t.recentBlockhash = plainBs58.encode(pool[3]); },
    (t) => { t.instructions[0].data[4] ^= 1; },
    (t, w) => { t.signatures[0].publicKey = new w.PublicKey(pool[8]); },
    (t, w) => { t.feePayer = new w.PublicKey(pool[8]); },
    (t) => { t.signatures[0].signature = Buffer.from(t.signatures[0].signature); },
    (t) => { t.signatures[0].signature = null; },
    () => {},
  ]) {
    same((w) => {
      const pair = w.Keypair.fromSeed(pool[4]);
      const t = transfer(w, pair.publicKey);
      t.sign(pair);
      const before = t.serialize();
      change(t, w);
      return [before, outcome(() => t.verifySignatures()), outcome(() => t.serialize()), outcome(() => t.serialize({ requireAllSignatures: false }))];
    });
  }
});

test('signature checks agree on changed signatures and on odd points', () => {
  const p = 2n ** 255n - 19n;
  const little = (n) => Buffer.from(n.toString(16).padStart(64, '0'), 'hex').reverse();
  const points = [0n, 1n, p - 1n, p, p + 1n, 2n ** 255n - 1n].flatMap((y) => [little(y), little(y + 2n ** 255n)]);
  points.push(Buffer.from('26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc05', 'hex'), Buffer.from('c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a', 'hex'));
  const check = (w, signature, publicKey, message) => {
    const t = new w.Transaction();
    t.signatures = [{ signature, publicKey: new w.PublicKey(publicKey) }];
    return t._getMessageSignednessErrors ? t._getMessageSignednessErrors(message, true) : t._verifySignatures(message, true);
  };
  for (const a of points) for (const r of points) for (const s of [0n, 1n]) same((w) => check(w, Buffer.concat([r, little(s)]), a, Buffer.from('m')));
  const pair = plain.Keypair.fromSeed(pool[0]);
  const t = new plain.Transaction({ feePayer: pair.publicKey, recentBlockhash: HASH }).add(plain.SystemProgram.transfer({ fromPubkey: pair.publicKey, toPubkey: pair.publicKey, lamports: 1 }));
  t.sign(pair);
  const [{ signature }] = t.signatures;
  for (let i = 0; i < 70; i++) { const bad = Buffer.from(signature); if (i < 64) bad[i] ^= 1 << (i % 8); same((w) => check(w, bad, pair.publicKey.toBytes(), t.serializeMessage())); }
});

// Replies. Both copies read the same reply from a made-up server.
const connect = (w, answer) => new w.Connection('http://127.0.0.1:1', { fetch: async (_, { body }) => {
  const request = JSON.parse(body);
  const one = ({ id }) => { const made = answer(); return made && typeof made === 'object' && 'raw' in made ? made.raw : { jsonrpc: '2.0', id, result: made }; };
  return new Response(JSON.stringify(Array.isArray(request) ? request.map(one) : one(request)), { headers: { 'content-type': 'application/json' } });
} });
const sameReply = async (job, answer, note) => {
  const [a, b] = [await outcomeAsync(() => job(connect(web3, answer), web3)), await outcomeAsync(() => job(connect(plain, answer), plain))];
  assert.deepEqual(a, b, note);
  return a;
};
const text = (n) => plainBs58.encode(pool[n]);
const info = () => ({ data: [Buffer.from(bytes(random(200))).toString('base64'), 'base64'], executable: random(2) === 0, lamports: random(1e9), owner: text(random(60)), rentEpoch: 18446744073709552000, space: 5 });
const parsedInfo = () => ({ ...info(), data: { program: 'spl-token', parsed: { info: { mint: text(1) }, type: 'account' }, space: 165 } });
const context = (value) => ({ context: { slot: 5, apiVersion: '4.0.0' }, value });
const many = (one, n = 20) => Array.from({ length: n }, one);
const instruction = () => ({ accounts: [0, 1], data: plainBs58.encode(bytes(random(40))), programIdIndex: 1, stackHeight: null });
const amount = () => ({ accountIndex: 1, mint: text(2), owner: text(3), programId: text(4), uiTokenAmount: { amount: '5', decimals: 0, uiAmount: 5, uiAmountString: '5' } });
const metaOf = (inner) => ({ computeUnitsConsumed: 5, costUnits: 6, err: null, fee: 5000, innerInstructions: [{ index: 0, instructions: inner() }], loadedAddresses: { readonly: [text(5)], writable: [text(6)] }, logMessages: ['a', 'b'], postBalances: [1], postTokenBalances: [amount()], preBalances: [2], preTokenBalances: [], rewards: null, status: { Ok: null } });
const config = () => ({ computeUnitLimit: 5, heapSize: null, loadedAccountsDataSizeLimit: 9, priorityFee: 7 });
const entry = (version) => ({
  ...(version === undefined ? null : { version }), meta: metaOf(() => many(instruction, 2)),
  transaction: { signatures: ['sig'], message: { accountKeys: [text(1), text(2), text(3)], header: { numReadonlySignedAccounts: 0, numReadonlyUnsignedAccounts: 1, numRequiredSignatures: 1 }, instructions: many(instruction, 3), recentBlockhash: HASH, ...(version === 0 ? { addressTableLookups: [{ accountKey: text(7), readonlyIndexes: [1], writableIndexes: [2, 3] }] } : null), ...(version === 1 ? { transactionConfig: config() } : null) } },
});
const parsedInstructions = () => [{ parsed: { type: 'x' }, program: 'system', programId: text(8), stackHeight: null }, { accounts: [text(9), text(10)], data: '3Bxs', programId: text(11), stackHeight: 2 }];
const accountKeys = () => [{ pubkey: text(1), signer: true, source: 'transaction', writable: true }, { pubkey: text(2), signer: false, source: 'lookupTable', writable: false }];
const parsedEntry = (version) => ({ version, meta: metaOf(parsedInstructions), transaction: { signatures: ['sig'], message: { accountKeys: accountKeys(), instructions: parsedInstructions(), recentBlockhash: HASH, addressTableLookups: null, ...(version === 1 ? { transactionConfig: config() } : null) } } });
const blockOf = (transactions) => ({ blockHeight: 5, blockTime: 6, blockhash: HASH, parentSlot: 7, previousBlockhash: HASH, rewards: [{ commission: null, lamports: 5, postBalance: 6, pubkey: text(1), rewardType: 'Fee' }], transactions });
const id = (w, n) => new w.PublicKey(pool[n]);
const vote = () => ({ activatedStake: random(1e9), commission: 5, epochCredits: many((_, i) => [i, 2, 3], 5), epochVoteAccount: true, lastVote: 5, nodePubkey: text(random(60)), rootSlot: pick([5, null]), votePubkey: text(random(60)) });
const simulated = (w) => new w.VersionedTransaction(w.MessageV0.compile({ payerKey: id(w, 1), recentBlockhash: HASH, instructions: [w.SystemProgram.transfer({ fromPubkey: id(w, 1), toPubkey: id(w, 2), lamports: 5 })] }));
const calls = {
  getProgramAccounts: [(c, w) => c.getProgramAccounts(id(w, 1)), () => many(() => ({ pubkey: text(random(60)), account: info() }))],
  'getProgramAccounts, with context': [(c, w) => c.getProgramAccounts(id(w, 1), { withContext: true, filters: [{ dataSize: 5 }] }), () => context(many(() => ({ pubkey: text(random(60)), account: info() })))],
  getParsedProgramAccounts: [(c, w) => c.getParsedProgramAccounts(id(w, 1)), () => many(() => ({ pubkey: text(random(60)), account: pick([info, parsedInfo])() }))],
  getAccountInfo: [(c, w) => c.getAccountInfo(id(w, 1)), () => context(info())],
  getMultipleAccountsInfo: [(c, w) => c.getMultipleAccountsInfo([id(w, 1), id(w, 2)]), () => context(many(() => pick([info, () => null])()))],
  getMultipleParsedAccounts: [(c, w) => c.getMultipleParsedAccounts?.([id(w, 1)]), () => context(many(() => pick([info, parsedInfo, () => null])()))],
  getTokenAccountsByOwner: [(c, w) => c.getTokenAccountsByOwner(id(w, 1), { mint: id(w, 2) }), () => context(many(() => ({ pubkey: text(random(60)), account: info() })))],
  getParsedTokenAccountsByOwner: [(c, w) => c.getParsedTokenAccountsByOwner(id(w, 1), { programId: id(w, 2) }), () => context(many(() => ({ pubkey: text(random(60)), account: parsedInfo() })))],
  getSignaturesForAddress: [(c, w) => c.getSignaturesForAddress(id(w, 1), { limit: 5 }), () => many(() => ({ blockTime: pick([5, null]), confirmationStatus: 'finalized', err: pick([null, { InstructionError: [0, { Custom: 1 }] }, 'x']), memo: pick([null, 'm']), signature: 'sig', slot: 5 }))],
  getTransaction: [(c) => c.getTransaction('sig', { maxSupportedTransactionVersion: 0 }), () => ({ slot: 5, blockTime: 6, ...entry(pick([0, ...(plain.MessageV1 ? [1] : []), 'legacy', undefined])) })],
  getTransactions: [(c) => c.getTransactions(['sig', 'b'], { maxSupportedTransactionVersion: 0 }), () => ({ slot: 5, blockTime: 6, ...entry(0) })],
  getParsedTransaction: [(c) => c.getParsedTransaction('sig', { maxSupportedTransactionVersion: 0 }), () => ({ slot: 5, blockTime: 6, ...parsedEntry(0) })],
  getParsedTransactions: [(c) => c.getParsedTransactions(['sig', 'b'], { maxSupportedTransactionVersion: 0 }), () => ({ slot: 5, ...parsedEntry('legacy') })],
  getBlock: [(c) => c.getBlock(5, { maxSupportedTransactionVersion: 0 }), () => blockOf([entry(0), entry('legacy'), ...(plain.MessageV1 ? [entry(1)] : [])])],
  'getBlock, accounts': [(c) => c.getBlock(5, { maxSupportedTransactionVersion: 0, transactionDetails: 'accounts' }), () => blockOf([{ version: 0, meta: metaOf(() => [instruction()]), transaction: { accountKeys: accountKeys(), signatures: ['s'] } }])],
  'getBlock, none': [(c) => c.getBlock(5, { transactionDetails: 'none' }), () => ({ ...blockOf(), transactions: undefined })],
  getBlockSignatures: [(c) => c.getBlockSignatures(5), () => ({ blockhash: HASH, previousBlockhash: HASH, parentSlot: 4, signatures: many(() => 'sig'), blockTime: pick([null, 5]) })],
  getConfirmedBlockSignatures: [(c) => c.getConfirmedBlockSignatures(5), () => ({ blockhash: HASH, previousBlockhash: HASH, parentSlot: 4, signatures: many(() => 'sig'), blockTime: 5, blockHeight: 6 })],
  getBlocks: [(c) => c.getBlocks(5, 500), () => many(() => random(1e9), 60)],
  getSignatureStatuses: [(c) => c.getSignatureStatuses(['a', 'b'], { searchTransactionHistory: true }), () => context(many(() => pick([null, { slot: 5, confirmations: pick([null, 3]), err: pick([null, 'x', { InstructionError: [0, 'y'] }]), status: { Ok: null }, confirmationStatus: pick(['processed', 'confirmed', 'finalized']) }])))],
  getSignatureStatus: [(c) => c.getSignatureStatus('a'), () => context([{ slot: 5, confirmations: 1, err: null, confirmationStatus: 'confirmed' }])],
  getLeaderSchedule: [(c) => c.getLeaderSchedule(), () => Object.fromEntries(many((_, i) => [text(i), many(() => random(432000), 9)]))],
  getBlockProduction: [(c) => c.getBlockProduction({ commitment: 'confirmed' }), () => context({ byIdentity: Object.fromEntries(many((_, i) => [text(i), [random(9), random(9)]])), range: { firstSlot: 5, lastSlot: 6 } })],
  getVoteAccounts: [(c) => c.getVoteAccounts('confirmed'), () => ({ current: many(vote), delinquent: many(vote, 2) })],
  getClusterNodes: [(c) => c.getClusterNodes(), () => many(() => ({ pubkey: text(random(60)), gossip: pick([null, '1.2.3.4:5']), tpu: null, tpuQuic: '1.2.3.4:6', rpc: null, version: pick([null, '4.0.0']), featureSet: 5, shredVersion: 6 }))],
  getRecentPrioritizationFees: [(c, w) => c.getRecentPrioritizationFees?.({ lockedWritableAccounts: [id(w, 1)] }), () => many(() => ({ slot: 5, prioritizationFee: random(1e6) }))],
  getRecentPerformanceSamples: [(c) => c.getRecentPerformanceSamples(20), () => many(() => ({ slot: 5, numTransactions: 6, numSlots: 7, samplePeriodSecs: 60, numNonVoteTransactions: 8 }))],
  getInflationReward: [(c, w) => c.getInflationReward([id(w, 1), id(w, 2)], 5), () => many(() => pick([null, { epoch: 5, effectiveSlot: 6, amount: 7, postBalance: 8, commission: pick([null, 5]) }]))],
  getSupply: [(c) => c.getSupply(), () => context({ total: 5, circulating: 4, nonCirculating: 1, nonCirculatingAccounts: many(() => text(random(60))) })],
  getLargestAccounts: [(c) => c.getLargestAccounts({ filter: 'circulating' }), () => context(many(() => ({ lamports: 5, address: text(random(60)) })))],
  getTokenLargestAccounts: [(c, w) => c.getTokenLargestAccounts(id(w, 1)), () => context(many(() => ({ address: text(random(60)), amount: '5', decimals: 0, uiAmount: pick([5, null]), uiAmountString: '5' })))],
  simulateTransaction: [(c, w) => c.simulateTransaction(simulated(w), { sigVerify: false, innerInstructions: true }), () => context({
    err: pick([null, 'x', { InstructionError: [0, 'y'] }]), logs: pick([null, ['a', 'b']]), unitsConsumed: 5, loadedAccountsDataSize: 6, replacementBlockhash: null,
    accounts: pick([null, [null, { data: ['AQID', 'base64'], executable: false, lamports: 5, owner: text(1), rentEpoch: 5, space: 3 }]]), returnData: pick([null, { programId: text(2), data: ['AQID', 'base64'] }]),
    innerInstructions: pick([null, [{ index: 0, instructions: parsedInstructions() }]]),
  })],
  'simulateTransaction, bad arguments': [(c, w) => c.simulateTransaction(simulated(w), [w.Keypair.fromSeed(pool[1])]), () => context({ err: null, logs: [] })],
  'simulateTransaction, legacy': [(c, w) => c.simulateTransaction(new w.Transaction({ feePayer: id(w, 1) }).add(w.SystemProgram.transfer({ fromPubkey: id(w, 1), toPubkey: id(w, 2), lamports: 5 }))), () => context({ err: null, logs: ['a'], blockhash: HASH, lastValidBlockHeight: 5 })],
  getBalance: [(c, w) => c.getBalance(id(w, 1)), () => context(random(1e9))],
  getBalanceAndContext: [(c, w) => c.getBalanceAndContext(id(w, 1), 'confirmed'), () => context(random(1e9))],
  getLatestBlockhash: [(c) => c.getLatestBlockhash('confirmed'), () => context({ blockhash: text(1), lastValidBlockHeight: 5 })],
  getLatestBlockhashAndContext: [(c) => c.getLatestBlockhashAndContext({ minContextSlot: 5 }), () => context({ blockhash: text(1), lastValidBlockHeight: 5 })],
  isBlockhashValid: [(c) => c.isBlockhashValid?.(text(1), { commitment: 'confirmed' }), () => context(pick([true, false]))],
  getFeeForMessage: [(c, w) => c.getFeeForMessage(simulated(w).message, 'confirmed'), () => context(pick([5000, null]))],
  sendEncodedTransaction: [(c) => c.sendEncodedTransaction('AQID', { skipPreflight: true, maxRetries: 5 }), () => 'sig'],
  sendRawTransaction: [(c, w) => c.sendRawTransaction(simulated(w).serialize()), () => 'sig'],
  'sendRawTransaction, refused': [(c, w) => c.sendRawTransaction(simulated(w).serialize()), () => ({ raw: { jsonrpc: '2.0', id: 'a', error: { code: -32002, message: 'Transaction simulation failed', data: { err: 'x', logs: ['a', 'b'] } } } })],
  getTokenAccountBalance: [(c, w) => c.getTokenAccountBalance(id(w, 1)), () => context({ amount: '5', decimals: 1, uiAmount: pick([0.5, null]), uiAmountString: '0.5' })],
  getTokenSupply: [(c, w) => c.getTokenSupply(id(w, 1)), () => context({ amount: '5', decimals: 1, uiAmount: 0.5 })],
  getParsedAccountInfo: [(c, w) => c.getParsedAccountInfo(id(w, 1)), () => context(pick([info, parsedInfo, () => null])())],
  getMinimumBalanceForRentExemption: [(c) => c.getMinimumBalanceForRentExemption(165), () => 2039280],
  getEpochInfo: [(c) => c.getEpochInfo(), () => ({ absoluteSlot: 5, blockHeight: 6, epoch: 7, slotIndex: 8, slotsInEpoch: 432000, transactionCount: pick([5, 6]) })],
  getInflationRate: [(c) => c.getInflationRate(), () => ({ epoch: 5, foundation: 0, total: 0.04, validator: 0.04 })],
  getSlot: [(c) => c.getSlot('finalized'), () => 5],
  getSlotLeader: [(c) => c.getSlotLeader(), () => text(1)],
  getSlotLeaders: [(c) => c.getSlotLeaders(5, 6), () => many(() => text(random(60)))],
  getBlockTime: [(c) => c.getBlockTime(5), () => pick([5, null])],
  getTransactionCount: [(c) => c.getTransactionCount(), () => 5],
  getFirstAvailableBlock: [(c) => c.getFirstAvailableBlock(), () => 5],
  getMinimumLedgerSlot: [(c) => c.getMinimumLedgerSlot(), () => 5],
  getGenesisHash: [(c) => c.getGenesisHash(), () => HASH],
  requestAirdrop: [(c, w) => c.requestAirdrop(id(w, 1), 5), () => 'sig'],
  getParsedBlock: [(c) => c.getParsedBlock?.(5, { maxSupportedTransactionVersion: 0 }), () => blockOf([parsedEntry(0), parsedEntry('legacy'), ...(plain.MessageV1 ? [parsedEntry(1)] : [])])],
};

test('replies: every method gives the same result, twice', async () => {
  for (const [name, [job, answer]] of Object.entries(calls)) {
    for (let i = 0; i < 6; i++) { const made = answer(); await sameReply(job, () => made, name); }
    await sameReply(job, () => null, `${name}: null`);
    const error = { raw: { jsonrpc: '2.0', id: 'a', error: { code: -32005, message: 'Node is behind', data: { numSlotsBehind: 5 } } } };
    const refused = String(await sameReply(job, () => error, `${name}: error`));
    if (name !== 'getMinimumBalanceForRentExemption') assert.match(refused, /threw|undefined/); // that one warns and gives 0
    for (const raw of [{}, 5, { jsonrpc: '1.0', id: 'a', result: 1 }, { jsonrpc: '2.0', id: 'a' }]) await sameReply(job, () => ({ raw }), `${name}: ${JSON.stringify(raw)}`);
  }
});

test('replies with one wrong or missing field: same result or same error', async () => {
  const places = (value, trail = []) => (typeof value === 'object' && value !== null ? Object.keys(value).flatMap((k) => [[...trail, k], ...places(value[k], [...trail, k])]) : []);
  let count = 0;
  for (const [name, [job, answer]] of Object.entries(calls)) {
    const good = answer();
    const all = places(good);
    if (!all.length) { for (const bad of [null, 5, 'text', true, {}, [], undefined]) await sameReply(job, () => bad, `${name}: ${JSON.stringify(bad)}`); continue; }
    for (let i = 0; i < 90; i++) {
      const bad = structuredClone(good);
      const trail = pick(all);
      const holder = trail.slice(0, -1).reduce((v, k) => v[k], bad);
      const field = trail.at(-1);
      const change = random(9);
      if (change === 0) delete holder[field]; else holder[field] = [null, 5, 'text', true, {}, [], 1, text(4)][change - 1];
      await sameReply(job, () => bad, `${name}: ${trail.join('.')} change ${change}`);
      count++;
    }
  }
  assert.ok(count > 1000);
});

test('tables with an odd name in them go to web3.js', async () => {
  for (const [name, wrap] of [['getLeaderSchedule', (t) => t], ['getBlockProduction', (t) => `{"context":{"slot":5},"value":{"byIdentity":${t},"range":{"firstSlot":1,"lastSlot":2}}}`]]) {
    for (const table of ['{"__proto__":[1,2],"a":[3]}', '{"constructor":[1]}', '{"__proto__":5}', '[[1],[2]]', '{"a":[1,null]}', '{}']) await sameReply((c) => c[name](), () => JSON.parse(wrap(table)), `${name} ${table}`);
  }
});

test('replies stay as they are, and a result shares only what web3.js shares with them', async () => {
  const objects = (value, trail = '', found = []) => {
    if (typeof value === 'object' && value !== null && !value._bn && !ArrayBuffer.isView(value)) { found.push([trail, value]); for (const [k, v] of Object.entries(value)) objects(v, `${trail}.${k}`, found); }
    return found;
  };
  for (const [name, [job, answer]] of Object.entries(calls)) {
    const reply = answer()?.raw ?? { jsonrpc: '2.0', id: 'a', result: answer() }; // the same object every time, as from a cache
    const text = JSON.stringify(reply);
    const own = new Set(objects(reply).map(([, value]) => value));
    const shared = async (w) => {
      const c = connect(w);
      c._rpcRequest = async () => reply;
      c._rpcBatchRequest = async (all) => all.map(() => reply);
      let result;
      for (let i = 0; i < 2; i++) result = await outcomeAsync(async () => { result = await job(c, w); return result; }) && result;
      if (JSON.stringify(reply) !== text) return w === plain ? 'changed' : assert.fail(`${name} changed the reply`);
      return objects(result).filter(([, value]) => own.has(value)).map(([trail]) => trail);
    };
    const [ours, theirs] = [await shared(web3), await shared(plain)];
    if (!process.env.WEB3) assert.deepEqual(ours, theirs, name);
    else if (theirs !== 'changed') assert.deepEqual(ours.filter((trail) => !theirs.includes(trail)), [], name); // web3.js before 1.95 changes the reply itself, or hands out more of it
  }
});

test('the request is made at once, also for the first call of a kind', async () => {
  const fresh = load(); // its self-checks have not run yet
  patch(fresh);
  const run = async (w) => {
    const sent = [];
    const c = new w.Connection('http://127.0.0.1:1', { fetch: async (_, { body }) => { sent.push(body.replace(/"id":"[^"]*"/g, '')); return new Response('{}'); } });
    const pair = w.Keypair.fromSeed(pool[1]);
    const transaction = new w.VersionedTransaction(w.MessageV0.compile({ payerKey: pair.publicKey, recentBlockhash: HASH, instructions: [] }));
    const [keys, some, parsed] = [[id(w, 1), id(w, 2)], ['a', 'b'], ['c', 'd']];
    const all = [c.getMultipleAccountsInfo(keys), c.getSignatureStatuses(some), c.getParsedTransactions(parsed), c.simulateTransaction(transaction)];
    keys.length = some.length = parsed.length = 0;
    transaction.sign([pair]);
    await Promise.allSettled(all);
    return sent;
  };
  const made = await run(fresh);
  assert.deepEqual(made, await run(plain));
  assert.equal(made.length, 4);
  unpatch(fresh);
});

test('unusual connections: private fields, locked, a proxy, a request inside a request', async () => {
  const run = async (w) => {
    class Mine extends w.Connection { #level = 'confirmed'; get commitment() { return this.#level; } }
    const answer = ({ method }) => ({ getSupply: context({ total: 5, circulating: 4, nonCirculating: 1, nonCirculatingAccounts: [text(1)] }), getSlot: 7, getTransactionCount: 100, getBalance: context(9) })[method];
    let sent = 0;
    const options = { fetch: async (_, { body }) => { const asked = JSON.parse(body); sent++; return new Response(JSON.stringify({ jsonrpc: '2.0', id: asked.id, result: answer(asked) })); } };
    const plainOne = new w.Connection('http://127.0.0.1:1', options);
    const nested = new w.Connection('http://127.0.0.1:1', options);
    const send = nested._rpcRequest;
    nested._rpcRequest = async (method, args) => { if (method !== 'getSlot') assert.equal(await nested.getSlot(), 7); return send(method, args); };
    const other = new w.Connection('http://127.0.0.1:1', options);
    const list = [plainOne, new Mine('http://127.0.0.1:1', options), Object.freeze(new w.Connection('http://127.0.0.1:1', options)), nested,
      new Proxy(plainOne, {}), new Proxy(plainOne, { get: (target, name) => (name === '_rpcRequest' ? other._rpcRequest : Reflect.get(target, name)) })];
    const results = [];
    for (const c of list) results.push(await outcomeAsync(() => c.getSupply()), await outcomeAsync(() => c.getBalance(id(w, 1))), await outcomeAsync(() => c.getTransactionCount()), Object.keys(c).join());
    return [results, sent];
  };
  assert.deepEqual(await run(web3), await run(plain));
});

test('live updates', () => {
  const samples = { _wsOnAccountNotification: () => info(), _wsOnProgramAccountNotification: () => ({ pubkey: text(1), account: info() }), _wsOnLogsNotification: () => ({ err: null, logs: ['a'], signature: 's' }) };
  for (const [name, sample] of Object.entries(samples)) {
    for (const good of [sample(), sample(), {}, { ...sample(), err: 5, owner: 'bad', pubkey: 0 }]) {
      const run = (w) => { let seen; const c = connect(w); c._handleServerNotification = (...args) => { seen = args; }; c[name]({ subscription: 3, result: context(structuredClone(good)) }); return seen; };
      same(run, name);
    }
  }
});

test('every self-check passes on this web3.js, so the fast versions are really in use', async () => {
  const { messages } = await import('../js/messages.js');
  const { replies } = await import('../js/replies.js');
  const { isSame } = await import('../js/same.js');
  const off = [];
  for (const [target, name, fast, sample] of messages(plain)) {
    const [own, input] = sample();
    const [other, again] = sample();
    let good = false;
    try { good = isSame(fast.apply(own, input), target[name].apply(other, again)); } catch { /* off */ }
    if (!good) off.push(name);
  }
  let last;
  const watch = (a, b) => { last = isSame(a, b); return last; };
  const made = new Map(replies(plain, watch).map(([target, name, make]) => [name, target[name] && make(target[name], { isOff: false, compare() {} })]));
  for (const [name, [, answer]] of Object.entries(calls)) {
    const method = name.split(',')[0];
    if (!made.get(method) || /none|bad arguments|legacy|refused/.test(name)) continue;
    last = undefined;
    const c = connect(plain, answer);
    Object.defineProperty(c, method, { value: made.get(method) });
    for (const inner of ['getAccountInfoAndContext', 'getMultipleAccountsInfoAndContext', 'getBalanceAndContext', 'getLatestBlockhashAndContext', 'getSignatureStatuses', 'sendEncodedTransaction']) Object.defineProperty(c, inner, { value: made.get(inner) });
    try { await calls[name][0](c, plain); } catch (e) { off.push(`${name}: ${e.message}`); }
    if (last === false || last === undefined) off.push(name);
  }
  if (process.env.WEB3) console.log(`off on this version: ${off.join(', ') || 'none'}`); else assert.deepEqual(off, []);
});

test('blood-web3/token: same accounts and mints as spl-token alone', { skip: Boolean(process.env.WEB3) }, async () => {
  const token = await import('../dist/token.js');
  const spl = await import('@solana/spl-token');
  assert.deepEqual(token.active(), { accounts: true, mints: true });
  assert.ok(Object.hasOwn(spl.AccountLayout, 'decode'));
  const holder = new main.PublicKey(pool[1]);
  const jobs = [];
  for (let i = 0; i < 400; i++) {
    const [size, start] = [pick([165, 82, 170, 200, 500, 164, 81, 0]), random(9)];
    const data = bytes(size + start).subarray(start);
    if (i % 2 && size > 164) { data[45] = 1; data[108] = 1 + random(2); if (size > 165) data[165] = 2; }
    const kinds = [data, Buffer.from(data), Buffer.from(data.buffer, data.byteOffset, data.length)];
    for (const bin of kinds) for (const layout of ['AccountLayout', 'MintLayout']) jobs.push(() => spl[layout].decode(bin), () => spl[layout].decode(bin, 0), () => spl[layout].decode(bin, 3));
    for (const owner of [spl.TOKEN_PROGRAM_ID, spl.TOKEN_2022_PROGRAM_ID, holder]) for (const name of ['unpackAccount', 'unpackMint']) jobs.push(() => spl[name](holder, { data: kinds[1], owner }, owner === holder ? undefined : owner));
  }
  for (const bad of [undefined, null, 'x', [1, 2], {}]) jobs.push(() => spl.AccountLayout.decode(bad), () => spl.MintLayout.decode(bad));
  const fast = jobs.map(outcome);
  token.unpatch();
  assert.deepEqual(token.active(), { accounts: false, mints: false });
  assert.ok(!Object.hasOwn(spl.AccountLayout, 'decode'));
  jobs.forEach((job, i) => assert.deepEqual(fast[i], outcome(job), `job ${i}`));
  assert.ok(fast.filter((r) => !String(r).startsWith('threw')).length > jobs.length / 3);
  assert.deepEqual(token.patch(), { accounts: true, mints: true });
  assert.deepEqual(token.patch({ AccountLayout: {}, MintLayout: undefined }), { accounts: false, mints: false });
});

test('one transaction, changed at random between compiling, signing, writing and reading', (context) => {
  const steps = {
    compile: (t) => t.compileMessage(),
    message: (t) => t.serializeMessage(),
    write: (t) => t.serialize({ requireAllSignatures: false }),
    strict: (t) => t.serialize(),
    verify: (t) => t.verifySignatures(false),
    sign: (t, w, a) => t.sign(w.Keypair.fromSeed(pool[a % 3])),
    signMore: (t, w, a) => t.partialSign(w.Keypair.fromSeed(pool[a % 3])),
    byte: (t, w, a) => { const { data } = t.instructions[a % t.instructions.length]; if (data.length) data[a % data.length] ^= 1; },
    data: (t, w, a, raw) => { t.instructions[a % t.instructions.length].data = Buffer.from(raw); },
    flag: (t, w, a) => { const { keys } = t.instructions[a % t.instructions.length]; const meta = keys[a % keys.length]; if (meta) meta[a & 1 ? 'isWritable' : 'isSigner'] = Boolean(a & 2); },
    key: (t, w, a) => { const { keys } = t.instructions[a % t.instructions.length]; if (keys.length) keys[a % keys.length].pubkey = new w.PublicKey(pool[a % 60]); },
    sameKey: (t, w, a) => { const { keys } = t.instructions[a % t.instructions.length]; if (keys.length) keys[0].pubkey = new w.PublicKey(keys[0].pubkey.toBytes()); },
    moreKeys: (t, w, a) => { t.instructions[a % t.instructions.length].keys.push({ pubkey: new w.PublicKey(pool[a % 60]), isSigner: false, isWritable: Boolean(a & 1) }); },
    fewerKeys: (t, w, a) => { t.instructions[a % t.instructions.length].keys.pop(); },
    program: (t, w, a) => { t.instructions[a % t.instructions.length].programId = new w.PublicKey(pool[a % 60]); },
    more: (t, w, a, raw) => { t.add(new w.TransactionInstruction({ programId: new w.PublicKey(pool[a % 60]), keys: [], data: Buffer.from(raw) })); },
    fewer: (t) => { if (t.instructions.length > 1) t.instructions.pop(); },
    turn: (t) => { t.instructions.reverse(); },
    hash: (t, w, a) => { t.recentBlockhash = plainBs58.encode(pool[a % 60]); },
    payer: (t, w, a) => { t.feePayer = new w.PublicKey(plain.Keypair.fromSeed(pool[a % 3]).publicKey.toBytes()); },
    extra: (t, w, a) => { t.signatures.push({ signature: a & 1 ? null : Buffer.alloc(64, 1), publicKey: new w.PublicKey(pool[a % 60]) }); },
    unsigned: (t) => { t.signatures.pop(); },
    signer: (t, w, a) => { if (t.signatures.length) t.signatures[0].publicKey = new w.PublicKey(pool[a % 60]); },
    nonce: (t, w, a) => { t.nonceInfo = a & 1 ? undefined : { nonce: plainBs58.encode(pool[a % 60]), nonceInstruction: w.SystemProgram.nonceAdvance({ noncePubkey: new w.PublicKey(pool[4]), authorizedPubkey: t.feePayer }) }; },
  };
  const uses = ['compile', 'message', 'write', 'write', 'sign', 'sign', 'signMore', 'verify', 'strict', 'read', 'read', 'read'];
  for (let i = 0; i < 250; i++) {
    const s = { ...spec(), payer: 0 };
    const plan = Array.from({ length: 14 }, (_, n) => [n % 2 ? pick(Object.keys(steps)) : pick(uses), random(1e6), bytes(random(30))]);
    same((w) => {
      context.mock.method(console, 'warn', (text) => warnings.push(text));
      const warnings = [];
      const { recentBlockhash, instructions } = make(w, s);
      let t = new w.Transaction({ feePayer: w.Keypair.fromSeed(pool[0]).publicKey, recentBlockhash }).add(...instructions);
      const results = plan.map(([name, a, raw]) => {
        if (name === 'read') return outcome(() => { t = w.Transaction.from(t.serialize({ requireAllSignatures: false, verifySignatures: false })); return t; });
        return [name, outcome(() => { const result = steps[name](t, w, a, raw); return result === t ? 'itself' : result; }), t.signatures.map(flat)];
      });
      return [results, process.env.BLOOD_WEB3_CHECK ? [] : warnings]; // check mode warns twice
    }, JSON.stringify(plan.map(([name, a]) => [name, a])));
  }
});

test('lookup tables: read from bytes, and changed between two uses', () => {
  for (let i = 0; i < 300; i++) {
    const data = Uint8Array.from({ length: random(5) ? 56 + 32 * random(20) : random(200) }, () => random(256));
    data.set([random(9) ? 1 : 2, 0, 0, 0].slice(0, data.length));
    if (data.length > 21) data[21] = pick([0, 1, 1, 2]);
    if (random(3) && data.length > 20) data.fill(random(4) ? 0 : 255, 16, 20);
    for (const kind of [Uint8Array, Buffer]) same((w) => w.AddressLookupTableAccount.deserialize(kind.from(data)), String(i));
  }
  for (let i = 0; i < 200; i++) {
    const s = { ...spec(), tables: [[1, Array.from({ length: 30 }, () => random(60))]] };
    const changes = Array.from({ length: 5 }, () => [random(5), random(30), random(60)]);
    same((w) => {
      const parts = make(w, s);
      const [{ state }] = parts.addressLookupTableAccounts;
      return changes.map(([kind, at, other]) => {
        const before = outcome(() => w.MessageV0.compile(parts));
        const key = new w.PublicKey(pool[other]);
        if (kind === 0) state.addresses[at % state.addresses.length] = key;
        if (kind === 1) state.addresses.push(key);
        if (kind === 2) state.addresses.pop();
        if (kind === 3) state.addresses.reverse();
        if (kind === 4) state.addresses = [...state.addresses.slice(1), key];
        return [before, outcome(() => w.MessageV0.compile(parts))];
      });
    });
  }
});

test('check mode: a function that gives another result is reported, corrected and turned off', async () => {
  const odd = load(); // a web3.js that is different from what the self-checks saw
  const twist = (target, name, change) => { const own = target[name]; target[name] = function (...args) { return change(own.apply(this, args), this, args); }; }; // eslint-disable-line func-names
  twist(odd.MessageV0.prototype, 'serialize', (made) => (made.length < 200 ? made.map((byte, i) => (i === 5 ? byte ^ 1 : byte)) : made));
  twist(odd.Connection.prototype, 'getSlot', async (made) => ((await made) === 77 ? 78 : made));
  twist(odd.Connection.prototype, 'getBlockProduction', async (made) => { const reply = await made; if (reply.context.slot === 77) reply.value.range.lastSlot = 9; return reply; });
  twist(odd.VersionedTransaction.prototype, 'sign', (made, { signatures }) => { if (signatures.length === 1) signatures[0] = new Uint8Array(64).fill(8); });
  twist(odd.Keypair, 'fromSeed', (made, self, [seed]) => { if (seed.every((byte) => byte === 77)) throw new Error('not this one'); return made; });
  const ownSign = odd.Transaction.prototype._partialSign;
  odd.Transaction.prototype._partialSign = function (message, ...signers) { if (message.instructions.length === 2) throw new Error('refused'); return ownSign.call(this, message, ...signers); }; // eslint-disable-line func-names
  const own = odd.PublicKey.findProgramAddressSync;
  odd.PublicKey.findProgramAddressSync = (seeds, program) => (seeds[0]?.[0] === 77 ? [program, 1] : own.call(odd.PublicKey, seeds, program));
  patch(odd);
  const reports = [];
  check({ report: (one) => { reports.push(one); throw new Error('ignored'); } });
  const said = () => reports.splice(0).map(({ name, where }) => `${name} ${where}`);
  try {
    const small = () => new odd.MessageV0({ header: { numRequiredSignatures: 1, numReadonlySignedAccounts: 0, numReadonlyUnsignedAccounts: 0 }, staticAccountKeys: [odd.Keypair.fromSeed(pool[4]).publicKey], recentBlockhash: HASH, compiledInstructions: [], addressTableLookups: [] });
    const right = plain.MessageV0.prototype.serialize.call(small());
    assert.deepEqual([small().serialize()[5] ^ 1, said()], [right[5], ['MessageV0.serialize 5']]);
    assert.deepEqual([small().serialize()[5] ^ 1, said()], [right[5], []]); // off now, and still right

    const signed = new odd.VersionedTransaction(small());
    signed.sign([odd.Keypair.fromSeed(pool[4])]);
    assert.equal(signed.signatures[0][0], 8);
    assert.deepEqual(said(), ['VersionedTransaction.sign 0.0']);

    const pair = odd.Keypair.fromSeed(pool[4]);
    const transfer = odd.SystemProgram.transfer({ fromPubkey: pair.publicKey, toPubkey: new odd.PublicKey(pool[9]), lamports: 5 });
    const refused = new odd.Transaction({ feePayer: pair.publicKey, recentBlockhash: HASH }).add(transfer, transfer);
    assert.throws(() => refused.sign(pair), /refused/);
    assert.equal(refused.signatures[0].signature, null); // nothing of ours is left behind
    assert.deepEqual(said(), ['Transaction._partialSign error']);

    const connection = connect(odd, () => 77);
    assert.equal(await connection.getSlot(), 78);
    assert.deepEqual(said(), ['Connection.getSlot ']);
    assert.equal(await connection.getSlot(), 78);
    let requests = 0;
    const production = connect(odd, () => { requests++; return { context: { slot: 77 }, value: { byIdentity: { a: [1, 2] }, range: { firstSlot: 1, lastSlot: 2 } } }; });
    assert.equal((await production.getBlockProduction()).value.range.lastSlot, 9);
    assert.deepEqual([said(), requests], [['Connection.getBlockProduction value.range.lastSlot'], 1]); // both read the same reply

    assert.throws(() => odd.Keypair.fromSeed(new Uint8Array(32).fill(77)), /not this one/);
    assert.deepEqual(said(), ['Keypair.fromSeed error']);
    assert.equal(odd.PublicKey.findProgramAddressSync([Buffer.from([77])], new odd.PublicKey(pool[3]))[1], 1);
    assert.deepEqual(said(), ['PublicKey.findProgramAddressSync 0']);

    // Everything else agrees, and random keys are fine.
    for (let i = 0; i < 20; i++) assert.equal(new odd.PublicKey(odd.Keypair.generate().publicKey.toBase58()).toBytes().length, 32);
    await odd.PublicKey.findProgramAddress([Buffer.from('a')], new odd.PublicKey(pool[3]));
    assert.deepEqual(said(), []);
  } finally {
    check(false);
    unpatch(odd);
  }
  assert.equal(String(odd.Connection.prototype.getEpochInfo), String(plain.Connection.prototype.getEpochInfo));
  for (const bad of [{ rate: 2 }, { rate: -1 }, { rate: 'x' }, 5, { report: 5 }]) assert.throws(() => check(bad), TypeError);
});

test('loaded twice, by import and by require: patched once, and either one can undo it', () => {
  const second = require('../dist/index.cjs');
  const third = load();
  const { getBlock } = web3.Connection.prototype;
  assert.deepEqual(second.active(web3), parts);
  assert.deepEqual(second.patch(web3), parts);
  assert.equal(web3.Connection.prototype.getBlock, getBlock);
  patch(third);
  second.unpatch(third);
  assert.deepEqual(Object.values(active(third)), [false, false, false, false, false]);
  assert.equal(String(third.Connection.prototype.getBlock), String(plain.Connection.prototype.getBlock));
  assert.deepEqual(second.active(web3), parts); // the bs58 they share is still on
  const text = plainBs58.encode(pool[1]);
  assert.equal(new web3.PublicKey(text).toBase58(), text);
});

test('found in review: gaps in lists, signers that fail, getters, keys whose number changes', () => {
  const BN = createRequire(path)('bn.js');
  const key = (w, n) => new w.PublicKey(new Uint8Array(32).fill(n));
  const pair = (w, n) => w.Keypair.fromSeed(new Uint8Array(32).fill(n));
  const step = (w, keys) => new w.TransactionInstruction({ programId: key(w, 99), keys, data: Buffer.alloc(1) });
  const meta = (pubkey, isSigner = false, isWritable = true) => ({ pubkey, isSigner, isWritable });
  const two = (w) => new w.Transaction({ feePayer: pair(w, 1).publicKey, recentBlockhash: HASH }).add(step(w, [meta(pair(w, 2).publicKey, true)]));

  for (const use of [(t) => t.verifySignatures(), (t) => t.serialize(), (t) => t.compileMessage()]) {
    same((w) => { const t = two(w); t.partialSign(pair(w, 1)); const list = new Array(2); [list[0]] = t.signatures; t.signatures = list; return use(t); });
  }
  for (const kind of ['MessageV0', 'Message']) same((w) => { const keys = [meta(key(w, 3)), meta(key(w, 4))]; delete keys[0]; return w[kind].compile({ payerKey: key(w, 1), recentBlockhash: HASH, instructions: [step(w, keys)] }); });
  same((w) => { const t = simulated(w); t.signatures = new Array(2); return t.serialize(); });

  const broken = (w) => ({ publicKey: pair(w, 2).publicKey, get secretKey() { throw new Error('locked'); } });
  for (const last of [broken, () => undefined, (w) => pair(w, 7), (w) => ({ publicKey: pair(w, 2).publicKey, secretKey: new Uint8Array(3) })]) {
    same((w) => { const t = two(w); t.setSigners(...[1, 2].map((n) => pair(w, n).publicKey)); return [outcome(() => t.partialSign(pair(w, 1), last(w))), t.signatures]; });
    same((w) => { const t = new w.VersionedTransaction(two(w).compileMessage()); return [outcome(() => t.sign([pair(w, 1), last(w)])), t.signatures]; });
  }

  class Meta { constructor(pubkey) { this.pubkey = pubkey; } get isSigner() { return true; } get isWritable() { return true; } }
  same((w) => new w.Transaction({ feePayer: key(w, 1), recentBlockhash: HASH }).add(step(w, [new Meta(key(w, 9))])).compileMessage());

  for (const by of [new BN(1), new BN(1).shln(26), new BN(1).shln(64), new BN(1).shln(200)]) {
    same((w) => { const n = new BN(5); return Array.from({ length: 3 }, () => { const seen = new w.PublicKey(n).toBase58(); n.iadd(by); return seen; }); });
    same((w) => { const n = new BN(5); const t = two(w).add(step(w, [meta(new w.PublicKey(n)), meta(new w.PublicKey(new BN(6)))])); const a = t.compileMessage(); n.iadd(by); return [a, t.compileMessage()]; });
    for (const kind of ['MessageV0', 'Message']) same((w) => { const n = new BN(5); const m = w[kind].compile({ payerKey: key(w, 1), recentBlockhash: HASH, instructions: [step(w, [meta(new w.PublicKey(n))])] }); n.iadd(by); return m; });
    same((w) => {
      const n = new BN(5);
      const table = { key: key(w, 3), state: { addresses: [new w.PublicKey(n)] } };
      const compile = () => w.MessageV0.compile({ payerKey: key(w, 1), recentBlockhash: HASH, instructions: [step(w, [meta(new w.PublicKey(new BN(5).add(by)))])], addressLookupTableAccounts: [table] });
      return [compile(), n.iadd(by) && compile()];
    });
  }
  same((w) => { // a compiled message belongs to the caller: changing it must not reach the next one
    const t = two(w);
    const seen = [];
    for (let i = 0; i < 3; i++) {
      const m = t.compileMessage();
      seen.push(JSON.stringify(m), m.accountKeys.map((k) => k.toBase58()));
      m.accountKeys[0]._bn.iadd(new BN(1));
      m.accountKeys.pop();
      m.instructions[0].accounts.push(5);
      m.instructions.push(1);
      m.header.numRequiredSignatures = 9;
    }
    return seen;
  });
  for (const addresses of [{}, 'abc', new Set(), undefined]) same((w) => w.MessageV0.compile({ payerKey: key(w, 1), recentBlockhash: HASH, instructions: [step(w, [meta(key(w, 2))])], addressLookupTableAccounts: [{ key: key(w, 3), state: { addresses } }] }));
  for (const odd of ['', {}, undefined]) {
    for (const name of ['staticAccountKeys', 'compiledInstructions', 'addressTableLookups']) same((w) => Object.assign(simulated(w).message, { [name]: odd }).serialize());
    for (const name of ['accountKeys', 'instructions']) same((w) => Object.assign(two(w).compileMessage(), { [name]: odd }).serialize());
  }
});

test('addresses with a line break in a reply are refused', async () => {
  const [a, b, c] = [text(1), text(2), text(3)];
  const one = info();
  for (const list of [[`${a}\n${b}`, c, ''], [`${a}\n`], [a, `${b}\n`], ['', a], [`\n${a}`], [`${a} `], [`${a}\r`], [a, b, c]]) {
    await sameReply(calls.getProgramAccounts[0], () => list.map((pubkey) => ({ pubkey, account: one })), JSON.stringify(list));
    await sameReply(calls.getSupply[0], () => context({ total: 5, circulating: 4, nonCirculating: 1, nonCirculatingAccounts: list }), JSON.stringify(list));
    await sameReply(calls.getAccountInfo[0], () => context({ ...one, owner: list.at(-1) }), JSON.stringify(list));
  }
});

test('check mode leaves the call as it is: lists that can be read once, no `this`, the same objects', async () => {
  const reports = [];
  const run = (w) => {
    const [a, b] = [1, 2].map((n) => w.Keypair.fromSeed(new Uint8Array(32).fill(n)));
    const instructions = [new w.TransactionInstruction({ programId: id(w, 3), keys: [{ pubkey: b.publicKey, isSigner: true, isWritable: true }, { pubkey: id(w, 4), isSigner: false, isWritable: true }], data: Buffer.alloc(1) })];
    const table = new Map([[1, { key: id(w, 5), state: { addresses: [id(w, 4)] } }]]);
    const message = w.MessageV0.compile({ payerKey: a.publicKey, recentBlockhash: HASH, instructions, addressLookupTableAccounts: table.values() });
    const t = new w.VersionedTransaction(message);
    t.sign(new Map([[1, a], [2, b]]).values());
    const old = new w.Transaction({ feePayer: a.publicKey, recentBlockhash: HASH }).add(...instructions);
    old.setSigners(a.publicKey, b.publicKey);
    const [first, second] = old.signatures;
    old.partialSign(a);
    old.partialSign(b);
    return [message, t.signatures, first.signature, second.signature, old.signatures[0] === first, old.signatures[1] === second, Array.from({ length: 3 }, w.Keypair.generate).map((pair) => pair.secretKey.length)];
  };
  check({ report: (one) => reports.push(one) });
  try {
    same(run);
    for (const raw of ['', '{"jsonrpc":"2.0","id":"a","result":{"epoch":1,"foundation":-0.0,"total":1e999,"validator":0}}']) {
      const ask = (w) => outcomeAsync(() => new w.Connection('http://127.0.0.1:1', { fetch: async () => new Response(raw) }).getInflationRate());
      assert.deepEqual(await ask(web3), await ask(plain));
    }
    assert.deepEqual(reports, []);
    const { parse } = JSON;
    const read = [];
    JSON.parse = (...args) => { const made = parse(...args); read.push(made); return made; };
    try {
      for (const name of ['getProgramAccounts', 'getMultipleAccountsInfo', 'getBlock']) {
        const [job, answer] = calls[name];
        const made = answer();
        await sameReply(job, () => made, name);
      }
    } finally {
      JSON.parse = parse;
    }
    assert.ok(read.length >= 6);
    if (!process.env.WEB3) assert.doesNotMatch(JSON.stringify(read), /"type":"Buffer"/); // web3.js got each reply as it came
  } finally {
    check(process.env.BLOOD_WEB3_CHECK ? 1 : false);
  }
});

test('two web3.js copies with one bs58: the last unpatch() puts bs58 back', { skip: active(web3).base58 ? false : 'no own bs58 here' }, () => {
  const now = require.cache[bs58Path];
  delete require.cache[bs58Path];
  const shared = require(bs58Path);
  const own = [shared.encode, shared.decode];
  const [a, b] = [load(), load()];
  try {
    patch(a);
    const ours = shared.decode;
    assert.notEqual(ours, own[1]);
    patch(b);
    assert.equal(shared.decode, ours);
    unpatch(a);
    assert.equal(shared.decode, ours);
    assert.equal(new b.PublicKey(text(1)).toBase58(), text(1));
    unpatch(b);
    assert.deepEqual([shared.encode, shared.decode], own);
  } finally {
    require.cache[bs58Path] = now;
  }
});

test("an app's own function around ours stays through check() and unpatch()", () => {
  const copy = load();
  patch(copy);
  let ran = 0;
  for (const [target, name] of [[copy.PublicKey, 'findProgramAddressSync'], [copy.Keypair, 'fromSeed']]) {
    const inner = target[name];
    target[name] = function (...args) { ran++; return inner.apply(this, args); }; // eslint-disable-line func-names
  }
  const use = () => { copy.PublicKey.findProgramAddressSync([], id(copy, 1)); copy.Keypair.fromSeed(pool[1]); return ran; };
  assert.equal(use(), 2);
  check(true); check(process.env.BLOOD_WEB3_CHECK ? 1 : false);
  assert.equal(use(), 4);
  unpatch(copy);
  const node = createRequire(import.meta.url)('node:crypto'); // what our fromSeed uses, and web3.js's does not
  const { createPublicKey } = node;
  let used = 0;
  node.createPublicKey = (...args) => { used++; return createPublicKey(...args); };
  try {
    copy.Keypair.fromSeed(pool[1]);
    assert.equal(used, 0);
    web3.Keypair.fromSeed(pool[1]);
    assert.ok(used > 0);
  } finally {
    node.createPublicKey = createPublicKey;
  }
  assert.equal(use(), 7);
  assert.throws(() => patch({ PublicKey: copy.PublicKey, Connection: copy.Connection }), TypeError);
  assert.deepEqual(Object.values(active(copy)), [false, false, false, false, false]);
});

test('check mode covers addresses, also with both versions loaded', { skip: Boolean(process.env.WEB3) }, () => {
  const wrong = `
    const web3 = require('@solana/web3.js');
    const { PublicKey, SystemProgram } = web3;
    const own = PublicKey.findProgramAddressSync;
    PublicKey.findProgramAddressSync = function (seeds, id) { const [key, bump] = own.call(this, seeds, id); return [key, seeds.length === 2 ? bump + 1 : bump]; };
    LOAD
    const reports = [];
    blood.check({ report: ({ name }) => reports.push(name) });
    PublicKey.findProgramAddressSync([Buffer.from('a')], SystemProgram.programId);
    PublicKey.isOnCurve(new Uint8Array(32));
    PublicKey.findProgramAddressSync([Buffer.from('a'), Buffer.from('b')], SystemProgram.programId);
    blood.unpatch();
    console.log(reports.join(), PublicKey.isOnCurve.toString().includes('isOnCurve('));`;
  for (const load of ["const blood = require('./dist/index.cjs');", "await import('./dist/index.js'); const blood = require('./dist/index.cjs');"]) {
    const code = `(async () => {${wrong.replace('LOAD', load)}})()`;
    const { stdout, stderr } = spawnSync(process.execPath, ['-e', code], { cwd: new URL('..', import.meta.url), encoding: 'utf8', env: { ...process.env, BLOOD_WEB3_CHECK: '' } });
    assert.match(stdout, /^PublicKey\.findProgramAddressSync true/, stderr);
  }
});

test('replaced functions keep their name, length and what hangs on them', () => {
  for (const [a, b] of [[web3.Connection.prototype, plain.Connection.prototype], [web3.Transaction.prototype, plain.Transaction.prototype], [web3.Transaction, plain.Transaction], [web3.PublicKey, plain.PublicKey], [web3.PublicKey.prototype, plain.PublicKey.prototype], [web3.MessageV0, plain.MessageV0], [web3.Keypair, plain.Keypair]]) {
    assert.deepEqual(Object.getOwnPropertyNames(a), Object.getOwnPropertyNames(b));
    for (const name of Object.getOwnPropertyNames(b)) {
      const [x, y] = [a, b].map((one) => Object.getOwnPropertyDescriptor(one, name));
      assert.deepEqual([x.writable, x.enumerable, x.configurable], [y.writable, y.enumerable, y.configurable], name);
      if (typeof y.value === 'function') assert.deepEqual([x.value.name, x.value.length], [y.value.name, y.value.length], name);
    }
  }
});

test('check mode covers blood-web3/token and blood-web3/nacl', { skip: Boolean(process.env.WEB3) }, async () => {
  const token = await import('../dist/token.js');
  const fast = await import('../dist/nacl.js');
  const naclPath = require.resolve('tweetnacl');
  delete require.cache[naclPath];
  const nacl = require(naclPath);
  const { detached, open } = nacl.sign;
  nacl.sign.detached = Object.assign((message, key) => { const made = detached(message, key); if (message.length === 3) made[7] ^= 1; return made; }, detached);
  nacl.sign.open = (signed, key) => (signed.length === 67 ? null : open(signed, key));
  const layout = { decode(data) { const made = plainLayout.decode(data); if (data[0] === 77) made.amount += 1n; return made; } };
  const { AccountLayout: plainLayout } = await import('@solana/spl-token');
  fast.patch(nacl);
  assert.deepEqual(token.patch({ AccountLayout: layout, MintLayout: undefined }), { accounts: true, mints: false });
  const reports = [];
  check({ report: ({ name, where }) => reports.push(`${name} ${where}`) });
  try {
    const pair = nacl.sign.keyPair();
    const signature = nacl.sign.detached(new Uint8Array(4), pair.secretKey);
    assert.ok(nacl.sign.detached.verify(new Uint8Array(4), signature, pair.publicKey));
    nacl.hash(new Uint8Array(4));
    layout.decode(new Uint8Array(165));
    assert.deepEqual(reports, []);
    const other = nacl.sign.detached(new Uint8Array(3), pair.secretKey);
    assert.equal(nacl.sign.detached.verify(new Uint8Array(3), other, pair.publicKey), false); // tweetnacl's own answer
    assert.equal(nacl.sign.open(nacl.sign(new Uint8Array(3), pair.secretKey), pair.publicKey), null);
    layout.decode(new Uint8Array(165).fill(77));
    assert.deepEqual(reports, ['nacl.sign.detached 7', 'nacl.sign.open ', 'AccountLayout.decode amount']);
  } finally {
    check(false);
    fast.unpatch(nacl);
    token.unpatch({ AccountLayout: layout });
  }
});

test('blood-web3/nacl: same keys, signatures and answers as tweetnacl alone', { skip: Boolean(process.env.WEB3) }, async () => {
  const naclPath = require.resolve('tweetnacl');
  const again = () => { delete require.cache[naclPath]; return require(naclPath); };
  const [own, fast] = [again(), again()];
  const names = JSON.stringify([Object.keys(own), Object.keys(own.sign), Object.keys(own.sign.detached), Object.keys(own.sign.keyPair)]);
  const { patch: on, unpatch: off, active: isOn } = await import('../dist/nacl.js');
  assert.equal(isOn(), true);
  assert.equal(on(fast), true);
  assert.equal(JSON.stringify([Object.keys(fast), Object.keys(fast.sign), Object.keys(fast.sign.detached), Object.keys(fast.sign.keyPair)]), names);
  const both = (job, note) => { const [a, b] = [outcome(() => job(fast)), outcome(() => job(own))]; assert.deepEqual(a, b, note); return a; };
  for (let i = 0; i < 25; i++) {
    const seed = bytes(32);
    const message = bytes(random(300));
    const { publicKey, secretKey } = own.sign.keyPair.fromSeed(seed);
    both((n) => n.sign.keyPair.fromSeed(seed));
    both((n) => n.sign.keyPair.fromSecretKey(secretKey));
    both((n) => n.hash(message));
    const signed = own.sign(message, secretKey);
    both((n) => [n.sign(message, secretKey), n.sign.detached(message, secretKey), n.sign.detached(message, secretKey)]);
    for (const kind of [(b) => b, (b) => Buffer.from(b)]) both((n) => [n.sign.open(kind(signed), publicKey), n.sign.detached.verify(message, kind(signed.slice(0, 64)), kind(publicKey))]);
    const bad = signed.slice();
    bad[random(bad.length)] ^= 1 << random(8);
    both((n) => [n.sign.open(bad, publicKey), n.sign.detached.verify(bad.slice(64), bad.slice(0, 64), publicKey), n.sign.open(signed, seed)]);
    // A secret key whose two halves do not belong together, and one that changes after its first use.
    const mixed = secretKey.slice();
    both((n) => { const key = secretKey.slice(); const first = n.sign.detached(message, key); key[random(1) + 40] ^= 1; const second = n.sign.detached(message, key); key[3] ^= 1; return [first, second, n.sign.detached(message, key)]; });
    mixed[50] ^= 1;
    both((n) => n.sign(message, mixed));
  }
  // Odd points and second halves: tweetnacl accepts some that Node refuses.
  const order = 2n ** 252n + 27742317777372353535851937790883648493n;
  const { publicKey, secretKey } = own.sign.keyPair.fromSeed(pool[4]);
  const plainSignature = own.sign.detached(pool[5], secretKey);
  const second = BigInt(`0x${Buffer.from(plainSignature.slice(32)).reverse().toString('hex')}`) + order;
  const larger = Uint8Array.from([...plainSignature.slice(0, 32), ...Buffer.from(second.toString(16).padStart(64, '0'), 'hex').reverse()]);
  assert.equal(both((n) => n.sign.detached.verify(pool[5], larger, publicKey)), true); // the same signature, written another way
  const small = ['00'.repeat(32), `01${'00'.repeat(31)}`, `01${'00'.repeat(30)}80`, `ec${'ff'.repeat(30)}7f`, `ee${'ff'.repeat(30)}7f`, `ee${'ff'.repeat(30)}ff`, `ed${'ff'.repeat(30)}7f`, `${'00'.repeat(31)}80`, 'ff'.repeat(32),
    '26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc05', 'c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a', 'c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac03fa'].map((hex) => Uint8Array.from(Buffer.from(hex, 'hex')));
  let accepted = 0;
  for (const point of small) for (const other of small) for (let i = 0; i < 3; i++) if (both((n) => n.sign.detached.verify(Uint8Array.of(i), Uint8Array.from([...other, ...new Uint8Array(32)]), point)) === true) accepted++;
  assert.ok(accepted > 10);
  for (const args of [[], [null, null], ['text', secretKey], [[1], secretKey], [pool[5], secretKey.slice(0, 63)], [pool[5], [...secretKey]]]) both((n) => [outcome(() => n.sign(...args)), outcome(() => n.sign.detached(...args))]);
  for (const args of [[], ['text', plainSignature, publicKey], [pool[5], plainSignature.slice(1), publicKey], [pool[5], plainSignature, publicKey.slice(1)], [pool[5], [...plainSignature], publicKey]]) both((n) => [outcome(() => n.sign.detached.verify(...args)), outcome(() => n.sign.open(args[1], args[2]))]);
  for (const bad of [undefined, 'text', bytes(31), [1]]) both((n) => [outcome(() => n.sign.keyPair.fromSeed(bad)), outcome(() => n.hash(bad))]);
  const pair = fast.sign.keyPair();
  assert.deepEqual(own.sign.keyPair.fromSeed(pair.secretKey.slice(0, 32)), pair);
  for (const n of [own, fast]) n.setPRNG((x, size) => { for (let i = 0; i < size; i++) x[i] = i; });
  both((n) => n.sign.keyPair()); // an app's own random numbers count
  off(fast);
  assert.equal(isOn(fast), false);
  const code = (n) => [n.sign, n.hash, n.sign.open, n.sign.detached, n.sign.detached.verify, n.sign.keyPair, n.sign.keyPair.fromSeed].map(String);
  assert.deepEqual(code(fast), code(own));
  assert.throws(() => on({}), TypeError);
});

test('patch and unpatch', () => {
  unpatch(web3);
  assert.deepEqual(Object.values(active(web3)), [false, false, false, false, false]);
  for (const name of ['getProgramAccounts', 'getBlock']) assert.equal(String(web3.Connection.prototype[name]), String(plain.Connection.prototype[name]));
  for (const [a, b] of [[web3.Keypair, plain.Keypair], [web3.MessageV0, plain.MessageV0], [web3.PublicKey.prototype, plain.PublicKey.prototype]]) {
    for (const name of Object.getOwnPropertyNames(b)) if (typeof Object.getOwnPropertyDescriptor(b, name).value === 'function') assert.equal(String(a[name]), String(b[name]), name);
  }
  assert.deepEqual(patch(web3), parts);
  assert.throws(() => patch({}), TypeError);
});

test('dist is up to date', { skip: Boolean(process.env.WEB3) }, () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const files = ['dist/index.js', 'dist/index.cjs', 'dist/token.js', 'dist/token.cjs', 'dist/nacl.js', 'dist/nacl.cjs'].map((f) => root + f).filter(existsSync);
  const sum = () => files.map((f) => createHash('sha256').update(readFileSync(f)).digest('hex')).join();
  const before = sum();
  execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root });
  assert.equal(sum(), before);
});
