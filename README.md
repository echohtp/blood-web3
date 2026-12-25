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

## Numbers

<img src="docs/img/numbers.svg" alt="Bar chart of five web3.js calls on Node 24, with and without blood-web3. The table below has the numbers." width="100%">

The last five columns say how many times faster each call gets.

<!-- numbers -->

|  | web3.js, Node 24 | with blood-web3 | Node 24 | Node 22 | Node 25 | Bun 1.3 | Chrome 159 |
| --- | --: | --: | --: | --: | --: | --: | --: |
| getProgramAccounts, 5,000 accounts | 210.6 ms | 7.4 ms | **28.5×** | 26.8× | 32.4× | 24.5× | 9.7× |
| getBlock, 400 transactions | 143.8 ms | 7.4 ms | **19.3×** | 18.0× | 20.6× | 17.3× | 17.7× |
| getSignaturesForAddress, 1,000 | 34.0 ms | 490 µs | **69.3×** | 69.5× | 80.8× | 27.3× | 44.3× |
| getMultipleAccountsInfo, 100 | 3.2 ms | 224 µs | **14.1×** | 15.8× | 14.8× | 10.4× | 5.8× |
| build, sign, serialize a swap (v0) | 757 µs | 96.4 µs | **7.9×** | 7.8× | 8.0× | 13.8× | 4.7× |
| build, sign, serialize a swap (legacy) | 5.7 ms | 205 µs | **27.6×** | 27.1× | 27.1× | 48.0× | 10.7× |
| build, sign, serialize a transfer (legacy) | 1.8 ms | 171 µs | **10.4×** | 10.1× | 10.1× | 14.3× | 1.3× |
| VersionedTransaction.deserialize | 62.9 µs | 11.6 µs | **5.4×** | 5.3× | 5.4× | 6.5× | 5.2× |
| Transaction.from | 437 µs | 30.7 µs | **14.2×** | 13.9× | 15.9× | 15.8× | 14.8× |
| getAssociatedTokenAddressSync | 248 µs | 9.3 µs | **26.5×** | 26.5× | 29.7× | 15.8× | 5.8× |
| Keypair.generate | 145 µs | 46.1 µs | **3.1×** | 2.6× | 2.6× | 6.9× | same |
| Keypair.fromSecretKey | 141 µs | 44.6 µs | **3.2×** | 2.8× | 2.8× | 6.5× | same |
| new PublicKey(text) | 2.0 µs | 0.5 µs | **3.8×** | 3.9× | 3.5× | 5.9× | 3.0× |
| publicKey.toBase58() | 3.0 µs | 0.5 µs | **6.2×** | 6.2× | 7.2× | 7.1× | 7.1× |

Apple M2 Max, web3.js 1.99.0, 2026-12-25.

<!-- /numbers -->

Each figure is the median of nine rounds, with the same input for both sides and every result compared. The server is made up and answers at once, so **the time your app waits for the network is not included, and does not change**. A swap here is three instructions with 20 accounts.

Run it on your machine with `npm run bench`, or `npm run bench -- --chrome` for Chrome.

## What gets faster, and how

| Part | Calls | What does the work |
| --- | --- | --- |
| `replies` | `getProgramAccounts`, `getMultipleAccountsInfo`, `getAccountInfo`, `getTokenAccountsByOwner`, `getSignaturesForAddress`, `getTransaction(s)`, `getBlock`, their parsed versions, and live account, program and log updates | A small check for each kind of reply, in JavaScript. web3.js uses general-purpose code for this. |
| `transactions` | Compile, serialize and deserialize, for `Transaction`, `VersionedTransaction` and their messages | Direct JavaScript |
| `signing` | `sign`, `partialSign`, signature checks, `Keypair.generate`, `fromSeed`, `fromSecretKey` | The Ed25519 that Node and Bun already have. Browsers keep web3.js's own. |
| `addresses` | `findProgramAddressSync`, `getAssociatedTokenAddressSync`, `isOnCurve` | [blood-pda](https://github.com/echohtp/blood-pda), WebAssembly written in [Blood](https://blood-lang.org) |
| `base58` | `new PublicKey(text)`, `toBase58()` | [blood58](https://github.com/echohtp/blood58), WebAssembly written in Blood |

```js
import { active, patch, unpatch } from 'blood-web3'

active()        // { replies: true, transactions: true, signing: true, addresses: true, base58: true }
unpatch()       // puts web3.js's own functions back
patch()         // and in again
patch(web3)     // for a second copy of web3.js in the same app
```

## Same results

- **Anything unusual goes to web3.js.** A reply with a missing field, broken bytes, a transaction that is too long, a wrong key: the function web3.js came with handles it, so the errors are the same too.
- **Replies and transactions check themselves.** Before the first use, each of these functions is compared with your own copy of web3.js on a built-in sample. If the answers differ, web3.js keeps doing that part.
- **Signatures are the same bytes.** Ed25519 gives one signature for one key and message. A signature that the fast check does not accept is checked again by web3.js, which decides.

`npm test` compares it with a second, untouched copy of web3.js: 2,000 random transactions in both formats, thousands of broken ones, every kind of reply with one field changed or missing, and odd signatures and keys. It passes with web3.js 1.70, 1.78, 1.87, 1.95, 1.98 and 1.99, and on Node 22, 24 and 25 and Bun 1.3. On web3.js 1.70 and 1.87 the broken-bytes test is left out, because web3.js itself runs out of memory there. Three real mainnet blocks also gave the same result.

## Before you use it

- **It changes web3.js while your app runs.** That is how your calls can stay as they are. If your team does not allow that, this is not for you.
- **web3.js 1.x only.** `@solana/kit` works differently and is not touched. On web3.js 1.87 and older, reading blocks and transactions stays as it was.
- **Secret keys.** Signing and key pairs use Node's or Bun's own crypto, and secret keys are not passed to WebAssembly for that. One exception to know about: `bs58.encode` and `bs58.decode` on a 32-byte value do use WebAssembly, and a 32-byte seed looks the same as an address. The usual 64-byte secret key goes to bs58 itself.
- **Several bs58 versions.** If your project has more than one, `new PublicKey(text)` may stay as it was. `active().base58` tells you.
- **It is new.** Version 0.1, tested side by side with web3.js, not yet proven in production.

## Building

`npm run build` puts `dist/` together from `js/`. There is no Blood code in this repo: it comes from the blood58 and blood-pda packages.

## License

[MIT](LICENSE). Notices for the landing page are in [THIRD_PARTY.md](THIRD_PARTY.md). blood-web3 is an independent project, not affiliated with Solana, Blood or their makers.
