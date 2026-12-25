// Replies from a Solana server. web3.js checks every field of every reply with general-purpose code, which takes most of the
// time. Here each kind of reply has its own small check. A reply that does not pass goes to web3.js, which then
// accepts it or throws its usual error.
import { decode, decodeMany } from 'blood58';
import { keyMaker } from './bytes.js';
import { wanted } from './install.js';

const BAD = Symbol('not a reply this file reads');
const LATER = Symbol('an address, see `later`');

// A check returns what web3.js would make of a value, or BAD. It does not change the value (one exception: a fresh list of accounts). Like web3.js it copies every object
// and list it looks into, because the reply can belong to a cache or to another listener. A reply that nobody else can have
// (`isFresh`) is only copied where something in it changes.
const text = (value) => (typeof value === 'string' ? value : BAD);
const isNumber = (value) => typeof value === 'number' && value === value; // eslint-disable-line no-self-compare
const number = (value) => (isNumber(value) ? value : BAD);
const flag = (value) => (typeof value === 'boolean' ? value : BAD);
const present = (value) => (value === undefined ? BAD : value);
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const nullable = (check) => (value) => (value === null ? null : check(value));
const optional = (check) => (value) => (value === undefined ? undefined : check(value));
const oneOf = (...values) => (value) => (values.includes(value) ? value : BAD);

let web; // what belongs to the web3.js copy at work: { Buffer, keyFrom }
let isFresh = false;
let fill = false; // older web3.js versions add missing optional fields, as undefined
let later = []; // object, field, object, field, ...: texts to turn into keys, all at once at the end

/** Could be an address: the rest shows when it is decoded. A line break at the end would get past the batch decoder. */
const isAddress = (value) => typeof value === 'string' && value.length > 31 && value.length < 45 && value.charCodeAt(value.length - 1) !== 10;
const address = (value) => (isAddress(value) ? LATER : BAD); // text to PublicKey
const isBase64 = (value) => Array.isArray(value) && value.length === 2 && typeof value[0] === 'string' && value[1] === 'base64';
const base64 = (value) => (isBase64(value) ? web.Buffer.from(value[0], 'base64') : BAD); // [text, 'base64'] to Buffer
const base58 = (value) => (typeof value === 'string' ? web.Buffer.from(decode(value)) : BAD); // text to Buffer

/** Every check for a list of accounts in one loop: the same rules as `list(account)`, or `list(nullable(account))` without keys. */
function isAccountList(entries, keys) {
  if (!Array.isArray(entries)) return false;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (keys && !(isObject(entry) && isAddress(entry.pubkey))) return false;
    const info = keys ? entry.account : entry;
    if (info === null && !keys) continue;
    if (!isObject(info)) return false;
    const { data, executable, lamports, owner, rentEpoch } = info;
    if (!isAddress(owner) || typeof executable !== 'boolean' || !isNumber(lamports) || !isNumber(rentEpoch) || !isBase64(data)) return false;
  }
  return true;
}

/** Lists of accounts are the biggest replies, so they have a loop of their own. */
const accounts = (keys) => (entries) => {
  if (!isAccountList(entries, keys)) return BAD;
  const { Buffer, keyFrom } = web;
  const owners = new Map();
  let last;
  for (const entry of entries) {
    const owner = (keys ? entry.account : entry)?.owner;
    if (owner !== undefined && owner !== last) owners.set(last = owner, 0);
  }
  const names = [...owners.keys()];
  const ownerBytes = decodeMany(names, 32);
  names.forEach((name, i) => owners.set(name, i * 32));
  const bytes = keys ? decodeMany(entries.map((entry) => entry.pubkey), 32) : undefined;
  // Everything in the list is fine, and it is the last part of a reply: a fresh one can change in place.
  const made = isFresh ? entries : entries.map((entry) => (keys ? { ...entry, account: { ...entry.account } } : entry && { ...entry }));
  for (let i = 0; i < made.length; i++) {
    const info = keys ? made[i].account : made[i];
    if (info === null) continue;
    info.data = Buffer.from(info.data[0], 'base64');
    info.owner = keyFrom(ownerBytes, owners.get(info.owner));
    if (keys) made[i].pubkey = keyFrom(bytes, i * 32);
  }
  return made;
};
const accountList = accounts(true);
const infoList = accounts(false);

const list = (check) => (value) => {
  if (!Array.isArray(value)) return BAD;
  let made = isFresh ? value : value.slice();
  for (let i = 0; i < value.length; i++) {
    const read = check(value[i]);
    if (read === value[i]) continue;
    if (read === BAD) return BAD;
    if (made === value) made = value.slice();
    if (read === LATER) later.push(made, i);
    else made[i] = read;
  }
  return made;
};

/** The same as list(number), for the long ones. */
const numbers = (value) => {
  if (!Array.isArray(value)) return BAD;
  for (let i = 0; i < value.length; i++) if (!isNumber(value[i])) return BAD;
  return isFresh ? value : value.slice();
};
/** An object used as a table: any names, all values of one kind. */
const table = (check) => (value) => {
  if (!isObject(value) || Object.hasOwn(value, '__proto__')) return BAD;
  const made = isFresh ? value : { ...value };
  for (const name of Object.keys(made)) {
    const read = check(made[name]);
    if (read === BAD) return BAD;
    if (read !== made[name]) made[name] = read; // not in a fresh one: `check` is for lists of numbers
  }
  return made;
};

const shape = (fields) => {
  const names = Object.keys(fields);
  const checks = Object.values(fields);
  return (value) => {
    if (!isObject(value)) return BAD;
    let made = isFresh ? value : { ...value };
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      const field = made[name];
      const read = checks[i](field);
      if (read === field && !(fill && read === undefined)) continue;
      if (read === BAD) return BAD;
      if (made === value) made = { ...value };
      if (read === LATER) later.push(made, name);
      else made[name] = read;
    }
    return made;
  };
};

const problem = nullable((value) => (isObject(value) ? { ...value } : text(value)));
const withContext = (value) => shape({ context: shape({ slot: number }), value });

const accountWith = (data) => shape({ executable: flag, owner: address, lamports: number, data, rentEpoch: number });
const account = accountWith(base64);
const parsedData = shape({ program: text, parsed: present, space: number });
const parsedOnly = accountWith(parsedData);
const parsedData64 = shape({ executable: flag, owner: address, lamports: number, data: base64, rentEpoch: number });
const parsedAccount = (value) => (Array.isArray(value?.data) ? parsedData64(value) : parsedOnly(value));
const keyed = (check) => list(shape({ pubkey: address, account: check }));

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
const eitherInstruction = (value) => (isObject(value) && ('accounts' in value) !== ('parsed' in value) ? ('accounts' in value ? rawInstruction : parsedInstruction)(value) : BAD);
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
  votePubkey: text, nodePubkey: text, activatedStake: number, epochVoteAccount: flag, epochCredits: list((value) => (value?.length === 3 ? numbers(value) : BAD)), commission: number, lastVote: number, rootSlot: nullable(number),
}));
const status = shape({ slot: number, confirmations: nullable(number), err: problem, confirmationStatus: optional(oneOf('processed', 'confirmed', 'finalized')) });
const contact = shape({ pubkey: text, gossip: nullable(text), tpu: nullable(text), rpc: nullable(text), version: nullable(text) });
const simulationWith = (more) => withContext(shape({
  err: problem,
  logs: nullable(list(text)),
  accounts: optional(nullable(list(nullable(shape({ executable: flag, owner: text, lamports: number, data: list(text), rentEpoch: optional(number) }))))),
  unitsConsumed: optional(number),
  returnData: optional(nullable(shape({ programId: text, data: (value) => (isBase64(value) ? value.slice() : BAD) }))),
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
  const complete = (check) => (late ? check : (value) => (value?.meta === null ? BAD : check(value)));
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
  const { transaction: made, version: kind } = result;
  const { message: reply } = made;
  if (kind !== 0 && kind !== 1) made.message = new Message(reply);
  else {
    const parts = {
      header: reply.header,
      staticAccountKeys: reply.accountKeys,
      recentBlockhash: reply.recentBlockhash,
      compiledInstructions: reply.instructions.map(({ programIdIndex, accounts: accountKeyIndexes, data }) => ({ programIdIndex, accountKeyIndexes, data })),
    };
    made.message = kind === 0 ? new MessageV0({ ...parts, addressTableLookups: reply.addressTableLookups }) : new MessageV1({ ...parts, transactionConfig: reply.transactionConfig });
  }
  return result;
}

function buildAll(result, web3) {
  if (result === null) return null;
  const { transactions } = result;
  for (let i = 0; i < transactions.length; i++) {
    const { meta: info, transaction: made, version: kind } = build(transactions[i], web3);
    transactions[i] = { meta: info, transaction: made, version: kind };
  }
  return result;
}

/**
 * Calls a method of `connection` with `answer` in the place of the function that sends requests, for its first request only. It is
 * put back as soon as that one is asked for, so nothing else that runs meanwhile sees it.
 */
function through(connection, channel, answer, own, args) {
  const { value: before } = Object.getOwnPropertyDescriptor(connection, channel);
  const instead = (...request) => {
    connection[channel] = before;
    return answer(request);
  };
  connection[channel] = instead;
  try {
    return own.apply(connection, args);
  } finally {
    if (connection[channel] === instead) connection[channel] = before;
  }
}

/** Can `through` work here? Not if the connection is locked, or a proxy that answers by itself. */
function isOpen(connection, channel) {
  const slot = Object.getOwnPropertyDescriptor(connection, channel);
  return slot !== undefined && slot.writable === true && connection[channel] === slot.value && typeof slot.value === 'function';
}

/** The replacements, as [object, name, make(own function, self-check)]. */
export function replies(web3, isSame) {
  const { PublicKey, Connection } = web3;
  const { constructor: Buffer } = new PublicKey(new Uint8Array(32)).toBuffer(); // web3.js's own Buffer, also in browsers
  const mine = { Buffer, keyFrom: keyMaker(PublicKey) };

  /** What web3.js would make of `value`, or BAD if anything is unusual. `value` itself does not change. */
  function accept(check, value, fills, finish, fresh = false) {
    web = mine;
    isFresh = fresh;
    fill = fills;
    later = [];
    try {
      const made = check(value);
      if (made === BAD || made === LATER) return BAD;
      if (later.length > 0) {
        const places = new Map(); // address: where its bytes are
        for (let i = 0; i < later.length; i += 2) places.set(later[i][later[i + 1]], 0);
        const texts = [...places.keys()];
        const bytes = decodeMany(texts, 32);
        texts.forEach((name, i) => places.set(name, i * 32));
        for (let i = 0; i < later.length; i += 2) {
          const holder = later[i];
          const field = later[i + 1];
          holder[field] = mine.keyFrom(bytes, places.get(holder[field]));
        }
      }
      return finish ? finish(made, web3) : made;
    } catch {
      return BAD; // for example an address that is not one
    } finally {
      later = [];
    }
  }

  /** The finished result of one reply, or BAD. */
  function read(reply, check, finish, fills, fresh) {
    if (!isObject(reply) || reply.jsonrpc !== '2.0' || typeof reply.id !== 'string' || reply.result === undefined || 'error' in reply) return BAD;
    return accept(check, reply.result, fills, finish, fresh);
  }

  const replyOf = (result) => ({ jsonrpc: '2.0', id: 'a', result });

  const known = new WeakMap(); // functions that send requests: are they the ones every Connection starts with?
  let usual;
  /** Does `send` read each reply from text, for this one call? Then nobody else has it. An app may have put a cache there. */
  function isOwn(connection, channel, send) {
    if (Object.hasOwn(connection._rpcClient ?? {}, 'request')) return false;
    if (!known.has(send)) {
      try {
        usual ??= new Connection('http://127.0.0.1');
        known.set(send, String(send) === String(usual[channel]));
      } catch {
        known.set(send, false);
      }
    }
    return known.get(send);
  }

  const hasV1 = typeof web3.MessageV1 === 'function';
  const versions = [transactionChecks(hasV1, true, true), transactionChecks(hasV1, false, true), transactionChecks(hasV1, false, false)]; // newest first
  const kinds = kindsFor(hasV1, Object.fromEntries(Object.keys(versions[0]).map((name) => [name, versions.map((checks) => checks[name])])));
  const methods = Object.entries(kinds).map(([name, kindOf]) => [Connection.prototype, name, (own, entry) => {
    const modes = new Map(); // kind of reply: { check, fills: add missing fields? }, or null if the self-check failed
    const isBatch = name.endsWith('Transactions');
    const channel = isBatch ? '_rpcBatchRequest' : '_rpcRequest';
    const readAll = (reply, { check, fills }, finish, fresh) => {
      if (!isBatch) return read(reply, check, finish, fills, fresh);
      const made = Array.isArray(reply) ? reply.map((one) => read(one, check, finish, fills, fresh)) : [BAD];
      return made.includes(BAD) ? BAD : made;
    };
    const wrap = (result) => (isBatch ? [replyOf(result)] : replyOf(result));

    /** The self-check: does this file make the same of a sample reply as web3.js? Undefined if these arguments do not work. */
    async function learn(connection, args, [id, checks, sample, finish]) {
      let expected;
      try {
        expected = await through(connection, channel, async () => wrap(sample()), own, args);
      } catch {
        return undefined; // web3.js says why when it gets to the real request
      }
      const options = [checks].flat().flatMap((check) => [{ check, fills: false }, { check, fills: true }]);
      modes.set(id, options.find((mode) => [true, false].every((fresh) => isSame(expected, readAll(wrap(sample()), mode, finish, fresh)))) ?? null);
      return modes.get(id);
    }

    return async function (...args) { // eslint-disable-line func-names
      const kind = kindOf(...args);
      if (kind === undefined || entry?.isOff || modes.get(kind[0]) === null || this._buildArgs !== Connection.prototype._buildArgs || !isOpen(this, channel)) return own.apply(this, args);
      const [id, , , finish] = kind;
      // The self-check and the request both start right now: an app can change its arguments once it has the promise.
      const learned = modes.get(id) ?? learn(this, args, kind);
      const send = this[channel];
      // web3.js makes the request. A reply that is read here stops it there, with the result as `done`.
      const done = {};
      try {
        const value = await through(this, channel, async (request) => {
          const reply = await send.apply(this, request);
          const mode = learned instanceof Promise ? await learned : learned;
          const compared = wanted(); // check mode: web3.js reads the same reply
          const result = mode ? readAll(reply, mode, finish, !compared && isOwn(this, channel, send)) : BAD;
          if (result === BAD) return reply;
          done.result = result;
          done.compared = compared;
          if (compared) return reply;
          throw done;
        }, own, args);
        if (done.compared) entry.compare({ value: done.result }, { value });
        return value;
      } catch (error) {
        if (error === done) return done.result;
        if (done.compared) entry.compare({ value: done.result }, { error });
        throw error;
      }
    };
  }]);

  const live = Object.entries(updates).map(([name, [check, passOn, sample]]) => [Connection.prototype, name, (own, entry) => {
    let mode;
    /** What to pass on for this update, or undefined. */
    const readUpdate = (update, fills) => {
      const made = accept(check, update, fills);
      return made === BAD ? undefined : [made.subscription, [passOn(made.result.value), made.result.context]];
    };
    return function (update) { // eslint-disable-line func-names
      if (mode === undefined) {
        const reply = () => ({ subscription: 1, result: inContext(sample()) });
        let expected;
        own.call({ _handleServerNotification: (...args) => { expected = args; } }, reply());
        mode = [false, true].find((fills) => isSame(expected, readUpdate(reply(), fills))) ?? null;
      }
      const made = mode === null || entry.isOff ? undefined : readUpdate(update, mode);
      if (made === undefined) own.call(this, update);
      else if (!wanted()) this._handleServerNotification(...made);
      else { // check mode: web3.js reads the update too
        let theirs;
        own.call({ _handleServerNotification: (...args) => { theirs = args; } }, update);
        entry.compare({ value: made }, { value: theirs });
        this._handleServerNotification(...theirs);
      }
    };
  }]);
  return [...methods, ...live];
}
