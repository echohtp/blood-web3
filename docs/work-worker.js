// Reads the same server reply of 5,000 accounts with web3.js as it comes and with blood-web3, in turns, and times each.
import { Connection, PublicKey, unpatch, patch } from './vendor/solana.js';

const random = (size) => crypto.getRandomValues(new Uint8Array(size));
const program = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const accounts = Array.from({ length: 5000 }, () => ({
  pubkey: new PublicKey(random(32)).toBase58(),
  account: { data: [btoa(String.fromCharCode(...random(165))), 'base64'], executable: false, lamports: 2039280, owner: program.toBase58(), rentEpoch: 18446744073709552000, space: 165 },
}));
const text = JSON.stringify(accounts);
const connection = new Connection('http://127.0.0.1', { // no request leaves the page
  fetch: async (_, { body }) => ({ ok: true, status: 200, text: async () => `{"jsonrpc":"2.0","id":"${JSON.parse(body).id}","result":${text}}` }),
});
const times = [[], []];
const found = [];
for (let round = -2; round < 5; round++) {
  for (const i of [0, 1]) {
    if (i) patch(); else unpatch();
    const start = performance.now();
    found[i] = await connection.getProgramAccounts(program);
    if (round >= 0) times[i].push(performance.now() - start);
  }
}
const view = ({ pubkey, account }) => `${pubkey.toBase58()} ${account.owner.toBase58()} ${account.lamports} ${account.data.toString('base64')}`;
const [before, after] = found.map((list) => list.map(view));
postMessage({
  same: before.length === 5000 && before.every((t, i) => t === after[i]),
  ms: times.map((t) => t.sort((a, b) => a - b)[2]),
  list: accounts.filter((_, i) => i % 5 === 0).map(({ pubkey }) => pubkey),
});
