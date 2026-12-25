type Web3 = typeof import('@solana/web3.js');

export interface Parts {
  /** Big server replies: accounts, blocks, transactions, signatures, live updates. */
  replies: boolean;
  /** Building, writing and reading transactions. */
  transactions: boolean;
  /** Key pairs, signing and signature checks. Node and Bun only. */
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
/** Puts back the functions web3.js came with. */
export declare function unpatch(web3?: Web3): void;
/** Which parts are on? */
export declare function active(web3?: Web3): Parts;
