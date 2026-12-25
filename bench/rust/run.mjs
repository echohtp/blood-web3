// web3.js, web3.js with blood-web3, and Rust's official solana-rpc-client, on the same data. First: node bench/rust/data.mjs
// node bench/rust/run.mjs           builds and runs both sides three times, in turns (needs cargo)
// Add --save to put the figures into bench/rust.json, which the page and the README are made from.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import * as web3 from '@solana/web3.js';
import { getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { patch, unpatch } from '../../dist/index.js';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const read = (name) => readFileSync(here(`data/${name}.json`), 'utf8');
const { Connection, Keypair, PublicKey, Transaction, TransactionInstruction, TransactionMessage, VersionedTransaction } = web3;

/** Answers at once with a saved reply. */
function server(name) {
  const [, start, end] = read(name).match(/^([^]*"id":)[^,}"]+(\}\s*)$/) ?? [];
  if (start === undefined) throw new Error(`data/${name}.json should end with its id`);
  return new Connection('http://127.0.0.1:1', { fetch: async (_, { body }) => ({ ok: true, status: 200, text: async () => `${start}"${JSON.parse(body).id}"${end}` }) });
}

function jobs() {
  const [accounts, hundred, signatures, block] = ['accounts', 'hundred', 'signatures', 'block'].map(server);
  const data = JSON.parse(read('jobs'));
  const payer = Keypair.fromSecretKey(Uint8Array.from(data.payer));
  const mints = data.mints.map((mint) => new PublicKey(mint));
  const swaps = data.swaps.map((list) => list.map(({ programId, keys, data: text }) => new TransactionInstruction({
    programId: new PublicKey(programId), keys: keys.map(([pubkey, isSigner, isWritable]) => ({ pubkey: new PublicKey(pubkey), isSigner, isWritable })), data: Buffer.from(text, 'base64'),
  })));
  const { blockhash: recentBlockhash } = data;
  const v0 = (instructions) => {
    const made = new VersionedTransaction(new TransactionMessage({ payerKey: payer.publicKey, recentBlockhash, instructions }).compileToV0Message());
    made.sign([payer]);
    return made.serialize();
  };
  const legacy = (instructions) => {
    const made = new Transaction({ feePayer: payer.publicKey, recentBlockhash }).add(...instructions);
    made.sign(payer);
    return made.serialize();
  };
  const wires = swaps.map(v0);
  return {
    accounts: [() => accounts.getProgramAccounts(TOKEN_PROGRAM_ID), 1],
    hundred: [() => hundred.getMultipleAccountsInfo(mints.slice(0, 100)), 1],
    signatures: [() => signatures.getSignaturesForAddress(TOKEN_PROGRAM_ID), 1],
    block: [() => block.getBlock(1, { maxSupportedTransactionVersion: 1 }), 1],
    swapV0: [(i) => v0(swaps[i]), 200],
    swapLegacy: [(i) => legacy(swaps[i]), 200],
    readV0: [(i) => VersionedTransaction.deserialize(wires[i]), 200],
    tokenAddress: [(i) => getAssociatedTokenAddressSync(mints[i], payer.publicKey), 200],
    check: mints.slice(0, 3).map((mint) => getAssociatedTokenAddressSync(mint, payer.publicKey).toBase58()).join(),
  };
}

/** Median of nine rounds after four to warm up, microseconds per call: [web3.js, with blood-web3]. */
async function javascript({ check, ...list }) {
  const out = {};
  for (const [name, [job, count]] of Object.entries(list)) {
    const times = [[], []];
    for (let round = -4; round < 9; round++) {
      for (const kind of [0, 1]) {
        if (kind) patch(); else unpatch();
        await job(0); // not timed: blood-web3 then also compares itself with web3.js, which an app does once
        const start = performance.now();
        for (let i = 0; i < count; i++) {
          const result = job(i);
          if (result instanceof Promise) await result;
        }
        if (round >= 0) times[kind].push(((performance.now() - start) * 1000) / count);
      }
    }
    out[name] = times.map((t) => t.sort((a, b) => a - b)[4]);
  }
  return out;
}

const cargo = process.env.CARGO ?? 'cargo';
const target = process.env.CARGO_TARGET_DIR ?? here('target');
execFileSync(cargo, ['build', '--release', '--locked', '--manifest-path', here('Cargo.toml')], { stdio: 'inherit', env: { ...process.env, CARGO_TARGET_DIR: target } });
const list = jobs();
const runs = [];
for (let i = 0; i < 3; i++) {
  const js = await javascript(list);
  const rust = JSON.parse(execFileSync(`${target}/release/bench`, [here('data')], { encoding: 'utf8' }));
  if (rust.check !== list.check) throw new Error('Rust and JavaScript found different token addresses');
  runs.push({ js, rust });
}
const middle = (values) => Number(values.sort((a, b) => a - b)[1].toFixed(2));
const NAMES = {
  accounts: 'load 5,000 accounts', block: 'read a real mainnet block', signatures: 'read 1,000 signatures', hundred: 'read 100 accounts',
  swapV0: 'build, sign, serialize a swap (v0)', swapLegacy: 'build, sign, serialize a swap (legacy)', readV0: 'read a v0 transaction from bytes', tokenAddress: 'find one token address',
};
const result = Object.fromEntries(Object.entries(NAMES).map(([key, name]) => [name, { before: middle(runs.map((r) => r.js[key][0])), after: middle(runs.map((r) => r.js[key][1])), rust: middle(runs.map((r) => r.rust[key])) }]));
console.log(`Microseconds per call on ${cpus()[0].model}, Node ${process.versions.node}: web3.js, with blood-web3, Rust`);
for (const [name, { before, after, rust }] of Object.entries(result)) console.log(name.padEnd(42), ...[before, after, rust].map((us) => us.toFixed(2).padStart(11)));
if (process.argv.includes('--save')) {
  const client = readFileSync(here('Cargo.toml'), 'utf8').match(/solana-rpc-client = "=([\d.]+)"/)[1];
  writeFileSync(here('../rust.json'), `${JSON.stringify({ date: new Date().toISOString().slice(0, 10), machine: cpus()[0].model, node: process.versions.node, client, unit: 'microseconds per call, median of three runs of nine rounds', jobs: result }, null, 2)}\n`);
}
