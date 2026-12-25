type Web3 = typeof import('@solana/web3.js');

export interface Parts {
  /** Big server replies: accounts, blocks, transactions, signatures, simulations, validators, live updates. */
  replies: boolean;
  /** Building, writing and reading transactions. */
  transactions: boolean;
  /** Key pairs, signing and signature checks. Node and Bun only. A signer's key stays ready after its first signature. */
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
/** Lets go of the keys that are kept ready for the next signature. Everything stays on; the next signature prepares its key again. */
export declare function forget(): void;
/** Which parts are on? */
export declare function active(web3?: Web3): Parts;
