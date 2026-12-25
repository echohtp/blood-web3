/** The tweetnacl object. */
type Nacl = { sign: unknown; hash: unknown; randomBytes: unknown };

/** Speeds up one copy of tweetnacl. The import already does this for the copy it finds. False in browsers, where nothing changes. */
export declare function patch(nacl?: Nacl): boolean;
/** Puts back the functions tweetnacl came with, and lets go of the keys that were kept ready. */
export declare function unpatch(nacl?: Nacl): void;
/** Is it on? */
export declare function active(nacl?: Nacl): boolean;
/** Lets go of the keys that are kept ready for the next signature. The same as `forget` in `blood-web3`. */
export declare function forget(): void;
