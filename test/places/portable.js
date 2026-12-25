// The same calls with blood-web3 off and on, every field compared. Needs nothing from Node, so it runs wherever web3.js runs.
import * as web3 from '@solana/web3.js';
import nacl from 'tweetnacl';
import { active, check, patch, unpatch } from '../../dist/index.js';
import * as fastNacl from '../../dist/nacl.js';

let state = 7;
const random = (below) => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return Math.floor((state / 2 ** 32) * below); };
const some = (count, make) => Array.from({ length: count }, (_, i) => make(i));
const bytes = (size) => Uint8Array.from(some(size, () => random(256)));
const hex = (list) => Array.from(list, (byte) => byte.toString(16).padStart(2, '0')).join('');

/** Everything in a value, with its class names, as text. */
function flat(value) {
  if (typeof value === 'bigint') return `${value}n`;
  if (typeof value === 'function') return 'function';
  if (typeof value !== 'object' || value === null) return value === undefined ? 'undefined' : JSON.stringify(value);
  if (value instanceof Uint8Array) return `${value.constructor === Uint8Array ? 'bytes' : 'Buffer'} ${hex(value)}`;
  if (value instanceof web3.PublicKey) return `key ${value._bn.toString(16)} ${Object.keys(value)}`;
  // Firefox words its own null error in two ways for the same line, depending on how it has compiled it.
  if (value instanceof Error) return `${value.constructor.name}: ${value.message.replace(/^(can't access property "\w+")(?:, value is null| of null)$/, '$1 of null')}`;
  if (Array.isArray(value)) return `[${value.map(flat)}]`;
  return `${value.constructor?.name}{${Object.entries(value).map(([name, one]) => `${name}:${flat(one)}`)}}`;
}

const keys = some(40, () => bytes(32));
const texts = keys.map((key) => new web3.PublicKey(key).toBase58());
const key = (n) => new web3.PublicKey(keys[n]);
const seeds = some(3, () => bytes(32));
const base64 = (size) => btoa(String.fromCharCode(...bytes(size)));

const account = () => ({ data: [base64(random(90)), 'base64'], executable: random(2) === 0, lamports: random(1e9), owner: texts[random(4)], rentEpoch: 18446744073709551615, space: 5 });
const inContext = (value) => ({ context: { slot: 5, apiVersion: '3.0.0' }, value });
const instruction = () => ({ accounts: some(random(5), random), data: texts[random(40)], programIdIndex: random(9), stackHeight: null });
const transaction = (n) => ({
  version: n % 3 ? 0 : 'legacy',
  meta: {
    computeUnitsConsumed: 5, costUnits: 6, err: n % 5 ? null : { InstructionError: [0, { Custom: 5 }] }, fee: 5000, innerInstructions: [{ index: 0, instructions: some(2, instruction) }], loadedAddresses: { readonly: [texts[1]], writable: [texts[2]] },
    logMessages: ['Program log: é ✓'], postBalances: [1, 2], preBalances: [1, 3], postTokenBalances: [], preTokenBalances: [], rewards: null, status: { Ok: null },
  },
  transaction: {
    signatures: [texts[3] + texts[4]],
    message: { accountKeys: some(9, (i) => texts[i]), header: { numReadonlySignedAccounts: 0, numReadonlyUnsignedAccounts: 5, numRequiredSignatures: 1 }, instructions: some(3, instruction), recentBlockhash: texts[5], ...(n % 3 ? { addressTableLookups: [{ accountKey: texts[6], readonlyIndexes: [1], writableIndexes: [2, 3] }] } : null) },
  },
});
const replies = {
  getProgramAccounts: [(c) => c.getProgramAccounts(key(1)), some(50, (i) => ({ pubkey: texts[i % 40], account: account() }))],
  getMultipleAccountsInfo: [(c) => c.getMultipleAccountsInfo([key(1), key(2), key(3)]), inContext([account(), null, account()])],
  getAccountInfo: [(c) => c.getAccountInfo(key(1)), inContext(account())],
  getBlock: [(c) => c.getBlock(5, { maxSupportedTransactionVersion: 0 }), { blockHeight: 5, blockTime: 6, blockhash: texts[1], parentSlot: 7, previousBlockhash: texts[2], rewards: [{ pubkey: texts[1], lamports: 5, postBalance: 6, rewardType: 'Fee', commission: null }], transactions: some(12, transaction) }],
  getTransaction: [(c) => c.getTransaction('sig', { maxSupportedTransactionVersion: 0 }), { slot: 5, blockTime: 6, ...transaction(1) }],
  getSignaturesForAddress: [(c) => c.getSignaturesForAddress(key(1)), some(9, () => ({ blockTime: 5, confirmationStatus: 'finalized', err: null, memo: null, signature: texts[1], slot: 5 }))],
  getSignatureStatuses: [(c) => c.getSignatureStatuses(['a']), inContext([null, { slot: 5, confirmations: 3, err: null, status: { Ok: null }, confirmationStatus: 'confirmed' }])],
  getLeaderSchedule: [(c) => c.getLeaderSchedule(), { [texts[1]]: [1, 2, 3], [texts[2]]: [] }],
  getLatestBlockhash: [(c) => c.getLatestBlockhash(), inContext({ blockhash: texts[1], lastValidBlockHeight: 5 })],
  getBalance: [(c) => c.getBalance(key(1)), inContext(5)],
  getSlot: [(c) => c.getSlot(), 5],
  'getSlot, wrong': [(c) => c.getSlot(), '5'],
  'getAccountInfo, wrong': [(c) => c.getAccountInfo(key(1)), inContext({ ...account(), owner: 5 })],
  'getProgramAccounts, bad address': [(c) => c.getProgramAccounts(key(1)), [{ pubkey: 'l0O', account: account() }]],
};

const plans = some(60, () => ({
  payer: random(3), table: some(random(20), () => random(40)),
  instructions: some(1 + random(4), () => ({ program: random(40), data: bytes(random(80)), keys: some(random(12), () => [random(40), random(4) === 0, random(2) === 0]) })),
}));
const noise = some(200, () => [random(900), random(256)]);

function* cases(share) {
  yield ['addresses', () => keys.map((one) => { const made = new web3.PublicKey(one); return [made, made.toBase58(), made.toBytes(), made.toBuffer(), new web3.PublicKey(made.toBase58()), JSON.stringify(made)]; })];
  for (const bad of ['', '0', 'l'.repeat(40), '1'.repeat(33), 'é'.repeat(35), null, 5, bytes(33)]) yield [`address ${bad}`, () => new web3.PublicKey(bad).toBase58()];
  yield ['program addresses', () => keys.map((one) => [web3.PublicKey.findProgramAddressSync([one, seeds[0]], key(1)), web3.PublicKey.isOnCurve(one)])];
  yield ['keys', () => seeds.map((seed) => { const pair = web3.Keypair.fromSeed(seed); return [pair.publicKey, pair.secretKey, web3.Keypair.fromSecretKey(pair.secretKey).publicKey]; })];
  yield ['a new key', () => { const pair = web3.Keypair.generate(); return web3.Keypair.fromSeed(pair.secretKey.slice(0, 32)).publicKey.equals(pair.publicKey); }];
  yield ['a wrong key', () => web3.Keypair.fromSecretKey(bytes(64).fill(5))];
  for (const [n, plan] of plans.slice(0, plans.length * share).entries()) {
    const signers = () => some(3, (i) => web3.Keypair.fromSeed(seeds[i]));
    const parts = () => plan.instructions.map(({ program, data, keys: list }) => new web3.TransactionInstruction({ programId: key(program), data: Buffer.from(data), keys: list.map(([k, isSigner, isWritable]) => ({ pubkey: isSigner ? signers()[k % 3].publicKey : key(k), isSigner, isWritable })) }));
    const v0 = () => new web3.TransactionMessage({ payerKey: signers()[plan.payer].publicKey, recentBlockhash: texts[1], instructions: parts() }).compileToV0Message([new web3.AddressLookupTableAccount({ key: key(7), state: { deactivationSlot: 5n, lastExtendedSlot: 1, lastExtendedSlotStartIndex: 0, addresses: plan.table.map(key) } })]);
    const needed = (list) => signers().filter((one) => list.some((other) => other.equals(one.publicKey)));
    const made = () => { const message = v0(); const t = new web3.VersionedTransaction(message); t.sign(needed(message.staticAccountKeys.slice(0, message.header.numRequiredSignatures))); return t; };
    const old = () => { const t = new web3.Transaction({ feePayer: signers()[plan.payer].publicKey, recentBlockhash: texts[1] }).add(...parts()); const message = t.compileMessage(); t.sign(...needed(message.accountKeys.slice(0, message.header.numRequiredSignatures))); return t; };
    yield [`v0 ${n}`, () => { const t = made(); const wire = t.serialize(); return [t, wire, web3.VersionedTransaction.deserialize(wire)]; }];
    yield [`legacy ${n}`, () => { const t = old(); const wire = t.serialize(); return [t.signatures, wire, web3.Transaction.from(wire), t.verifySignatures(), web3.Transaction.from(wire).serialize()]; }];
    let good;
    if (n < 5) for (const [at, byte] of noise.slice(0, noise.length * share)) yield [`changed ${n} ${at}`, () => { const wire = Uint8Array.from(good ??= made().serialize()); wire[at % wire.length] = byte; return web3.VersionedTransaction.deserialize(wire); }];
  }
  for (const [name, [job, result]] of Object.entries(replies)) {
    const text = JSON.stringify(result);
    const connect = () => new web3.Connection('http://127.0.0.1:1', { fetch: async (_, { body }) => ({ ok: true, status: 200, text: async () => `{"jsonrpc":"2.0","id":"${JSON.parse(body).id}","result":${text}}` }) });
    yield [name, () => job(connect())];
    yield [`${name}, again`, () => job(connect())];
  }
  const pair = nacl.sign.keyPair.fromSeed(seeds[0]);
  const signature = nacl.sign.detached(keys[1], pair.secretKey);
  yield ['tweetnacl', () => [nacl.sign.keyPair.fromSeed(seeds[1]), nacl.sign(keys[1], pair.secretKey), nacl.sign.open(nacl.sign(keys[1], pair.secretKey), pair.publicKey), nacl.sign.detached.verify(keys[1], signature, pair.publicKey), nacl.sign.detached.verify(keys[2], signature, pair.publicKey), nacl.hash(keys[1])]];
}

/** `share`: less than 1 for a slow engine. */
export async function run(share = 1) {
  const parts = active();
  const all = [...cases(share)];
  const results = {};
  for (const mode of ['off', 'on', 'check']) {
    unpatch();
    fastNacl.unpatch();
    if (mode !== 'off') { patch(); fastNacl.patch(); }
    const differences = [];
    check(mode === 'check' && { report: ({ name, where }) => differences.push(`${name} ${where}`) });
    results[mode] = [];
    for (const [, job] of all) {
      let text;
      try { text = flat(await job()); } catch (error) { text = `threw ${flat(error)}`; }
      results[mode].push(text);
    }
    results[`${mode}Differences`] = differences;
  }
  check(false);
  const wrong = all.flatMap(([name], i) => ['on', 'check'].filter((mode) => results[mode][i] !== results.off[i]).map((mode) => {
    const [a, b] = [results.off[i], results[mode][i]];
    const at = [...a].findIndex((letter, n) => letter !== b[n]);
    return `${name} (${mode}): ${a.slice(Math.max(0, at - 30), at + 60)} | ${b.slice(Math.max(0, at - 30), at + 60)}`;
  }));
  return { parts: { ...parts, nacl: fastNacl.active() }, calls: all.length, wrong: [...wrong, ...results.checkDifferences] };
}
