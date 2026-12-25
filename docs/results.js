// Written by scripts/site.mjs from bench/results.json.
export default {
  "date": "2026-12-25",
  "machine": "Apple M2 Max",
  "web3": "1.99.0",
  "unit": "microseconds per call, median of nine rounds",
  "runs": [
    {
      "name": "node 25",
      "version": "25.9.0",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 239208.79,
          "after": 7376.04
        },
        "getBlock, 400 transactions": {
          "before": 150290.62,
          "after": 7309.25
        },
        "getSignaturesForAddress, 1,000": {
          "before": 40474,
          "after": 500.75
        },
        "getMultipleAccountsInfo, 100": {
          "before": 3348.87,
          "after": 226.67
        },
        "build, sign, serialize a swap (v0)": {
          "before": 763.42,
          "after": 95.26
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5540.96,
          "after": 204.65
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1750.82,
          "after": 173.21
        },
        "VersionedTransaction.deserialize": {
          "before": 60.62,
          "after": 11.18
        },
        "Transaction.from": {
          "before": 419.31,
          "after": 26.39
        },
        "getAssociatedTokenAddressSync": {
          "before": 261.61,
          "after": 8.81
        },
        "Keypair.generate": {
          "before": 151.25,
          "after": 57.28
        },
        "Keypair.fromSecretKey": {
          "before": 150.59,
          "after": 53.34
        },
        "new PublicKey(text)": {
          "before": 1.72,
          "after": 0.49
        },
        "publicKey.toBase58()": {
          "before": 2.67,
          "after": 0.37
        }
      }
    },
    {
      "name": "node 24",
      "version": "24.13.0",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 210575.37,
          "after": 7383.71
        },
        "getBlock, 400 transactions": {
          "before": 143750.79,
          "after": 7445.13
        },
        "getSignaturesForAddress, 1,000": {
          "before": 33977.88,
          "after": 490.29
        },
        "getMultipleAccountsInfo, 100": {
          "before": 3150.96,
          "after": 223.67
        },
        "build, sign, serialize a swap (v0)": {
          "before": 756.92,
          "after": 96.36
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5675,
          "after": 205.32
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1770.8,
          "after": 171.06
        },
        "VersionedTransaction.deserialize": {
          "before": 62.88,
          "after": 11.6
        },
        "Transaction.from": {
          "before": 436.96,
          "after": 30.67
        },
        "getAssociatedTokenAddressSync": {
          "before": 247.85,
          "after": 9.35
        },
        "Keypair.generate": {
          "before": 145.1,
          "after": 46.11
        },
        "Keypair.fromSecretKey": {
          "before": 141.21,
          "after": 44.61
        },
        "new PublicKey(text)": {
          "before": 2.04,
          "after": 0.53
        },
        "publicKey.toBase58()": {
          "before": 3.03,
          "after": 0.49
        }
      }
    },
    {
      "name": "node 22",
      "version": "22.22.2",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 218500.21,
          "after": 8158.83
        },
        "getBlock, 400 transactions": {
          "before": 140299.58,
          "after": 7805.21
        },
        "getSignaturesForAddress, 1,000": {
          "before": 32877.08,
          "after": 472.96
        },
        "getMultipleAccountsInfo, 100": {
          "before": 3199.38,
          "after": 202.46
        },
        "build, sign, serialize a swap (v0)": {
          "before": 746.21,
          "after": 95.75
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5393.39,
          "after": 198.9
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1715.43,
          "after": 170.15
        },
        "VersionedTransaction.deserialize": {
          "before": 59.99,
          "after": 11.35
        },
        "Transaction.from": {
          "before": 414.45,
          "after": 29.91
        },
        "getAssociatedTokenAddressSync": {
          "before": 252.36,
          "after": 9.51
        },
        "Keypair.generate": {
          "before": 139.29,
          "after": 53.82
        },
        "Keypair.fromSecretKey": {
          "before": 149.76,
          "after": 52.94
        },
        "new PublicKey(text)": {
          "before": 1.83,
          "after": 0.47
        },
        "publicKey.toBase58()": {
          "before": 2.87,
          "after": 0.46
        }
      }
    },
    {
      "name": "chrome 159",
      "version": "159.0.0.0",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 147800,
          "after": 15300
        },
        "getBlock, 400 transactions": {
          "before": 104200,
          "after": 5900
        },
        "getSignaturesForAddress, 1,000": {
          "before": 13300,
          "after": 300
        },
        "getMultipleAccountsInfo, 100": {
          "before": 2300,
          "after": 400
        },
        "build, sign, serialize a swap (v0)": {
          "before": 651,
          "after": 140
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 4599,
          "after": 429
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 465,
          "after": 371
        },
        "VersionedTransaction.deserialize": {
          "before": 52,
          "after": 10
        },
        "Transaction.from": {
          "before": 458,
          "after": 31
        },
        "getAssociatedTokenAddressSync": {
          "before": 52,
          "after": 9
        },
        "Keypair.generate": {
          "before": 44,
          "after": 43
        },
        "Keypair.fromSecretKey": {
          "before": 42,
          "after": 43
        },
        "new PublicKey(text)": {
          "before": 1.8,
          "after": 0.6
        },
        "publicKey.toBase58()": {
          "before": 3.2,
          "after": 0.45
        }
      }
    },
    {
      "name": "bun 1.3",
      "version": "1.3.11",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 140436.29,
          "after": 5721.87
        },
        "getBlock, 400 transactions": {
          "before": 118181.54,
          "after": 6838.75
        },
        "getSignaturesForAddress, 1,000": {
          "before": 11198.13,
          "after": 409.88
        },
        "getMultipleAccountsInfo, 100": {
          "before": 2052.25,
          "after": 198.12
        },
        "build, sign, serialize a swap (v0)": {
          "before": 713.98,
          "after": 51.91
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5314.65,
          "after": 110.69
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1142.84,
          "after": 79.94
        },
        "VersionedTransaction.deserialize": {
          "before": 60.93,
          "after": 9.4
        },
        "Transaction.from": {
          "before": 439.44,
          "after": 27.79
        },
        "getAssociatedTokenAddressSync": {
          "before": 132.5,
          "after": 8.41
        },
        "Keypair.generate": {
          "before": 93.57,
          "after": 13.53
        },
        "Keypair.fromSecretKey": {
          "before": 88.54,
          "after": 13.56
        },
        "new PublicKey(text)": {
          "before": 2.9,
          "after": 0.49
        },
        "publicKey.toBase58()": {
          "before": 2.83,
          "after": 0.4
        }
      }
    }
  ]
};
