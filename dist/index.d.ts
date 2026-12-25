type Web3 = typeof import('@solana/web3.js');

export interface Parts {
  /** Big server replies: accounts, blocks, transactions, signatures, simulations, validators, live updates. */
  replies: boolean;
  /** Building, writing and reading transactions. */
  transactions: boolean;
  /** Key pairs, signing and signature checks. Node, Bun and Deno only. A signer's key stays ready after its first signature. */
  signing: boolean;
  /** Program and token addresses. */
  addresses: boolean;
  /** `new PublicKey(text)`. Off if the project has several bs58 versions and web3.js's own cannot be reached. */
  base58: boolean;
}

/**
 * Speeds up one copy of web3.js 1.x and returns the parts that are on. Importing the package already does this for the
 * `@solana/web3.js` it finds. Call it yourself only for a second copy.
 */
export declare function patch(web3?: Web3): Parts;
/** Puts back the functions web3.js came with, and lets go of the keys that were kept ready. */
export declare function unpatch(web3?: Web3): void;
/** Lets go of the keys that are kept ready for the next signature, also those of `blood-web3/nacl`. Everything stays on; the next signature prepares its key again. */
export declare function forget(): void;

export interface Difference {
  /** The function, such as `Connection.getBlock`. */
  name: string;
  /** Where the two results differ first, such as `transactions.3.meta.fee`. Never the values themselves: they can hold secret keys. */
  where: string;
}
/**
 * Check mode: a share of all calls runs twice, here and in the original function, and the app gets the original's result.
 * Server requests still go out once. A function that gives another result is off from then on, and `report` hears about it (by
 * default a warning on the console). `blood-web3/token` and `blood-web3/nacl` are part of this. In Node and Bun the variable BLOOD_WEB3_CHECK does the same: 1, or a share such as 0.01.
 */
export declare function check(options?: boolean | { rate?: number; report?: (difference: Difference) => void }): void;
/** Which parts are on? */
export declare function active(web3?: Web3): Parts;
