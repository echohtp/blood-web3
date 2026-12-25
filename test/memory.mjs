// Does anything pile up? node --expose-gc test/memory.mjs [seconds]: fresh keys, transactions and replies in a loop, with check
// mode on and off. Prints the heap after each round.
import * as web3 from '@solana/web3.js';
import { check, forget } from '../dist/index.js';

const seconds = Number(process.argv[2] ?? 40);
const { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionMessage, VersionedTransaction } = web3;
let reply;
const connection = new Connection('http://127.0.0.1:1', { fetch: async (_, { body }) => new Response(JSON.stringify({ jsonrpc: '2.0', id: JSON.parse(body).id, result: reply })) });
const key = () => Keypair.generate();

async function round(i) {
  const [from, to] = [key(), key()];
  const blockhash = key().publicKey.toBase58();
  const transfer = SystemProgram.transfer({ fromPubkey: from.publicKey, toPubkey: to.publicKey, lamports: i });
  const old = new Transaction({ feePayer: from.publicKey, blockhash, lastValidBlockHeight: 1 }).add(transfer);
  old.sign(from);
  Transaction.from(old.serialize()).verifySignatures();
  const made = new VersionedTransaction(new TransactionMessage({ payerKey: from.publicKey, recentBlockhash: blockhash, instructions: [transfer] }).compileToV0Message());
  made.sign([from]);
  VersionedTransaction.deserialize(made.serialize());
  PublicKey.findProgramAddressSync([to.publicKey.toBytes()], SystemProgram.programId);
  reply = Array.from({ length: 50 }, () => ({ pubkey: key().publicKey.toBase58(), account: { data: [Buffer.alloc(165, i).toString('base64'), 'base64'], executable: false, lamports: i, owner: blockhash, rentEpoch: 0, space: 165 } }));
  await connection.getProgramAccounts(SystemProgram.programId);
}
const heap = () => { globalThis.gc(); globalThis.gc(); return process.memoryUsage().heapUsed / 2 ** 20; };

const sizes = [];
const end = performance.now() + seconds * 1000;
for (let turn = 0; performance.now() < end; turn++) {
  check(turn % 2 === 1);
  for (let i = 0; i < 400; i++) await round(i);
  sizes.push(heap());
}
check(false);
forget();
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const third = Math.floor(sizes.length / 3);
const [early, late] = [middle(sizes.slice(third, 2 * third)), middle(sizes.slice(-third))];
console.log(JSON.stringify({ rounds: sizes.length * 400, early: +early.toFixed(1), late: +late.toFixed(1), sizes: sizes.map((size) => Math.round(size)).join(' ') }));
if (sizes.length < 9 || late > early * 1.1 + 1) { console.error('The heap grows, or there were too few rounds to tell.'); process.exitCode = 1; }
