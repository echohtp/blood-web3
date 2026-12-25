// Replies from a Solana server. web3.js checks every field of every reply with general-purpose code, which takes most of the
// time. Here each kind of reply has its own small check. A reply that does not pass goes to web3.js, which then
// accepts it or throws its usual error.
import { decode, decodeMany } from 'blood58';
import { keyMaker } from './bytes.js';
import { copyOf } from './check.js';

const text = (value) => typeof value === 'string';
const number = (value) => typeof value === 'number' && value === value; // eslint-disable-line no-self-compare
const flag = (value) => typeof value === 'boolean';
const present = (value) => value !== undefined;
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const nullable = (check) => (value) => value === null || check(value);
const optional = (check) => (value) => value === undefined || check(value);
const oneOf = (...values) => (value) => values.includes(value);

// Values that web3.js turns into something else. They are noted during the check and changed after it, all or none.
const address = () => false; // text to PublicKey
const base64 = () => false; // [text, 'base64'] to Buffer
const base58 = () => false; // text to Buffer
let notes = []; // object, field, kind, object, field, kind, ...
let fill = false; // older web3.js versions add missing optional fields, as undefined

function pass(check, value, holder, field) {
  if (check === address || check === base58) {
    if (typeof value !== 'string') return false;
  } else if (check === base64) {
    if (!Array.isArray(value) || value.length !== 2 || typeof value[0] !== 'string' || value[1] !== 'base64') return false;
  } else if (check === accountList || check === infoList) {
    if (!isAccountList(value, check === accountList)) return false;
  } else return check(value);
  notes.push(holder, field, check);
  return true;
}

/** Checks the fields that `account` lists, for every entry. Without `keys` the entries are the accounts themselves, or null. */
function isAccountList(entries, keys) {
  if (!Array.isArray(entries)) return false;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (keys && !(isObject(entry) && typeof entry.pubkey === 'string')) return false;
    const info = keys ? entry.account : entry;
    if (info === null && !keys) continue;
    if (!isObject(info)) return false;
    const { data, executable, lamports, owner, rentEpoch } = info;
    if (typeof owner !== 'string' || typeof executable !== 'boolean' || !number(lamports) || !number(rentEpoch)) return false;
    if (!Array.isArray(data) || data.length !== 2 || typeof data[0] !== 'string' || data[1] !== 'base64') return false;
  }
  return true;
}

const list = (check) => (value) => {
  if (!Array.isArray(value)) return false;
  for (let i = 0; i < value.length; i++) if (!pass(check, value[i], value, i)) return false;
  return true;
};

/** The same as list(number), for the long ones. */
const numbers = (value) => {
  if (!Array.isArray(value)) return false;
  for (let i = 0; i < value.length; i++) if (!number(value[i])) return false;
  return true;
};
/** An object used as a table: any names, all values of one kind. */
const table = (check) => (value) => isObject(value) && !Object.hasOwn(value, '__proto__') && Object.values(value).every(check);

const shape = (fields) => {
  const names = Object.keys(fields);
  const checks = Object.values(fields);
  return (value) => {
    if (!isObject(value)) return false;
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      const field = value[name];
      if (field === undefined) {
        if (!checks[i](field)) return false;
        if (fill) value[name] = undefined;
      } else if (!pass(checks[i], field, value, name)) return false;
    }
    return true;
  };
};

const problem = nullable((value) => isObject(value) || text(value));
const withContext = (value) => shape({ context: shape({ slot: number }), value });

const accountWith = (data) => shape({ executable: flag, owner: address, lamports: number, data, rentEpoch: number });
const account = accountWith(base64);
const parsedData = shape({ program: text, parsed: present, space: number });
const parsedOnly = accountWith(parsedData);
const parsedData64 = shape({ executable: flag, owner: address, lamports: number, data: base64, rentEpoch: number });
const parsedAccount = (value) => (Array.isArray(value?.data) ? parsedData64(value) : parsedOnly(value));
const keyed = (check) => list(shape({ pubkey: address, account: check }));
/** Lists of accounts are the biggest replies, so they have a loop of their own: `readAccounts` below, with the same rules. */
const accountList = keyed(account);
const infoList = list(nullable(account));

const signatures = list(shape({ signature: text, slot: number, err: problem, memo: nullable(text), blockTime: optional(nullable(number)) }));

const lookups = list(shape({ accountKey: address, writableIndexes: numbers, readonlyIndexes: numbers }));
const header = shape({ numRequiredSignatures: number, numReadonlySignedAccounts: number, numReadonlyUnsignedAccounts: number });
const compiled = (data) => list(shape({ accounts: numbers, data, programIdIndex: number }));
const message = (data, more) => shape({
  accountKeys: list(address), header, instructions: compiled(data), recentBlockhash: text, addressTableLookups: optional(lookups), ...more,
});
const transaction = (data, more) => shape({ signatures: list(text), message: message(data, more) });

const annotated = list(shape({ pubkey: address, signer: flag, writable: flag, source: optional(oneOf('transaction', 'lookupTable')) }));
const rawInstruction = shape({ accounts: list(address), data: text, programId: address });
const parsedInstruction = shape({ parsed: present, program: text, programId: address });
const eitherInstruction = (value) => isObject(value) && ('accounts' in value) !== ('parsed' in value) && ('accounts' in value ? rawInstruction : parsedInstruction)(value);
const accountsTransaction = shape({ accountKeys: annotated, signatures: list(text) });

/** The checks for what a transaction did. web3.js before 1.95 does not know two of the fields: `late` leaves those out. */
function metaChecks(late) {
  const balances = optional(nullable(list(shape({
    accountIndex: number, mint: text, owner: optional(text), ...(late && { programId: optional(text) }),
    uiTokenAmount: shape({ amount: text, uiAmount: nullable(number), decimals: number, uiAmountString: optional(text) }),
  }))));
  const metaWith = (instructions) => nullable(shape({
    err: problem,
    fee: number,
    innerInstructions: optional(nullable(list(shape({ index: number, instructions })))),
    preBalances: numbers,
    postBalances: numbers,
    logMessages: optional(nullable(list(text))),
    preTokenBalances: balances,
    postTokenBalances: balances,
    loadedAddresses: optional(shape({ writable: list(address), readonly: list(address) })),
    computeUnitsConsumed: optional(number),
    ...(late && { costUnits: optional(number) }),
  }));
  return { meta: metaWith(compiled(text)), parsedMeta: metaWith(list(eitherInstruction)) };
}

const voteAccounts = list(shape({
  votePubkey: text, nodePubkey: text, activatedStake: number, epochVoteAccount: flag, epochCredits: list((value) => numbers(value) && value.length === 3), commission: number, lastVote: number, rootSlot: nullable(number),
}));
const status = shape({ slot: number, confirmations: nullable(number), err: problem, confirmationStatus: optional(oneOf('processed', 'confirmed', 'finalized')) });
const contact = shape({ pubkey: text, gossip: nullable(text), tpu: nullable(text), rpc: nullable(text), version: nullable(text) });
const simulationWith = (more) => withContext(shape({
  err: problem,
  logs: nullable(list(text)),
  accounts: optional(nullable(list(nullable(shape({ executable: flag, owner: text, lamports: number, data: list(text), rentEpoch: optional(number) }))))),
  unitsConsumed: optional(number),
  returnData: optional(nullable(shape({ programId: text, data: (value) => Array.isArray(value) && value.length === 2 && text(value[0]) && value[1] === 'base64' }))),
  ...more,
}));
/** The second one is for older web3.js, which passes the inner instructions on without looking at them. */
const simulations = [simulationWith({ innerInstructions: optional(nullable(list(shape({ index: number, instructions: list(eitherInstruction) })))) }), simulationWith()];

const config = shape({ computeUnitLimit: nullable(number), heapSize: nullable(number), loadedAccountsDataSizeLimit: nullable(number), priorityFee: nullable(number) });

/** The checks for transactions and blocks. Version 1 transactions only where this web3.js knows them. */
function transactionChecks(hasV1, late, commission) {
  const { meta, parsedMeta } = metaChecks(late);
  const rewards = optional(list(shape({
    pubkey: text, lamports: number, postBalance: nullable(number), rewardType: nullable(text), ...(commission && { commission: optional(nullable(number)) }),
  })));
  const blockOf = (entry) => nullable(shape({
    blockhash: text, previousBlockhash: text, parentSlot: number, transactions: list(entry), rewards, blockTime: nullable(number), blockHeight: nullable(number),
  }));
  /** A single transaction without results: older versions refuse it, so they decide. */
  const complete = (check) => (late ? check : (value) => value?.meta !== null && check(value));
  const version = optional(hasV1 ? oneOf(0, 1, 'legacy') : oneOf(0, 'legacy'));
  const configField = hasV1 ? { transactionConfig: optional(nullable(config)) } : null;
  const parsedTransaction = shape({
    signatures: list(text),
    message: shape({ accountKeys: annotated, instructions: list(eitherInstruction), recentBlockhash: text, addressTableLookups: optional(nullable(lookups)), ...configField }),
  });
  const plainEntry = { meta, version };
  const entryLegacy = { ...plainEntry, transaction: transaction(text, configField) };
  const entryV0 = { ...plainEntry, transaction: transaction(base58, configField) };
  const entryV1 = { ...plainEntry, transaction: transaction(base58, { transactionConfig: config }) };
  const parsedEntry = { transaction: parsedTransaction, meta: parsedMeta, version };
  const single = { slot: number, blockTime: optional(nullable(number)) };
  /** Each version of a message needs different work, so look at the version first. */
  const byVersion = (more) => {
    const [v0, v1, legacy] = [entryV0, entryV1, entryLegacy].map((entry) => shape({ ...more, ...entry }));
    return (value) => (value?.version === 0 ? v0 : value?.version === 1 ? v1 : legacy)(value); // eslint-disable-line no-nested-ternary
  };
  const compiledEntry = byVersion();
  const compiledSingle = nullable(complete(byVersion(single)));
  const parsedSingle = nullable(complete(shape({ ...single, ...parsedEntry })));

  const block = blockOf(compiledEntry);
  const parsedBlock = blockOf(shape(parsedEntry));
  const accountsBlock = blockOf(shape({ transaction: accountsTransaction, meta, version }));
  return { compiledSingle, parsedSingle, block, parsedBlock, accountsBlock };
}

// One small reply of each kind, with every field web3.js knows, for the self-check.
const KEY = 'Vote111111111111111111111111111111111111111';
const HASH = '4vJ9JU1bJJE96FWSJKvHsmmFADCg4gpZQff4P3bkLKi';
const sampleAccount = (data) => ({ executable: false, owner: KEY, lamports: 5, data, rentEpoch: 1, space: 3 });
const samples = {
  accounts: () => [{ pubkey: HASH, account: sampleAccount(['AQID', 'base64']) }],
  parsedAccounts: () => [{ pubkey: HASH, account: sampleAccount({ program: 'a', parsed: { b: 1 }, space: 2 }) }, { pubkey: KEY, account: sampleAccount(['AQID', 'base64']) }],
  meta: (instructions) => ({
    err: { a: 1 }, fee: 1, innerInstructions: [{ index: 0, instructions }], preBalances: [1], postBalances: [2], logMessages: ['a'], loadedAddresses: { writable: [KEY], readonly: [HASH] },
    preTokenBalances: [{ accountIndex: 0, mint: KEY, uiTokenAmount: { amount: '1', uiAmount: null, decimals: 0 } }], status: { Ok: null },
  }),
  compiled: () => [{ accounts: [0], data: '2Uw1', programIdIndex: 1, stackHeight: null }],
  lookups: () => [{ accountKey: KEY, writableIndexes: [1], readonlyIndexes: [2] }],
  entries: (hasV1) => [0, 'legacy', ...(hasV1 ? [1] : [])].map((kind) => ({
    version: kind, meta: samples.meta(samples.compiled()),
    transaction: {
      signatures: ['a'],
      message: {
        accountKeys: [HASH, KEY], header: { numRequiredSignatures: 1, numReadonlySignedAccounts: 0, numReadonlyUnsignedAccounts: 1 }, instructions: samples.compiled(), recentBlockhash: HASH,
        ...(kind === 0 ? { addressTableLookups: samples.lookups() } : null),
        ...(kind === 1 ? { transactionConfig: { computeUnitLimit: 1, heapSize: null, loadedAccountsDataSizeLimit: null, priorityFee: 2 } } : null),
      },
    },
  })),
  annotated: () => [{ pubkey: KEY, signer: true, writable: false, source: 'transaction' }, { pubkey: HASH, signer: false, writable: false }],
  parsedEntries: () => {
    const instructions = () => [{ parsed: { a: 1 }, program: 'a', programId: KEY }, { accounts: [HASH], data: '2Uw1', programId: KEY, stackHeight: 1 }];
    return [{
      version: 0, meta: samples.meta(instructions()),
      transaction: { signatures: ['a'], message: { accountKeys: samples.annotated(), instructions: instructions(), recentBlockhash: HASH, addressTableLookups: samples.lookups() } },
    }, { meta: null, transaction: { signatures: [], message: { accountKeys: [], instructions: [], recentBlockhash: HASH } } }];
  },
  block: (transactions) => ({
    blockhash: HASH, previousBlockhash: KEY, parentSlot: 1, transactions, rewards: [{ pubkey: KEY, lamports: 1, postBalance: 2, rewardType: 'fee' }], blockTime: null, blockHeight: 3,
  }),
};
const sampleVotes = () => [{ votePubkey: KEY, nodePubkey: HASH, activatedStake: 1, epochVoteAccount: true, epochCredits: [[1, 2, 3]], commission: 4, lastVote: 5, rootSlot: null, extra: 6 }];
const inContext = (value) => ({ context: { slot: 1, apiVersion: 'a' }, value });

/** Replies with a single value or a few. */
const amount = shape({ amount: text, uiAmount: nullable(number), decimals: number, uiAmountString: optional(text) });
const sampleAmount = () => ({ amount: '1', uiAmount: null, decimals: 0 });
const one = (check, sample) => () => ['plain', check, () => JSON.parse(JSON.stringify(sample))];
const oneInContext = (check, sample) => one(withContext(check), { context: { slot: 1, apiVersion: 'a' }, value: sample });
const smallKinds = {
  getBalanceAndContext: oneInContext(number, 5),
  getLatestBlockhashAndContext: oneInContext(shape({ blockhash: text, lastValidBlockHeight: number }), { blockhash: 'a', lastValidBlockHeight: 1 }),
  isBlockhashValid: oneInContext(flag, true),
  getFeeForMessage: oneInContext(nullable(number), 5),
  sendEncodedTransaction: one(text, 'a'),
  getTokenAccountBalance: oneInContext(amount, sampleAmount()),
  getTokenSupply: oneInContext(amount, sampleAmount()),
  getParsedAccountInfo: () => ['plain', withContext(nullable(parsedAccount)), () => inContext(samples.parsedAccounts()[0].account)],
  getMinimumBalanceForRentExemption: one(number, 5),
  getEpochInfo: one(shape({ epoch: number, slotIndex: number, slotsInEpoch: number, absoluteSlot: number, blockHeight: optional(number), transactionCount: optional(number) }), { epoch: 1, slotIndex: 2, slotsInEpoch: 3, absoluteSlot: 4 }),
  getInflationRate: one(shape({ total: number, validator: number, foundation: number, epoch: number }), { total: 1, validator: 2, foundation: 3, epoch: 4 }),
  getSlot: one(number, 5),
  getSlotLeader: one(text, 'a'),
  getSlotLeaders: () => ['plain', list(address), () => [KEY, HASH]],
  getBlockTime: one(nullable(number), 5),
  getTransactionCount: one(number, 5),
  getFirstAvailableBlock: one(number, 5),
  getMinimumLedgerSlot: one(number, 5),
  getGenesisHash: one(text, 'a'),
  requestAirdrop: one(text, 'a'),
};

const blockSignatures = shape({ blockhash: text, previousBlockhash: text, parentSlot: number, signatures: list(text), blockTime: nullable(number) });
const sampleBlockSignatures = () => ({ blockhash: HASH, previousBlockhash: KEY, parentSlot: 1, signatures: ['a'], blockTime: null });

/**
 * The Connection methods, each as: which kind of reply these arguments give (a name for the self-check, the check or
 * several to choose from, a sample). Undefined: leave it to web3.js.
 */
const kindsFor = (hasV1, { compiledSingle, parsedSingle, block, parsedBlock, accountsBlock }) => ({
  ...smallKinds,
  getProgramAccounts: (_, options) => {
    if (options?.encoding !== undefined && options.encoding !== 'base64') return undefined;
    return options?.withContext === true ? ['context', withContext(accountList), () => inContext(samples.accounts())] : ['plain', accountList, samples.accounts];
  },
  getParsedProgramAccounts: () => ['plain', keyed(parsedAccount), samples.parsedAccounts],
  getAccountInfoAndContext: () => ['plain', withContext(nullable(account)), () => inContext(samples.accounts()[0].account)],
  getMultipleAccountsInfoAndContext: () => ['plain', withContext(infoList), () => inContext([null, samples.accounts()[0].account])],
  getMultipleParsedAccounts: () => ['plain', withContext(list(nullable(parsedAccount))), () => inContext([null, ...samples.parsedAccounts().map((entry) => entry.account)])],
  getTokenAccountsByOwner: () => ['plain', withContext(accountList), () => inContext(samples.accounts())],
  getParsedTokenAccountsByOwner: () => ['plain', withContext(keyed(parsedOnly)), () => inContext(samples.parsedAccounts().slice(0, 1))],
  getSignaturesForAddress: () => ['plain', signatures, () => [{ signature: 'a', slot: 1, err: null, memo: null }, { signature: 'b', slot: 2, err: { a: 1 }, memo: 'c', blockTime: 3, confirmationStatus: 'finalized' }]],
  getTransaction: () => ['plain', compiledSingle, () => ({ slot: 1, ...samples.entries()[0] }), build],
  getTransactions: () => ['plain', compiledSingle, () => ({ slot: 1, blockTime: 2, ...samples.entries()[1] }), build],
  getParsedTransaction: () => ['plain', parsedSingle, () => ({ slot: 1, ...samples.parsedEntries()[0] })],
  getParsedTransactions: () => ['plain', parsedSingle, () => ({ slot: 1, blockTime: 2, ...samples.parsedEntries()[0] })],
  getBlock: (_, options) => {
    if (options?.transactionDetails === 'accounts') return ['accounts', accountsBlock, () => samples.block([{ version: 0, transaction: { accountKeys: samples.annotated(), signatures: ['a'] }, meta: samples.meta(samples.compiled()) }])];
    return options?.transactionDetails === undefined || options.transactionDetails === 'full' ? ['full', block, () => samples.block(samples.entries(hasV1)), buildAll] : undefined;
  },
  getBlockSignatures: () => ['plain', blockSignatures, sampleBlockSignatures],
  getConfirmedBlockSignatures: () => ['plain', blockSignatures, sampleBlockSignatures],
  getBlocks: () => ['plain', numbers, () => [1, 2]],
  getSignatureStatuses: () => ['plain', withContext(list(nullable(status))), () => inContext([null, { slot: 1, confirmations: null, err: { a: 1 }, status: 2 }, { slot: 1, confirmations: 2, err: null, confirmationStatus: 'confirmed' }])],
  getLeaderSchedule: () => ['plain', table(numbers), () => ({ [KEY]: [1, 2], [HASH]: [] })],
  getBlockProduction: () => ['plain', withContext(shape({ byIdentity: table(numbers), range: shape({ firstSlot: number, lastSlot: number }) })), () => inContext({ byIdentity: { [KEY]: [1, 2] }, range: { firstSlot: 1, lastSlot: 2 } })],
  getVoteAccounts: () => ['plain', shape({ current: voteAccounts, delinquent: voteAccounts }), () => ({ current: sampleVotes(), delinquent: [] })],
  getClusterNodes: () => ['plain', list(contact), () => [{ pubkey: KEY, gossip: 'a', tpu: null, rpc: null, version: '1', extra: 2 }]],
  getRecentPrioritizationFees: () => ['plain', list(shape({ slot: number, prioritizationFee: number })), () => [{ slot: 1, prioritizationFee: 2 }]],
  getRecentPerformanceSamples: () => ['plain', list(shape({ slot: number, numTransactions: number, numSlots: number, samplePeriodSecs: number })), () => [{ slot: 1, numTransactions: 2, numSlots: 3, samplePeriodSecs: 4, numNonVoteTransactions: 5 }]],
  getInflationReward: () => ['plain', list(nullable(shape({ epoch: number, effectiveSlot: number, amount: number, postBalance: number, commission: optional(nullable(number)) }))), () => [null, { epoch: 1, effectiveSlot: 2, amount: 3, postBalance: 4 }]],
  getSupply: () => ['plain', withContext(shape({ total: number, circulating: number, nonCirculating: number, nonCirculatingAccounts: list(address) })), () => inContext({ total: 1, circulating: 2, nonCirculating: 3, nonCirculatingAccounts: [KEY] })],
  getLargestAccounts: () => ['plain', withContext(list(shape({ lamports: number, address }))), () => inContext([{ lamports: 1, address: KEY }])],
  getTokenLargestAccounts: () => ['plain', withContext(list(shape({ address, amount: text, uiAmount: nullable(number), decimals: number, uiAmountString: optional(text) }))), () => inContext([{ address: KEY, amount: '1', uiAmount: null, decimals: 0 }])],
  /** Only for version 0 transactions: the older kind signs and asks for a blockhash on the way. */
  simulateTransaction: (transaction) => (isObject(transaction) && 'message' in transaction ? ['plain', simulations, () => inContext({
    err: { a: 1 }, logs: ['a'], accounts: [null, { executable: false, owner: KEY, lamports: 1, data: ['AQID', 'base64'] }], returnData: { programId: KEY, data: ['AQID', 'base64'] },
    innerInstructions: [{ index: 0, instructions: [{ parsed: { a: 1 }, program: 'a', programId: KEY }, { accounts: [HASH], data: '2Uw1', programId: KEY, stackHeight: 1 }] }],
  })] : undefined),
  getParsedBlock: (_, options) => (options?.transactionDetails === undefined || options.transactionDetails === 'full' ? ['full', parsedBlock, () => samples.block(samples.parsedEntries())] : undefined),
});

/** Live updates, as: name, check, what web3.js passes on, sample. */
const updates = {
  _wsOnAccountNotification: [account, (value) => value, () => samples.accounts()[0].account],
  _wsOnProgramAccountNotification: [shape({ pubkey: address, account }), ({ pubkey, account: info }) => ({ accountId: pubkey, accountInfo: info }), () => samples.accounts()[0]],
  _wsOnLogsNotification: [shape({ err: problem, logs: list(text), signature: text }), (value) => value, () => ({ err: null, logs: ['a'], signature: 'b' })],
};
for (const update of Object.values(updates)) update[0] = shape({ subscription: number, result: withContext(update[0]) });

/** Turns a checked transaction into what web3.js returns for it. */
function build(result, { Message, MessageV0, MessageV1 }) {
  if (result === null) return null;
  const { message: reply } = result.transaction;
  if (result.version !== 0 && result.version !== 1) return { ...result, transaction: { ...result.transaction, message: new Message(reply) } };
  const parts = {
    header: reply.header,
    staticAccountKeys: reply.accountKeys,
    recentBlockhash: reply.recentBlockhash,
    compiledInstructions: reply.instructions.map(({ programIdIndex, accounts, data }) => ({ programIdIndex, accountKeyIndexes: accounts, data })),
  };
  const made = result.version === 0 ? new MessageV0({ ...parts, addressTableLookups: reply.addressTableLookups }) : new MessageV1({ ...parts, transactionConfig: reply.transactionConfig });
  return { ...result, transaction: { ...result.transaction, message: made } };
}

function buildAll(result, web3) {
  if (result === null) return null;
  return {
    ...result,
    transactions: result.transactions.map((entry) => {
      const { meta: info, transaction: made, version: kind } = build(entry, web3);
      return { meta: info, transaction: made, version: kind };
    }),
  };
}

/** The replacements, as [object, name, make(own function, self-check)]. */
export function replies(web3, isSame) {
  const { PublicKey, Connection } = web3;
  const { constructor: Buffer } = new PublicKey(new Uint8Array(32)).toBuffer(); // web3.js's own Buffer, also in browsers
  const keyFrom = keyMaker(PublicKey);

  /** Everything `isAccountList` let through, decoded. Nothing is changed until all addresses are known to be good. */
  function readAccounts(entries, keys) {
    const owners = new Map();
    let last;
    for (const entry of entries) {
      const owner = (keys ? entry.account : entry)?.owner;
      if (owner !== undefined && owner !== last) owners.set(last = owner, undefined);
    }
    const names = [...owners.keys()];
    const ownerBytes = decodeMany(names, 32);
    names.forEach((name, i) => owners.set(name, keyFrom(ownerBytes, i * 32)));
    const bytes = keys ? decodeMany(entries.map((entry) => entry.pubkey), 32) : undefined;
    return () => {
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const info = keys ? entry.account : entry;
        if (info === null) continue;
        info.data = Buffer.from(info.data[0], 'base64');
        info.owner = new PublicKey(owners.get(info.owner));
        if (keys) entry.pubkey = keyFrom(bytes, i * 32);
      }
    };
  }

  /** Checks `value` and changes what needs changing. False, with nothing changed, if anything is unusual. */
  function accept(check, value, fills) {
    notes = [];
    fill = fills;
    try {
      const holder = { value };
      if (!pass(check, value, holder, 'value')) return false;
      if (notes.length === 3 && (notes[2] === accountList || notes[2] === infoList)) {
        readAccounts(notes[0][notes[1]], notes[2] === accountList)();
        return true;
      }
      const known = new Map();
      for (let i = 0; i < notes.length; i += 3) if (notes[i + 2] === address) known.set(notes[i][notes[i + 1]], undefined);
      const texts = [...known.keys()];
      const bytes = decodeMany(texts, 32);
      texts.forEach((name, i) => known.set(name, keyFrom(bytes, i * 32)));
      const made = new Array(notes.length / 3);
      for (let i = 0; i < notes.length; i += 3) {
        const old = notes[i][notes[i + 1]];
        if (notes[i + 2] === address) made[i / 3] = new PublicKey(known.get(old));
        else made[i / 3] = notes[i + 2] === base64 ? Buffer.from(old[0], 'base64') : Buffer.from(decode(old));
      }
      for (let i = 0; i < notes.length; i += 3) notes[i][notes[i + 1]] = made[i / 3];
      return true;
    } catch {
      return false; // for example an address that is not one
    } finally {
      notes = [];
    }
  }

  /** The finished result of one reply, or undefined. */
  function read(reply, check, finish, fills) {
    if (!isObject(reply) || reply.jsonrpc !== '2.0' || typeof reply.id !== 'string' || reply.result === undefined || 'error' in reply) return undefined;
    if (!accept(check, reply.result, fills)) return undefined;
    return finish ? finish(reply.result, web3) : reply.result;
  }

  const replyOf = (result) => ({ jsonrpc: '2.0', id: 'a', result });
  /** This connection, but with another way to reach the server. */
  const answering = (connection, name, answer) => Object.create(connection, { [name]: { value: answer } });

  const hasV1 = typeof web3.MessageV1 === 'function';
  const versions = [transactionChecks(hasV1, true, true), transactionChecks(hasV1, false, true), transactionChecks(hasV1, false, false)]; // newest first
  const kinds = kindsFor(hasV1, Object.fromEntries(Object.keys(versions[0]).map((name) => [name, versions.map((checks) => checks[name])])));
  const methods = Object.entries(kinds).map(([name, kindOf]) => [Connection.prototype, name, (own, compare) => {
    const modes = new Map(); // kind of reply: { check, fills: add missing fields? }, or null if the self-check failed
    const isBatch = name.endsWith('Transactions');
    const channel = isBatch ? '_rpcBatchRequest' : '_rpcRequest';
    const readAll = (reply, check, finish, fills) => {
      if (!isBatch) return read(reply, check, finish, fills);
      const made = Array.isArray(reply) ? reply.map((one) => read(one, check, finish, fills)) : [undefined];
      return made.includes(undefined) ? undefined : made;
    };
    const wrap = (result) => (isBatch ? [replyOf(result)] : replyOf(result));

    return async function (...args) { // eslint-disable-line func-names
      const kind = kindOf(...args);
      if (kind === undefined || modes.get(kind[0]) === null || this._buildArgs !== Connection.prototype._buildArgs) return own.apply(this, args);
      const [id, checks, sample, finish] = kind;
      if (!modes.has(id)) {
        let expected;
        try {
          expected = await own.apply(answering(this, channel, async () => wrap(sample())), args);
        } catch {
          return own.apply(this, args); // these arguments do not work: web3.js says why
        }
        const options = [checks].flat().flatMap((check) => [{ check, fills: false }, { check, fills: true }]);
        modes.set(id, options.find(({ check, fills }) => isSame(expected, readAll(wrap(sample()), check, finish, fills))) ?? null);
        if (modes.get(id) === null) return own.apply(this, args);
      }
      const { check, fills } = modes.get(id);
      // web3.js makes the request. A reply that is read here stops it there, with the result as `done`.
      const done = {};
      try {
        return await own.apply(answering(this, channel, async (...request) => {
          const reply = await this[channel](...request);
          const copy = copyOf(reply); // check mode: web3.js reads the reply too
          const result = readAll(copy ?? reply, check, finish, fills);
          if (result === undefined) return reply;
          done.result = result;
          done.compared = copy !== undefined;
          if (done.compared) return reply;
          throw done;
        }), args).then((value) => {
          if (done.compared) compare({ value: done.result }, { value });
          return value;
        });
      } catch (error) {
        if (error === done) return done.result;
        if (done.compared) compare({ value: done.result }, { error });
        throw error;
      }
    };
  }]);

  const live = Object.entries(updates).map(([name, [check, passOn, sample]]) => [Connection.prototype, name, (own, compare) => {
    let mode;
    const run = (connection, update, fills) => {
      if (!accept(check, update, fills)) return false;
      const { subscription, result } = update;
      connection._handleServerNotification(subscription, [passOn(result.value), result.context]);
      return true;
    };
    /** What web3.js passes on for the sample. */
    const seen = (job) => {
      let call;
      job({ _handleServerNotification: (...args) => { call = args; } }, { subscription: 1, result: inContext(sample()) });
      return call;
    };
    return function (update) { // eslint-disable-line func-names
      if (mode === undefined) {
        const expected = seen((target, made) => own.call(target, made));
        mode = [false, true].find((fills) => isSame(expected, seen((target, made) => run(target, made, fills)))) ?? null;
      }
      const copy = mode === null ? undefined : copyOf(update); // check mode: web3.js reads the update too
      if (copy !== undefined) {
        let mine;
        const isRead = run({ _handleServerNotification: (...args) => { mine = args; } }, copy, mode);
        const pass = (...args) => {
          if (isRead) compare({ value: mine }, { value: args });
          this._handleServerNotification(...args);
        };
        own.call(Object.create(this, { _handleServerNotification: { value: pass } }), update);
      } else if (mode === null || !run(this, update, mode)) own.call(this, update);
    };
  }]);
  return [...methods, ...live];
}
