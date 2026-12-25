// The calls apps make, before and after `import 'blood-web3'`. Same inputs in turn, results compared. Runs in Node, Bun and
// browsers. Returns microseconds per call, the median of the rounds. The first call after every switch is not timed: blood-web3 then
// also compares itself with web3.js, which an app does once.
import {
  Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction, TransactionMessage, VersionedTransaction,
} from '@solana/web3.js';
import { AccountLayout, getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import nacl from 'tweetnacl';
import { active, patch, unpatch } from '../dist/index.js';
import { patch as patchNacl, unpatch as unpatchNacl } from '../dist/nacl.js';
import { patch as patchToken, unpatch as unpatchToken } from '../dist/token.js';

const ROUNDS = 9;
const WARMUP = 3;
const random = (size) => crypto.getRandomValues(new Uint8Array(size));
const some = (count, make) => Array.from({ length: count }, (_, i) => make(i));

/** A connection whose server answers at once with this result, so only web3.js's own work is timed. */
function server(result) {
  const text = JSON.stringify(result);
  return new Connection('http://127.0.0.1:1', {
    fetch: async (_, { body }) => ({ ok: true, status: 200, text: async () => `{"jsonrpc":"2.0","id":"${JSON.parse(body).id}","result":${text}}` }),
  });
}

function jobs() {
  const address = () => new PublicKey(random(32)).toBase58();
  const base64 = (size) => btoa(String.fromCharCode(...random(size)));
  const base58 = (size) => { let made = ''; while (made.length < size) made += address(); return made.slice(0, size); };
  const program = TOKEN_PROGRAM_ID.toBase58();
  const account = () => ({ pubkey: address(), account: { data: [base64(165), 'base64'], executable: false, lamports: 2039280, owner: program, rentEpoch: 18446744073709552000, space: 165 } });
  const accounts = server(some(5000, account));
  const hundred = server({ context: { slot: 1 }, value: some(100, () => account().account) });
  const history = server(some(1000, () => ({ blockTime: 1766000000, confirmationStatus: 'finalized', err: null, memo: null, signature: base58(88), slot: 5 })));
  const instruction = () => ({ accounts: some(8, (i) => i), data: address(), programIdIndex: 9, stackHeight: null });
  const block = server({
    blockHeight: 5, blockTime: 6, blockhash: address(), parentSlot: 7, previousBlockhash: address(), rewards: [],
    transactions: some(400, (n) => ({
      version: n % 3 ? 0 : 'legacy',
      meta: {
        computeUnitsConsumed: 5, costUnits: 6, err: null, fee: 5000, innerInstructions: [{ index: 0, instructions: some(4, instruction) }], loadedAddresses: { readonly: some(3, address), writable: some(3, address) },
        logMessages: some(12, () => 'Program log: Instruction: Transfer'), postBalances: some(16, () => 1), preBalances: some(16, () => 1), postTokenBalances: [], preTokenBalances: [], rewards: null, status: { Ok: null },
      },
      transaction: {
        signatures: [base58(88)],
        message: { accountKeys: some(14, address), header: { numReadonlySignedAccounts: 0, numReadonlyUnsignedAccounts: 5, numRequiredSignatures: 1 }, instructions: some(3, instruction), recentBlockhash: address(), ...(n % 3 ? { addressTableLookups: [{ accountKey: address(), readonlyIndexes: [1], writableIndexes: [2, 3] }] } : null) },
      },
    })),
  });
  const leaders = server(Object.fromEntries(some(1000, (n) => [address(), some(432, (i) => n + i * 1000)])));
  const vote = () => ({ activatedStake: 5e13, commission: 5, epochCredits: some(5, (i) => [900 + i, 5e8, 4e8]), epochVoteAccount: true, lastVote: 4e8, nodePubkey: address(), rootSlot: 4e8, votePubkey: address() });
  const votes = server({ current: some(1000, vote), delinquent: some(30, vote) });
  const statuses = server({ context: { slot: 1 }, value: some(256, () => ({ slot: 5, confirmations: 3, err: null, status: { Ok: null }, confirmationStatus: 'confirmed' })) });
  const simulated = server({ context: { slot: 1 }, value: {
    err: null, logs: some(80, () => 'Program log: Instruction: Transfer'), unitsConsumed: 90000, returnData: null, innerInstructions: null,
    accounts: some(4, () => ({ data: [base64(165), 'base64'], executable: false, lamports: 2039280, owner: program, rentEpoch: 5, space: 165 })),
  } });

  const payer = Keypair.generate();
  const recentBlockhash = address();
  const programId = new PublicKey(random(32));
  const swaps = some(100, () => {
    const keys = some(20, (i) => ({ pubkey: new PublicKey(random(32)), isSigner: false, isWritable: i % 2 === 0 }));
    const step = (from) => new TransactionInstruction({ programId, keys: [{ pubkey: payer.publicKey, isSigner: true, isWritable: true }, ...keys.slice(from, from + 12)], data: Buffer.from(random(40)) });
    return [step(0), step(4), step(8)];
  });
  const texts = some(100, address);
  const keys = texts.map((text) => new PublicKey(text));
  const buildV0 = (instructions) => new VersionedTransaction(new TransactionMessage({ payerKey: payer.publicKey, recentBlockhash, instructions }).compileToV0Message());
  const buildOld = (instructions) => new Transaction({ feePayer: payer.publicKey, recentBlockhash }).add(...instructions);
  const send = (instructions) => { const made = buildV0(instructions); made.sign([payer]); return made.serialize(); };
  const sendOld = (instructions) => { const made = buildOld(instructions); made.sign(payer); return made.serialize(); };
  const wires = swaps.map(send);
  const oldWires = swaps.map(sendOld);
  const secrets = some(100, () => Keypair.generate().secretKey);
  const hex = (bytes) => Array.from(bytes, (byte) => byte.toString(16)).join();
  // Version 1: settings, accounts, instruction sizes, their contents, one signature. web3.js reads this but does not write it.
  const newWires = some(100, () => Uint8Array.from([
    0x81, 1, 0, 1, 7, 0, 0, 0, ...random(32), 3, 14, ...random(14 * 32), ...random(6), 0, 0, 64, 13, 3, 0,
    ...some(3, () => [13, 12, 40, 0]).flat(), ...some(3, () => [...some(12, (i) => i), ...random(40)]).flat(), ...random(64),
  ]));
  const tokenAccounts = some(5000, () => Buffer.from(random(165)));
  const signedBytes = texts.map((text) => nacl.sign.detached(Buffer.from(text), payer.secretKey));
  const transfers = keys.map((toPubkey) => [SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey, lamports: 5 })]);

  // name: [what to do, its inputs, how to compare the results]
  return {
    'getProgramAccounts, 5,000 accounts': [() => accounts.getProgramAccounts(TOKEN_PROGRAM_ID), [0], (r) => `${r.length} ${r[9].pubkey} ${hex(r[9].account.data)}`],
    'getBlock, 400 transactions': [() => block.getBlock(5, { maxSupportedTransactionVersion: 0 }), [0], (r) => JSON.stringify(r)],
    'getSignaturesForAddress, 1,000': [() => history.getSignaturesForAddress(TOKEN_PROGRAM_ID), [0], (r) => JSON.stringify(r)],
    'getMultipleAccountsInfo, 100': [() => hundred.getMultipleAccountsInfo(keys), [0], (r) => JSON.stringify(r)],
    'getLeaderSchedule, one epoch': [() => leaders.getLeaderSchedule(), [0], (r) => JSON.stringify(r)],
    'getVoteAccounts, 1,030': [() => votes.getVoteAccounts(), [0], (r) => JSON.stringify(r)],
    'getSignatureStatuses, 256': [() => statuses.getSignatureStatuses(['a']), [0], (r) => JSON.stringify(r)],
    'build, sign, serialize a swap (v0)': [send, swaps, hex],
    'build, sign, serialize a swap (legacy)': [sendOld, swaps, hex],
    'build, sign, serialize a transfer (legacy)': [sendOld, transfers, hex],
    'simulateTransaction, 80 log lines': [(made) => simulated.simulateTransaction(made, { sigVerify: false }), swaps.map(buildV0), (r) => JSON.stringify(r)],
    'VersionedTransaction.deserialize': [(wire) => VersionedTransaction.deserialize(wire), wires, (r) => hex(r.serialize())],
    'VersionedTransaction.deserialize, version 1': [(wire) => VersionedTransaction.deserialize(wire), newWires, (r) => JSON.stringify(r)],
    'Transaction.from': [(wire) => Transaction.from(wire), oldWires, (r) => hex(r.serialize())],
    'getAssociatedTokenAddressSync': [(mint) => getAssociatedTokenAddressSync(mint, payer.publicKey), keys, String],
    'AccountLayout.decode, 5,000 token accounts': [(list) => list.map((data) => AccountLayout.decode(data)), [tokenAccounts], (r) => r.map((a) => `${a.mint} ${a.owner} ${a.amount} ${a.closeAuthority}`).join()],
    'Keypair.generate': [() => Keypair.generate(), texts, (r) => String(r.secretKey.length)],
    'Keypair.fromSecretKey': [(secret) => Keypair.fromSecretKey(secret), secrets, (r) => hex(r.secretKey)],
    'tweetnacl, sign a message': [(text) => nacl.sign.detached(Buffer.from(text), payer.secretKey), texts, hex],
    'tweetnacl, check a signature': [(i) => nacl.sign.detached.verify(Buffer.from(texts[i]), signedBytes[i], payer.publicKey.toBytes()), some(25, (i) => i), String],
    'new PublicKey(text)': [(text) => new PublicKey(text), some(20, () => texts).flat(), String],
    'publicKey.toBase58()': [(bytes) => new PublicKey(bytes).toBase58(), some(20, () => keys.map((key) => key.toBytes())).flat(), String],
  };
}

export async function run() {
  const results = {};
  for (const [name, [job, inputs, view]] of Object.entries(jobs())) {
    const times = { before: [], after: [] };
    const answers = {};
    for (let round = -WARMUP; round < ROUNDS; round++) {
      for (const kind of ['before', 'after']) {
        if (kind === 'after') { patch(); patchToken(); patchNacl(); } else { unpatch(); unpatchToken(); unpatchNacl(); }
        if (active().transactions !== (kind === 'after')) throw new Error('blood-web3 is not available here');
        await job(inputs[0]);
        const made = [];
        const start = performance.now();
        for (const input of inputs) {
          const result = job(input);
          made.push(result instanceof Promise ? await result : result);
        }
        const us = ((performance.now() - start) * 1000) / inputs.length;
        if (round >= 0) times[kind].push(us);
        else if (round === -1) answers[kind] = made.map(view).join();
      }
    }
    if (answers.before !== answers.after) throw new Error(`${name} is wrong`);
    const [before, after] = [times.before, times.after].map((list) => Number(list.sort((a, b) => a - b)[ROUNDS >> 1].toFixed(2)));
    results[name] = { before, after };
  }
  return results;
}
