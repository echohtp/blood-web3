/** The two parts of `@solana/spl-token` that change. */
interface Layouts {
  AccountLayout: { decode(data: Uint8Array, offset?: number): unknown };
  MintLayout: { decode(data: Uint8Array, offset?: number): unknown };
}

export interface TokenParts {
  /** `AccountLayout.decode`, `unpackAccount`, `getAccount`. */
  accounts: boolean;
  /** `MintLayout.decode`, `unpackMint`, `getMint`. */
  mints: boolean;
}

/** Speeds up one copy of spl-token and returns the parts that are on. The import already does this for the copy it finds. */
export declare function patch(token?: Layouts): TokenParts;
/** Puts back the functions spl-token came with. */
export declare function unpatch(token?: Layouts): void;
/** Which parts are on? */
export declare function active(token?: Layouts): TokenParts;
