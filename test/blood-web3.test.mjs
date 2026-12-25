// Compares web3.js with blood-web3 against a second, untouched copy of web3.js. WEB3=path tests another version.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const path = process.env.WEB3 ?? require.resolve('@solana/web3.js');
const load = () => { delete require.cache[path]; return require(path); };
const bs58Path = createRequire(path).resolve('bs58');
const plain = load();
delete require.cache[bs58Path]; // the untouched copy keeps an untouched bs58
const web3 = load();
const plainBs58 = (() => { const now = require.cache[bs58Path]; delete require.cache[bs58Path]; const own = require(bs58Path); require.cache[bs58Path] = now; return own; })();
const { patch, unpatch, active, forget } = await import('../dist/index.js');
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

test('broken bytes: every cut and 4,000 random changes give the same result or error', () => {
  const s = { ...spec(), tables: [[1, [2, 3, 4, 5, 6, 7, 8, 9]]] };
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
  getTransaction: [(c) => c.getTransaction('sig', { maxSupportedTransactionVersion: 0 }), () => ({ slot: 5, blockTime: 6, ...entry(pick([0, 1, 'legacy', undefined])) })],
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
  getParsedBlock: [(c) => c.getParsedBlock?.(5, { maxSupportedTransactionVersion: 0 }), () => blockOf([parsedEntry(0), parsedEntry('legacy'), ...(plain.MessageV1 ? [parsedEntry(1)] : [])])],
};

test('replies: every method gives the same result, twice', async () => {
  for (const [name, [job, answer]] of Object.entries(calls)) {
    for (let i = 0; i < 6; i++) { const made = answer(); await sameReply(job, () => made, name); }
    await sameReply(job, () => null, `${name}: null`);
    const error = { raw: { jsonrpc: '2.0', id: 'a', error: { code: -32005, message: 'Node is behind', data: { numSlotsBehind: 5 } } } };
    assert.match(String(await sameReply(job, () => error, `${name}: error`)), /threw|undefined/);
    for (const raw of [{}, 5, { jsonrpc: '1.0', id: 'a', result: 1 }, { jsonrpc: '2.0', id: 'a' }]) await sameReply(job, () => ({ raw }), `${name}: ${JSON.stringify(raw)}`);
  }
});

test('replies with one wrong or missing field: same result or same error', async () => {
  const places = (value, trail = []) => (typeof value === 'object' && value !== null ? Object.keys(value).flatMap((k) => [[...trail, k], ...places(value[k], [...trail, k])]) : []);
  let count = 0;
  for (const [name, [job, answer]] of Object.entries(calls)) {
    const good = answer();
    const all = places(good);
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
  const made = new Map(replies(plain, watch).map(([target, name, make]) => [name, target[name] && make(target[name])]));
  for (const [name, [, answer]] of Object.entries(calls)) {
    const method = name.split(',')[0];
    if (!made.get(method) || /none|bad arguments|legacy/.test(name)) continue;
    last = undefined;
    const c = connect(plain, answer);
    Object.defineProperty(c, method, { value: made.get(method) });
    for (const inner of ['getAccountInfoAndContext', 'getMultipleAccountsInfoAndContext']) Object.defineProperty(c, inner, { value: made.get(inner) });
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
  const files = ['dist/index.js', 'dist/index.cjs', 'dist/token.js', 'dist/token.cjs'].map((f) => root + f).filter(existsSync);
  const sum = () => files.map((f) => createHash('sha256').update(readFileSync(f)).digest('hex')).join();
  const before = sum();
  execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root });
  assert.equal(sum(), before);
});
