# Changes

## 1.0.0

The names and results are now fixed. See [What 1.x promises](README.md#what-1x-promises).

**Fixed** (found by an independent review of 0.3.0, and by tests against real servers)

- A server reply is no longer changed while it is read. An app that keeps replies in a cache, or reads one twice, got a changed one.
- The first call of a kind sent its request a moment later than web3.js does, and could miss a change to its arguments made right after the call.
- A reply with a line break after an address was accepted. web3.js refuses it, and so does this now.
- Transactions with missing entries in `signatures` or `keys`, keys whose number an app changes later, and instructions with inherited fields now give web3.js's result.
- `sign` with a signer that fails halfway leaves the signatures of the signers before it, as web3.js does.
- Connections that are locked, wrapped in a proxy, or a subclass with private fields work.
- `nacl.sign` with an empty message, and `nacl.sign.keyPair` after `nacl.randomBytes` was replaced, do what tweetnacl does.
- `AccountLayout.decode` and `MintLayout.decode` with an offset go to spl-token.

**Check mode**

- It also covers addresses, `blood-web3/token` and `blood-web3/nacl`.
- The original function goes first and gets your arguments untouched. If both differ, the report says where.

**Loading**

- An app that loads both the `import` and the `require` version now patches web3.js once. Before, each version did it on top of the other.
- A function that your app put around one of ours stays in place after `unpatch()`, and reaches the original.
- If something goes wrong halfway, `patch()` puts everything back and throws.
- `forget()` drops every key that was kept ready, whichever entry point it comes from.
- Replaced functions keep the name, the length and the properties of the original.
- `blood-web3/token` and `blood-web3/nacl` also resolve in tools that do not read `exports`: Metro and Jest with older settings, TypeScript with `moduleResolution: node10`.

**Tests**

- web3.js's own 504 tests now run on every push, also in check mode.
- New: web3.js's tests against a local validator, mainnet traffic in check mode, memory use, and React Native in the iOS simulator.

## 0.3.0

- Faster replies: 5,000 accounts 38× on Node 24, before 28×. Legacy swap 80×, before 65×.
- 20 more server calls, on web3.js 1.70 and later.
- `blood-web3/nacl` for tweetnacl.
- `check()` and `BLOOD_WEB3_CHECK`: run a share of the calls in web3.js too, and compare.
- Fixed: `Keypair.fromSeed` threw an error in Deno.

## 0.2.0

- Keys are kept ready after the first signature.
- 15 more server calls, version 1 transactions, and `blood-web3/token` for `@solana/spl-token`.

## 0.1.0

- First version.
