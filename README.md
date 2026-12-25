<p align="center">
  <a href="https://echohtp.github.io/blood-web3/"><img src="docs/img/banner.svg" alt="blood-web3: faster Solana web3.js with one import" width="100%"></a>
</p>

<p align="center">
  <a href="https://echohtp.github.io/blood-web3/"><b>Run it in your browser</b></a>
</p>

**blood-web3** makes [`@solana/web3.js`](https://github.com/solana-foundation/solana-web3.js) 1.x faster where it is slow: big server replies, building and reading transactions, signing, and addresses. Loading 5,000 accounts is <!--node-->38× faster on Node 24 and <!--chrome-->10× faster in Chrome. You add one import and change no calls.

```sh
npm i blood-web3
```

In a new project, also run `npm i @solana/web3.js@1`. Without the `@1`, npm installs web3.js 3, which this is not for.

Put this on the first line of the file where your app starts:

```js
import 'blood-web3'
```

`require('blood-web3')` works too. Your code, `@solana/spl-token` and Anchor all speed up, because they all go through web3.js.

If you read many token accounts with `@solana/spl-token`, add a second line. It speeds up `unpackAccount`, `unpackMint`, `AccountLayout.decode` and `MintLayout.decode`:

```js
import 'blood-web3/token'
```

If you use `tweetnacl`, for example to check a wallet's signature at login, this line speeds up its signing, signature checks, key pairs and `hash` in Node, Bun and Deno:

```js
import 'blood-web3/nacl'
```

## Numbers

<img src="docs/img/numbers.svg" alt="Bar chart of five web3.js calls on Node 24, with and without blood-web3. The table below has the numbers." width="100%">

The last five columns say how many times faster each call gets.

<!-- numbers -->

|  | web3.js, Node 24 | with blood-web3 | Node 24 | Node 22 | Node 25 | Bun 1.3 | Chrome 159 |
| --- | --: | --: | --: | --: | --: | --: | --: |
| getProgramAccounts, 5,000 accounts | 214.4 ms | 5.6 ms | **38.1×** | 34.0× | 42.0× | 29.8× | 10.0× |
| getBlock, 400 transactions | 141.7 ms | 7.0 ms | **20.1×** | 18.6× | 23.4× | 19.6× | 18.6× |
| getSignaturesForAddress, 1,000 | 33.8 ms | 470 µs | **72.0×** | 67.6× | 80.3× | 28.7× | 66.5× |
| getMultipleAccountsInfo, 100 | 3.1 ms | 173 µs | **17.9×** | 16.4× | 16.5× | 12.9× | 5.8× |
| getLeaderSchedule, one epoch | 376.3 ms | 3.9 ms | **95.7×** | 75.5× | 90.1× | 29.2× | 91.8× |
| getVoteAccounts, 1,030 | 29.8 ms | 902 µs | **33.0×** | 28.4× | 28.1× | 23.1× | 39.5× |
| getSignatureStatuses, 256 | 12.6 ms | 228 µs | **55.5×** | 51.3× | 60.5× | 29.2× | 49.0× |
| build, sign, serialize a swap (v0) | 725 µs | 47.2 µs | **15.4×** | 14.4× | 13.8× | 23.5× | 5.1× |
| build, sign, serialize a swap (legacy) | 5.5 ms | 68.9 µs | **80.3×** | 77.0× | 75.3× | 104.9× | 11.6× |
| build, sign, serialize a transfer (legacy) | 1.7 ms | 45.6 µs | **36.6×** | 34.6× | 34.0× | 37.9× | 1.3× |
| simulateTransaction, 80 log lines | 193 µs | 20.9 µs | **9.3×** | 6.7× | 8.9× | 8.8× | 9.3× |
| VersionedTransaction.deserialize | 58.0 µs | 8.2 µs | **7.1×** | 6.7× | 7.4× | 8.8× | 7.6× |
| VersionedTransaction.deserialize, version 1 | 21.9 µs | 8.9 µs | **2.5×** | 2.5× | 2.6× | 3.0× | 2.6× |
| Transaction.from | 416 µs | 25.2 µs | **16.5×** | 15.9× | 17.4× | 16.4× | 18.1× |
| getAssociatedTokenAddressSync | 228 µs | 8.4 µs | **27.1×** | 26.8× | 26.3× | 15.8× | 5.6× |
| AccountLayout.decode, 5,000 token accounts | 12.1 ms | 3.6 ms | **3.3×** | 3.1× | 3.3× | 3.9× | 4.8× |
| Keypair.generate | 138 µs | 44.8 µs | **3.1×** | 2.4× | 2.6× | 6.5× | same |
| Keypair.fromSecretKey | 137 µs | 45.2 µs | **3.0×** | 2.6× | 2.6× | 6.4× | same |
| tweetnacl, sign a message | 1.4 ms | 74.6 µs | **19.0×** | 16.9× | 26.4× | 71.8× | same |
| tweetnacl, check a signature | 2.8 ms | 88.2 µs | **32.3×** | 30.6× | 48.3× | 95.3× | same |
| new PublicKey(text) | 1.8 µs | 0.5 µs | **3.7×** | 3.8× | 3.6× | 6.4× | 2.6× |
| publicKey.toBase58() | 2.8 µs | 0.3 µs | **7.9×** | 7.6× | 7.3× | 8.8× | 9.1× |

Apple M2 Max, web3.js 1.99.0, 2026-12-25.

<!-- /numbers -->

Each figure is the median of nine rounds, with the same input for both sides and every result compared. The server is made up and answers at once, so **the time your app waits for the network is not included, and does not change**. A swap here is three instructions with 20 accounts.

Run it on your machine with `npm run bench`, or `npm run bench -- --chrome` for Chrome.

### Next to Rust

The same data, read and built with the official Rust crates.

<!-- rust -->

|  | web3.js | with blood-web3 | Rust |
| --- | --: | --: | --: |
| load 5,000 accounts | 213.1 ms | 5.3 ms | 7.4 ms |
| read a real mainnet block | 236.7 ms | 11.1 ms | 8.6 ms |
| read 1,000 signatures | 33.6 ms | 468 µs | 425 µs |
| read 100 accounts | 3.0 ms | 177 µs | 126 µs |
| build, sign, serialize a swap (v0) | 710 µs | 43.3 µs | 15.7 µs |
| build, sign, serialize a swap (legacy) | 5.5 ms | 68.3 µs | 14.8 µs |
| read a v0 transaction from bytes | 58.3 µs | 6.2 µs | 0.2 µs |
| find one token address | 235 µs | 9.0 µs | 2.6 µs |

Apple M2 Max, Node 24, solana-rpc-client 4.5.2, 2026-12-25.

<!-- /rust -->

Loading 5,000 accounts takes less time than with Rust's official client, 1,000 signatures about a tenth more, and a block about a third more. Building and signing a swap is still 3 to 5 times faster in Rust, and reading a single transaction about 30 times. To repeat it: `node bench/rust/data.mjs`, then `node bench/rust/run.mjs`.

## What gets faster, and how

| Part | Calls | What does the work |
| --- | --- | --- |
| `replies` | `getProgramAccounts`, `getMultipleAccountsInfo`, `getAccountInfo`, `getTokenAccountsByOwner`, `getSignaturesForAddress`, `getSignatureStatuses`, `getTransaction(s)`, `getBlock`, their parsed versions, `simulateTransaction`, `getLeaderSchedule`, `getVoteAccounts`, `getClusterNodes`, [29 more](js/replies.js), and live account, program and log updates | A small check for each kind of reply, in JavaScript. web3.js uses general-purpose code for this. |
| `transactions` | Compile, serialize and deserialize, for `Transaction`, `VersionedTransaction` and their messages. Version 1 transactions: deserialize. | Direct JavaScript |
| `signing` | `sign`, `partialSign`, signature checks, `Keypair.generate`, `fromSeed`, `fromSecretKey` | The Ed25519 that Node, Bun and Deno already have, with your key kept ready after its first signature. Browsers keep web3.js's own. |
| `addresses` | `findProgramAddressSync`, `getAssociatedTokenAddressSync`, `isOnCurve` | [blood-pda](https://github.com/echohtp/blood-pda), WebAssembly written in [Blood](https://blood-lang.org) |
| `base58` | `new PublicKey(text)`, `toBase58()` | [blood58](https://github.com/echohtp/blood58), WebAssembly written in Blood |
| `blood-web3/token` | Token accounts and mints in `@solana/spl-token` | Direct JavaScript |
| `blood-web3/nacl` | `nacl.sign` and everything on it, `nacl.hash` | The same Ed25519 as `signing`. Browsers keep tweetnacl's own. |

```js
import { active, forget, patch, unpatch } from 'blood-web3'

active()        // { replies: true, transactions: true, signing: true, addresses: true, base58: true }
unpatch()       // puts web3.js's own functions back
patch()         // and in again
patch(web3)     // for a second copy of web3.js in the same app
forget()        // drops the keys that are kept ready for the next signature
```

## Check it in your own app

```sh
BLOOD_WEB3_CHECK=1 npm test
```

In this mode every call runs twice, here and in the original function, and your app gets the original's result. That includes the `token` and `nacl` imports. Requests to the server still go out once. If a function gives another result, you get a warning with its name, and the original does that work from then on. This is slower than web3.js alone, so in production check a share of the calls: `BLOOD_WEB3_CHECK=0.01`. In code:

```js
import { check } from 'blood-web3'

check({ rate: 0.01, report: ({ name, where }) => log(name, where) }) // 'Connection.getBlock', 'transactions.3.meta.fee'
check(false)
```

Reports hold the name and the place, never the values, because those can be secret keys.

## Same results

- **Anything unusual goes to web3.js.** A reply with a missing field, broken bytes, a transaction that is too long, a wrong key: the function web3.js came with handles it, so the errors are the same too.
- **Replies, transactions and token accounts check themselves.** Before the first use, each of these functions is compared with your own copy of web3.js on a built-in sample. If the answers differ, web3.js keeps doing that part. That happens once per function, and is part of its first call: about 35 ms for legacy transactions in the iOS simulator. In Node the first legacy transaction is still faster than without blood-web3 (14 ms against 34 ms).
- **Signatures are the same bytes.** Ed25519 gives one signature for one key and message. A signature that the fast check does not accept is checked again by web3.js, which decides.
- **A signature made here is not checked again.** `transaction.serialize()` checks every signature. For one that was just made in the same process, blood-web3 compares the signature, the message and the public key with what it signed. If one byte is different, the full check runs.

**Other people's tests pass.** With every part of blood-web3 on, all 504 tests of web3.js 1.99.0 pass, all 157 of Anchor's TypeScript client, and all 169 unit tests of `@solana/spl-token`. The same as without it, and again in check mode without one difference.

**Real servers.** web3.js's tests that need a running validator give the same result with and without it, on Agave 2.1 and 4.4: 528 of 533 pass. The other five ask for things those validators no longer offer.

`npm test` compares it with a second, untouched copy of web3.js: 2,000 random transactions in both formats, 500 of version 1, thousands of broken ones, transactions that change between compiling, signing and writing, every kind of reply with one field changed or missing, odd signatures and keys, and keys that change or are wiped between two signatures. It passes with web3.js 1.70, 1.78, 1.87, 1.95, 1.98 and 1.99, and on Node 22, 24 and 25 and Bun 1.3. On web3.js 1.70 and 1.87 the broken-bytes test is left out, because web3.js itself runs out of memory there. Three real mainnet blocks also gave the same result.

`node test/places/run.mjs` makes 1,162 calls with blood-web3 off, on and in check mode, and compares every field. These places gave no difference:

| Place | Parts that are on |
| --- | --- |
| Deno 2.7 | all |
| Chrome 159, Firefox 162, WebKit 27.2 (Safari's engine) | all but `signing` |
| Cloudflare Workers with `nodejs_compat` | all |
| Cloudflare Workers without it | all but `signing` |
| Workers with a compatibility date of 2024, or anywhere WebAssembly is not allowed | `replies`, `transactions` |
| React Native 0.88 in the iOS 27.3 simulator (434 of the calls) | `replies`, `transactions` |

In that simulator, 1,000 accounts load 7.8× faster (472 ms to 61 ms), and reading and writing 20 legacy transactions is 21× faster (66 ms to 3 ms). It has not been measured on a real phone.

## Before you use it

- **It changes web3.js while your app runs.** That is how your calls can stay as they are. If your team does not allow that, this is not for you.
- **web3.js 1.x only.** That is what 98% of weekly web3.js downloads are (December 2026). Version 3 and `@solana/kit` work differently inside: npm refuses to install blood-web3 next to web3.js 3.
- **Your key stays ready in memory.** After its first signature, a signer's key is kept in the form that Node's crypto needs, plus a copy of its 32-byte seed to notice when it changes. Both go away with the `Keypair` object. If you wipe secret keys yourself, call `forget()` as well. It lets go of them, and the memory is free once JavaScript cleans up. It is not overwritten.
- **Secret keys and WebAssembly.** Signing and key pairs use the crypto of Node, Bun or Deno, and secret keys are not passed to WebAssembly for that. One exception to know about: `bs58.encode` and `bs58.decode` on a 32-byte value do use WebAssembly, and a 32-byte seed looks the same as an address. The usual 64-byte secret key goes to bs58 itself.
- **Several bs58 versions.** If your project has more than one, `new PublicKey(text)` may stay as it was. `active().base58` tells you.
- **It is new.** It is tested side by side with web3.js, but it has no long record in production yet. Start with check mode on a share of your calls.

## What 1.x promises

- **The same results as web3.js.** If a call gives another result, other bytes or another error, that is a bug. Please [report it](https://github.com/echohtp/blood-web3/issues).
- **The same names.** `patch`, `unpatch`, `active`, `forget`, `check`, the two extra imports and the five part names stay as they are until 2.0. New parts may be added.
- **web3.js from 1.70 to the last 1.x.** If a new version changes something, the function in question goes back to web3.js's own until blood-web3 catches up.

Speed is not part of the promise: it depends on your engine and your data. Changes are in the [changelog](CHANGELOG.md).

## Building

`npm run build` puts `dist/` together from `js/`. There is no Blood code in this repo: it comes from the blood58 and blood-pda packages.

## License

[MIT](LICENSE). Notices for the landing page are in [THIRD_PARTY.md](THIRD_PARTY.md). blood-web3 is an independent project, not affiliated with Solana, Blood or their makers.
