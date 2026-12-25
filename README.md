<p align="center">
  <a href="https://echohtp.github.io/blood-web3/"><img src="docs/img/banner.svg" alt="blood-web3: faster Solana web3.js with one import" width="100%"></a>
</p>

<p align="center">
  <a href="https://echohtp.github.io/blood-web3/"><b>Run it in your browser</b></a>
</p>

**blood-web3** makes [`@solana/web3.js`](https://github.com/solana-foundation/solana-web3.js) 1.x faster where it is slow: big server replies, building and reading transactions, signing, and addresses. Loading 5,000 accounts is <!--node-->28× faster on Node 24 and <!--chrome-->9× faster in Chrome. You add one import and change no calls.

```sh
npm i blood-web3
```

Put this on the first line of the file where your app starts:

```js
import 'blood-web3'
```

`require('blood-web3')` works too. Your code, `@solana/spl-token` and Anchor all speed up, because they all go through web3.js.

If you read many token accounts with `@solana/spl-token`, add a second line. It speeds up `unpackAccount`, `unpackMint`, `AccountLayout.decode` and `MintLayout.decode`:

```js
import 'blood-web3/token'
```

## Numbers

<img src="docs/img/numbers.svg" alt="Bar chart of five web3.js calls on Node 24, with and without blood-web3. The table below has the numbers." width="100%">

The last five columns say how many times faster each call gets.

<!-- numbers -->

|  | web3.js, Node 24 | with blood-web3 | Node 24 | Node 22 | Node 25 | Bun 1.3 | Chrome 159 |
| --- | --: | --: | --: | --: | --: | --: | --: |
| getProgramAccounts, 5,000 accounts | 214.9 ms | 7.6 ms | **28.3×** | 26.3× | 31.6× | 24.0× | 9.3× |
| getBlock, 400 transactions | 141.7 ms | 7.0 ms | **20.3×** | 18.5× | 22.1× | 18.3× | 18.4× |
| getSignaturesForAddress, 1,000 | 33.9 ms | 467 µs | **72.7×** | 68.4× | 83.0× | 23.3× | 46.0× |
| getMultipleAccountsInfo, 100 | 3.0 ms | 202 µs | **14.8×** | 14.3× | 15.9× | 10.6× | 5.8× |
| getLeaderSchedule, one epoch | 366.3 ms | 3.8 ms | **96.7×** | 74.7× | 90.1× | 28.6× | 91.7× |
| getVoteAccounts, 1,030 | 29.2 ms | 909 µs | **32.2×** | 29.1× | 28.0× | 22.7× | 39.7× |
| getSignatureStatuses, 256 | 12.8 ms | 227 µs | **56.1×** | 52.7× | 60.6× | 31.4× | 50.0× |
| build, sign, serialize a swap (v0) | 702 µs | 60.2 µs | **11.7×** | 11.8× | 12.0× | 17.5× | 4.7× |
| build, sign, serialize a swap (legacy) | 5.7 ms | 87.6 µs | **64.8×** | 65.7× | 68.2× | 88.2× | 11.2× |
| build, sign, serialize a transfer (legacy) | 1.7 ms | 48.7 µs | **34.2×** | 32.1× | 32.9× | 36.1× | 1.3× |
| simulateTransaction, 80 log lines | 194 µs | 22.9 µs | **8.5×** | 6.5× | 8.1× | 7.9× | 8.2× |
| VersionedTransaction.deserialize | 57.6 µs | 10.7 µs | **5.4×** | 5.4× | 6.2× | 5.4× | 4.7× |
| VersionedTransaction.deserialize, version 1 | 21.7 µs | 10.4 µs | **2.1×** | 2.1× | 2.0× | 2.2× | 2.0× |
| Transaction.from | 431 µs | 29.0 µs | **14.9×** | 14.0× | 15.9× | 17.4× | 14.4× |
| getAssociatedTokenAddressSync | 273 µs | 10.5 µs | **26.1×** | 26.2× | 27.2× | 15.4× | 6.2× |
| AccountLayout.decode, 5,000 token accounts | 12.3 ms | 3.7 ms | **3.3×** | 2.7× | 3.1× | 4.0× | 4.9× |
| Keypair.generate | 141 µs | 47.0 µs | **3.0×** | 2.5× | 2.6× | 6.5× | same |
| Keypair.fromSecretKey | 137 µs | 44.4 µs | **3.1×** | 2.7× | 2.7× | 6.5× | same |
| new PublicKey(text) | 1.8 µs | 0.5 µs | **3.7×** | 3.8× | 3.5× | 6.6× | 2.8× |
| publicKey.toBase58() | 2.8 µs | 0.4 µs | **6.8×** | 6.4× | 7.3× | 8.3× | 7.3× |

Apple M2 Max, web3.js 1.99.0, 2026-12-25.

<!-- /numbers -->

Each figure is the median of nine rounds, with the same input for both sides and every result compared. The server is made up and answers at once, so **the time your app waits for the network is not included, and does not change**. A swap here is three instructions with 20 accounts.

Run it on your machine with `npm run bench`, or `npm run bench -- --chrome` for Chrome.

### Next to Rust

The same data, read and built with the official Rust crates.

<!-- rust -->

|  | web3.js | with blood-web3 | Rust |
| --- | --: | --: | --: |
| load 5,000 accounts | 213.3 ms | 7.5 ms | 7.3 ms |
| read a real mainnet block | 239.9 ms | 11.4 ms | 8.5 ms |
| read 1,000 signatures | 33.4 ms | 462 µs | 433 µs |
| read 100 accounts | 3.0 ms | 210 µs | 129 µs |
| build, sign, serialize a swap (v0) | 710 µs | 65.3 µs | 15.7 µs |
| build, sign, serialize a swap (legacy) | 5.4 ms | 95.6 µs | 14.8 µs |
| read a v0 transaction from bytes | 58.8 µs | 8.7 µs | 0.2 µs |
| find one token address | 234 µs | 9.2 µs | 2.6 µs |

Apple M2 Max, Node 24, solana-rpc-client 4.5.2, 2026-12-25.

<!-- /rust -->

Loading 5,000 accounts or 1,000 signatures takes about as long as in Rust, and a block about a third longer. Building, signing and reading single transactions is still much faster in Rust. To repeat it: `node bench/rust/data.mjs`, then `node bench/rust/run.mjs`.

## What gets faster, and how

| Part | Calls | What does the work |
| --- | --- | --- |
| `replies` | `getProgramAccounts`, `getMultipleAccountsInfo`, `getAccountInfo`, `getTokenAccountsByOwner`, `getSignaturesForAddress`, `getSignatureStatuses`, `getTransaction(s)`, `getBlock`, their parsed versions, `simulateTransaction`, `getLeaderSchedule`, `getVoteAccounts`, `getClusterNodes`, [ten more](js/replies.js), and live account, program and log updates | A small check for each kind of reply, in JavaScript. web3.js uses general-purpose code for this. |
| `transactions` | Compile, serialize and deserialize, for `Transaction`, `VersionedTransaction` and their messages. Version 1 transactions: deserialize. | Direct JavaScript |
| `signing` | `sign`, `partialSign`, signature checks, `Keypair.generate`, `fromSeed`, `fromSecretKey` | The Ed25519 that Node and Bun already have, with your key kept ready after its first signature. Browsers keep web3.js's own. |
| `addresses` | `findProgramAddressSync`, `getAssociatedTokenAddressSync`, `isOnCurve` | [blood-pda](https://github.com/echohtp/blood-pda), WebAssembly written in [Blood](https://blood-lang.org) |
| `base58` | `new PublicKey(text)`, `toBase58()` | [blood58](https://github.com/echohtp/blood58), WebAssembly written in Blood |
| `blood-web3/token` | Token accounts and mints in `@solana/spl-token` | Direct JavaScript |

```js
import { active, forget, patch, unpatch } from 'blood-web3'

active()        // { replies: true, transactions: true, signing: true, addresses: true, base58: true }
unpatch()       // puts web3.js's own functions back
patch()         // and in again
patch(web3)     // for a second copy of web3.js in the same app
forget()        // drops the keys that are kept ready for the next signature
```

## Same results

- **Anything unusual goes to web3.js.** A reply with a missing field, broken bytes, a transaction that is too long, a wrong key: the function web3.js came with handles it, so the errors are the same too.
- **Replies, transactions and token accounts check themselves.** Before the first use, each of these functions is compared with your own copy of web3.js on a built-in sample. If the answers differ, web3.js keeps doing that part.
- **Signatures are the same bytes.** Ed25519 gives one signature for one key and message. A signature that the fast check does not accept is checked again by web3.js, which decides.
- **A signature made here is not checked again.** `transaction.serialize()` checks every signature. For one that was just made in the same process, blood-web3 compares the signature, the message and the public key with what it signed. If one byte is different, the full check runs.

`npm test` compares it with a second, untouched copy of web3.js: 2,000 random transactions in both formats, 500 of version 1, thousands of broken ones, every kind of reply with one field changed or missing, odd signatures and keys, and keys that change or are wiped between two signatures. It passes with web3.js 1.70, 1.78, 1.87, 1.95, 1.98 and 1.99, and on Node 22, 24 and 25 and Bun 1.3. On web3.js 1.70 and 1.87 the broken-bytes test is left out, because web3.js itself runs out of memory there. Three real mainnet blocks also gave the same result.

## Before you use it

- **It changes web3.js while your app runs.** That is how your calls can stay as they are. If your team does not allow that, this is not for you.
- **web3.js 1.x only.** `@solana/kit` works differently and is not touched. On web3.js 1.87 and older, reading blocks and transactions stays as it was.
- **Your key stays ready in memory.** After its first signature, a signer's key is kept in the form that Node's crypto needs, plus a copy of its 32-byte seed to notice when it changes. Both go away with the `Keypair` object. If you wipe secret keys yourself, call `forget()` as well.
- **Secret keys and WebAssembly.** Signing and key pairs use Node's or Bun's own crypto, and secret keys are not passed to WebAssembly for that. One exception to know about: `bs58.encode` and `bs58.decode` on a 32-byte value do use WebAssembly, and a 32-byte seed looks the same as an address. The usual 64-byte secret key goes to bs58 itself.
- **Several bs58 versions.** If your project has more than one, `new PublicKey(text)` may stay as it was. `active().base58` tells you.
- **It is new.** Version 0.2, tested side by side with web3.js, not yet proven in production.

## Building

`npm run build` puts `dist/` together from `js/`. There is no Blood code in this repo: it comes from the blood58 and blood-pda packages.

## License

[MIT](LICENSE). Notices for the landing page are in [THIRD_PARTY.md](THIRD_PARTY.md). blood-web3 is an independent project, not affiliated with Solana, Blood or their makers.
