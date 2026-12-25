// Token accounts and mints, for apps that use @solana/spl-token: `import 'blood-web3/token'`.
// `AccountLayout.decode` and `MintLayout.decode` are what `unpackAccount`, `getAccount` and the rest of spl-token call.
import * as spl from '@solana/spl-token';
import { checkFromEnvironment, install } from './install.js';
import { isSame } from './same.js';
import { shared } from './shared.js';

const ACCOUNT = { sample: 165, read: (from, key) => ({
  mint: key(0), owner: key(32), amount: from.getBigUint64(64, true), delegateOption: from.getUint32(72, true), delegate: key(76), state: from.getUint8(108),
  isNativeOption: from.getUint32(109, true), isNative: from.getBigUint64(113, true), delegatedAmount: from.getBigUint64(121, true), closeAuthorityOption: from.getUint32(129, true), closeAuthority: key(133),
}) };
const MINT = { sample: 82, read: (from, key) => ({
  mintAuthorityOption: from.getUint32(0, true), mintAuthority: key(4), supply: from.getBigUint64(36, true), decimals: from.getUint8(44), isInitialized: from.getUint8(45) !== 0,
  freezeAuthorityOption: from.getUint32(46, true), freezeAuthority: key(50),
}) };

function put(name, layout, { sample, read }) {
  if (typeof layout?.decode !== 'function') return false;
  if (shared.layouts.has(layout)) return true;
  try {
    const bytes = Uint8Array.from({ length: sample }, (_, i) => (i * 37 + 11) & 0xff);
    const expected = layout.decode(bytes);
    const { constructor: PublicKey } = expected.mint ?? expected.mintAuthority; // the class this spl-token uses
    const fast = (data) => read(new DataView(data.buffer, data.byteOffset, sample), (at) => new PublicKey(data.subarray(at, at + 32)));
    if (typeof PublicKey.prototype.toBase58 !== 'function' || !isSame(expected, fast(bytes))) return false;
    shared.layouts.set(layout, install(layout, 'decode', (own) => function decode(data, offset) {
      return data instanceof Uint8Array && data.length >= sample && (offset === undefined || offset === 0) ? fast(data) : own.apply(this, arguments);
    }, { label: `${name}.decode` }));
    return true;
  } catch {
    return false; // another spl-token version: it stays as it is
  }
}

/** Speeds up one copy of spl-token. Importing this file already does it for the copy it finds. */
export function patch({ AccountLayout, MintLayout } = spl) {
  const accounts = put('AccountLayout', AccountLayout, ACCOUNT);
  const mints = put('MintLayout', MintLayout, MINT);
  return { accounts, mints };
}

/** Puts back the functions spl-token came with. */
export function unpatch({ AccountLayout, MintLayout } = spl) {
  for (const layout of [AccountLayout, MintLayout]) {
    shared.layouts.get(layout)?.();
    shared.layouts.delete(layout);
  }
}

/** Which parts are on? */
export const active = ({ AccountLayout, MintLayout } = spl) => ({ accounts: shared.layouts.has(AccountLayout), mints: shared.layouts.has(MintLayout) });

checkFromEnvironment();
patch();
