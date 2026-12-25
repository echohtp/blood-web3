// Reads real blocks, transactions, accounts and live updates from a Solana server with check mode on, so web3.js and
// blood-web3 read every reply and the two results are compared. Reads only, about one request a second.
// node test/soak.mjs [minutes] [url]
import { setTimeout as sleep } from 'node:timers/promises';
import * as web3 from '@solana/web3.js';
import { check, unpatch } from '../dist/index.js';

const minutes = Number(process.argv[2] ?? 1);
const connection = new web3.Connection(process.argv[3] ?? 'https://api.mainnet-beta.solana.com', { commitment: 'confirmed', disableRetryOnRateLimit: true });
const { PublicKey, Transaction, TransactionMessage, VersionedTransaction } = web3;
const differences = [];
const wrong = (name, where) => { differences.push(`${name} ${where}`); console.log(`DIFFERENT: ${name} ${where}`); };
check({ report: ({ name, where }) => wrong(name, where) });

const count = { blocks: 0, transactions: 0, accounts: 0, updates: 0 };
const calls = {}; // name: [answered, refused by the server]
const refusals = new Map();
async function ask(name, ...args) {
  await sleep(700 + Math.random() * 600);
  const entry = calls[name] ??= [0, 0];
  try {
    const result = await connection[name](...args);
    entry[0]++;
    return result;
  } catch (error) {
    entry[1]++;
    const text = String(error.message).replace(/\s+/g, ' ').slice(0, 160);
    refusals.set(`${name}: ${text}`, (refusals.get(`${name}: ${text}`) ?? 0) + 1);
    if (/429|403/.test(text)) await sleep(8000);
    return undefined;
  }
}
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const some = (list, n) => [...new Set(Array.from({ length: n }, () => pick(list)))];
const same = (a, b) => a.length === b.length && a.every((byte, i) => byte === b[i]);
const VERSIONS = { maxSupportedTransactionVersion: web3.MessageV1 ? 1 : 0 };
const TOKEN = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const USDC = new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
const tables = new Map();

/** Every transaction of a block as bytes: read, written again, taken apart and built again. */
async function wires(slot) {
  await sleep(1000);
  const reply = await connection._rpcRequest('getBlock', [slot, { encoding: 'base64', transactionDetails: 'full', rewards: false, commitment: 'confirmed', ...VERSIONS }]).catch(() => undefined);
  for (const { transaction: [text], version } of reply?.result?.transactions ?? []) {
    const wire = Buffer.from(text, 'base64');
    const made = VersionedTransaction.deserialize(wire);
    count.transactions++;
    if (version === 1) continue; // web3.js cannot write these
    if (!same(made.serialize(), wire)) wrong('VersionedTransaction', `${slot} written differently`);
    if (version !== 'legacy') {
      if (made.message.addressTableLookups.length === 0) new TransactionMessage(TransactionMessage.decompile(made.message)).compileToV0Message().serialize();
      continue;
    }
    const old = Transaction.from(wire);
    if (!old.verifySignatures()) wrong('Transaction.verifySignatures', `${slot} refused a good one`);
    if (!same(old.serialize(), wire)) wrong('Transaction', `${slot} written differently`);
    old.recentBlockhash = USDC.toBase58(); // changed: has to be built again
    old.serializeMessage();
  }
}

const listeners = [];
async function live() {
  const seen = () => { count.updates++; };
  listeners.push(
    ['removeAccountChangeListener', connection.onAccountChange(web3.SYSVAR_CLOCK_PUBKEY, seen)],
    ['removeOnLogsListener', connection.onLogs(USDC, seen)],
    ['removeProgramAccountChangeListener', connection.onProgramAccountChange(new PublicKey('Vote111111111111111111111111111111111111111'), seen)],
  );
}

const end = Date.now() + minutes * 60000;
setTimeout(() => { // these are more than a thousand a second: enough after a minute
  const [name, id] = listeners.pop();
  connection[name](id).catch(() => {});
}, 60000).unref();
let rounds = 0;
const report = () => console.log(JSON.stringify({ minutes: Number(((Date.now() - end) / 60000 + minutes).toFixed(1)), rounds, ...count, different: differences.length, heapMB: Math.round(process.memoryUsage().heapUsed / 1e6), calls: Object.fromEntries(Object.entries(calls).map(([name, [yes, no]]) => [name, no ? `${yes} (${no} refused)` : yes])) }));
await live();
while (Date.now() < end) {
  rounds++;
  const slot = (await ask('getSlot')) - 40 - Math.floor(Math.random() * 5000);
  if (!(slot > 0)) continue;
  const block = await ask('getBlock', slot, VERSIONS);
  if (!block) continue;
  count.blocks++;
  count.transactions += block.transactions.length;
  const signatures = block.transactions.map(({ transaction }) => transaction.signatures[0]);
  const keys = block.transactions.flatMap(({ transaction: { message } }) => message.staticAccountKeys ?? message.accountKeys);
  const programs = block.transactions.flatMap(({ transaction: { message } }) => (message.compiledInstructions ?? []).map(({ programIdIndex }) => (message.staticAccountKeys ?? message.accountKeys)[programIdIndex]).filter(Boolean));
  await wires(slot);
  const parsed = await ask('getParsedBlock', slot, VERSIONS);
  count.transactions += parsed?.transactions.length ?? 0;
  await ask('getBlockSignatures', slot, 'confirmed');
  for (const one of some(signatures, 3)) { await ask('getTransaction', one, VERSIONS); await ask('getParsedTransaction', one, VERSIONS); count.transactions += 2; }
  await ask('getSignatureStatuses', some(signatures, 200), { searchTransactionHistory: true });
  for (const name of ['getMultipleAccountsInfo', 'getMultipleParsedAccounts']) { const list = some(keys, 90); await ask(name, list); count.accounts += list.length; }
  await ask('getSignaturesForAddress', pick(programs) ?? TOKEN, { limit: 1000 });
  const owner = pick(keys);
  await ask('getTokenAccountsByOwner', owner, { programId: TOKEN });
  await ask('getParsedTokenAccountsByOwner', owner, { programId: TOKEN });
  await ask('getAccountInfo', owner);
  await ask('getParsedAccountInfo', pick(keys));
  await ask('getBalance', owner);
  await ask('getBlockTime', slot);
  const latest = await ask('getLatestBlockhash');
  if (latest) await ask('isBlockhashValid', latest.blockhash);
  const again = block.transactions.map(({ transaction: { message, signatures: list } }) => ({ message, list })).filter(({ message }) => message.version === 0 || message.version === 'legacy');
  if (again.length) {
    const made = new VersionedTransaction(pick(again).message);
    await ask('simulateTransaction', made, { sigVerify: false, replaceRecentBlockhash: true, innerInstructions: true });
    await ask('getFeeForMessage', made.message);
  }
  for (const { accountKey } of again.flatMap(({ message }) => message.addressTableLookups ?? []).slice(0, 2)) if (!tables.has(accountKey.toBase58())) tables.set(accountKey.toBase58(), await ask('getAddressLookupTable', accountKey));
  if (rounds % 8 === 1) {
    await ask('getVoteAccounts');
    await ask('getLeaderSchedule');
    await ask('getClusterNodes');
    await ask('getEpochInfo');
    await ask('getSupply', { excludeNonCirculatingAccountsList: false });
    await ask('getLargestAccounts');
    await ask('getTokenLargestAccounts', USDC);
    await ask('getTokenSupply', USDC);
    await ask('getInflationRate');
    await ask('getInflationReward', some(keys, 5));
    await ask('getBlockProduction');
    await ask('getBlocks', slot, slot + 50);
    await ask('getRecentPerformanceSamples', 50);
    await ask('getRecentPrioritizationFees');
    await ask('getMinimumBalanceForRentExemption', 165);
    await ask('getSlotLeaders', slot, 100);
    await ask('getSlotLeader');
    await ask('getTransactionCount');
    await ask('getFirstAvailableBlock');
    await ask('getMinimumLedgerSlot');
    await ask('getGenesisHash');
    await ask('getProgramAccounts', new PublicKey('Feature111111111111111111111111111111111111'));
    await ask('getParsedProgramAccounts', new PublicKey('Config1111111111111111111111111111111111111'));
  }
  if (rounds % 5 === 1) report();
}
for (const [name, id] of listeners) await Promise.race([connection[name](id), sleep(3000)]).catch(() => {});
report();
for (const [text, times] of refusals) console.log(`refused ${times} times: ${text}`);
console.log(differences.length ? `${differences.length} differences` : 'no differences');
check(false);
unpatch();
process.exit(differences.length ? 1 : 0);
