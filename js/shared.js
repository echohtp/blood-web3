// What every copy of this package in a process shares. index, token and nacl are separate files, and an app can load both the
// `import` and the `require` version. The number changes if the contents of this object do.
const NAME = Symbol.for('blood-web3/1');

const fresh = () => ({
  web3: new Map(), // PublicKey class: { undo, base58, addresses: the functions of blood-pda by name }
  bs58: new Map(), // bs58 copy: { users, undo }
  layouts: new Map(), // spl-token layout: undo
  nacl: new Map(), // tweetnacl: undo
  entries: new Set(), // every replaced function
  check: undefined, // { rate, report } while the check is on
  running: undefined, // 'own' or 'fast': what replaced functions do right now, for a comparison
  ready: new WeakMap(), // keys.js
  made: new WeakMap(), // keys.js
});

function find() {
  try {
    if (globalThis[NAME] === undefined) Object.defineProperty(globalThis, NAME, { value: fresh() });
    return globalThis[NAME];
  } catch {
    return fresh(); // a locked global object: every copy keeps its own
  }
}

export const shared = find();
