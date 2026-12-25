// node bench/rust/data.mjs: writes the replies and swaps that both sides read, into bench/rust/data/. The block is a recent
// one from Solana's public server (BLOCK=file uses a saved reply).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Keypair, PublicKey } from '@solana/web3.js';
import bs58 from 'bs58';

const dir = new URL('./data/', import.meta.url);
mkdirSync(dir, { recursive: true });
const save = (name, text) => writeFileSync(new URL(`${name}.json`, dir), text);
const random = (size) => crypto.getRandomValues(new Uint8Array(size));
const some = (count, make) => Array.from({ length: count }, (_, i) => make(i));
const address = () => new PublicKey(random(32)).toBase58();
const base64 = (size) => Buffer.from(random(size)).toString('base64');
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const account = () => ({ data: [base64(165), 'base64'], executable: false, lamports: 2039280, owner: TOKEN, rentEpoch: '@@', space: 165 });
const reply = (result) => JSON.stringify({ jsonrpc: '2.0', result, id: 0 }).replaceAll('"@@"', '18446744073709551615'); // more than a JavaScript number holds

save('accounts', reply(some(5000, () => ({ pubkey: address(), account: account() }))));
save('hundred', reply({ context: { apiVersion: '4.5.2', slot: 1 }, value: some(100, account) }));
save('signatures', reply(some(1000, () => ({ blockTime: 1766000000, confirmationStatus: 'finalized', err: null, memo: null, signature: bs58.encode(random(64)), slot: 5 }))));

async function recentBlock() {
  const ask = async (method, params) => {
    const response = await fetch('https://api.mainnet-beta.solana.com', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 0, method, params }) });
    if (!response.ok) throw new Error(`${method}: ${response.status}`);
    return response.text();
  };
  const slot = JSON.parse(await ask('getSlot', [{ commitment: 'finalized' }])).result;
  return ask('getBlock', [slot - 20, { encoding: 'json', maxSupportedTransactionVersion: 1, transactionDetails: 'full', rewards: true }]);
}
const block = process.env.BLOCK ? readFileSync(process.env.BLOCK, 'utf8') : await recentBlock();
save('block', block);

const payer = Keypair.generate(); // made up for this test
const programId = address();
save('jobs', JSON.stringify({
  blockTransactions: JSON.parse(block).result.transactions.length, payer: [...payer.secretKey], blockhash: address(), mints: some(200, address),
  swaps: some(200, () => {
    const keys = some(20, (i) => [address(), false, i % 2 === 0]);
    return [0, 4, 8].map((from) => ({ programId, keys: [[payer.publicKey.toBase58(), true, true], ...keys.slice(from, from + 12)], data: base64(40) }));
  }),
}));
