// Written by scripts/site.mjs from bench/results.json and bench/rust.json.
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
          "before": 231141.88,
          "after": 7305.58
        },
        "getBlock, 400 transactions": {
          "before": 147711.92,
          "after": 6673.5
        },
        "getSignaturesForAddress, 1,000": {
          "before": 39093.21,
          "after": 470.79
        },
        "getMultipleAccountsInfo, 100": {
          "before": 3467.38,
          "after": 217.54
        },
        "getLeaderSchedule, one epoch": {
          "before": 361448.12,
          "after": 4013.04
        },
        "getVoteAccounts, 1,030": {
          "before": 28243.08,
          "after": 1008.87
        },
        "getSignatureStatuses, 256": {
          "before": 14722.71,
          "after": 243
        },
        "build, sign, serialize a swap (v0)": {
          "before": 724.34,
          "after": 60.17
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5429.91,
          "after": 79.6
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1665.5,
          "after": 50.7
        },
        "simulateTransaction, 80 log lines": {
          "before": 208.48,
          "after": 25.72
        },
        "VersionedTransaction.deserialize": {
          "before": 62.64,
          "after": 10.17
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 23.01,
          "after": 11.35
        },
        "Transaction.from": {
          "before": 414.9,
          "after": 26.09
        },
        "getAssociatedTokenAddressSync": {
          "before": 260.79,
          "after": 9.6
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 12169.33,
          "after": 3894.96
        },
        "Keypair.generate": {
          "before": 149.07,
          "after": 58.04
        },
        "Keypair.fromSecretKey": {
          "before": 147.48,
          "after": 54.65
        },
        "new PublicKey(text)": {
          "before": 1.8,
          "after": 0.51
        },
        "publicKey.toBase58()": {
          "before": 2.84,
          "after": 0.39
        }
      }
    },
    {
      "name": "node 24",
      "version": "24.13.0",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 214902.96,
          "after": 7602.29
        },
        "getBlock, 400 transactions": {
          "before": 141743.29,
          "after": 6972.63
        },
        "getSignaturesForAddress, 1,000": {
          "before": 33941.75,
          "after": 466.88
        },
        "getMultipleAccountsInfo, 100": {
          "before": 2994.67,
          "after": 202.37
        },
        "getLeaderSchedule, one epoch": {
          "before": 366313,
          "after": 3787.17
        },
        "getVoteAccounts, 1,030": {
          "before": 29238.67,
          "after": 908.63
        },
        "getSignatureStatuses, 256": {
          "before": 12754.38,
          "after": 227.25
        },
        "build, sign, serialize a swap (v0)": {
          "before": 701.71,
          "after": 60.2
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5678.34,
          "after": 87.61
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1666.69,
          "after": 48.69
        },
        "simulateTransaction, 80 log lines": {
          "before": 194.45,
          "after": 22.89
        },
        "VersionedTransaction.deserialize": {
          "before": 57.63,
          "after": 10.68
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 21.67,
          "after": 10.42
        },
        "Transaction.from": {
          "before": 430.79,
          "after": 28.97
        },
        "getAssociatedTokenAddressSync": {
          "before": 273.26,
          "after": 10.47
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 12255.33,
          "after": 3748.63
        },
        "Keypair.generate": {
          "before": 140.99,
          "after": 46.98
        },
        "Keypair.fromSecretKey": {
          "before": 137.15,
          "after": 44.4
        },
        "new PublicKey(text)": {
          "before": 1.83,
          "after": 0.49
        },
        "publicKey.toBase58()": {
          "before": 2.84,
          "after": 0.42
        }
      }
    },
    {
      "name": "node 22",
      "version": "22.23.4",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 211166.71,
          "after": 8043.25
        },
        "getBlock, 400 transactions": {
          "before": 140339.12,
          "after": 7580.79
        },
        "getSignaturesForAddress, 1,000": {
          "before": 33746.71,
          "after": 493.42
        },
        "getMultipleAccountsInfo, 100": {
          "before": 3370.5,
          "after": 234.92
        },
        "getLeaderSchedule, one epoch": {
          "before": 369266.46,
          "after": 4945.04
        },
        "getVoteAccounts, 1,030": {
          "before": 28714.96,
          "after": 987.29
        },
        "getSignatureStatuses, 256": {
          "before": 12830.83,
          "after": 243.67
        },
        "build, sign, serialize a swap (v0)": {
          "before": 733.75,
          "after": 62.13
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5404.21,
          "after": 82.29
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1601.71,
          "after": 49.87
        },
        "simulateTransaction, 80 log lines": {
          "before": 192.17,
          "after": 29.46
        },
        "VersionedTransaction.deserialize": {
          "before": 60.26,
          "after": 11.17
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 24.5,
          "after": 11.73
        },
        "Transaction.from": {
          "before": 428.09,
          "after": 30.54
        },
        "getAssociatedTokenAddressSync": {
          "before": 244.89,
          "after": 9.36
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 13468.62,
          "after": 5076.33
        },
        "Keypair.generate": {
          "before": 135.86,
          "after": 55.26
        },
        "Keypair.fromSecretKey": {
          "before": 128.83,
          "after": 48.42
        },
        "new PublicKey(text)": {
          "before": 1.77,
          "after": 0.47
        },
        "publicKey.toBase58()": {
          "before": 2.77,
          "after": 0.43
        }
      }
    },
    {
      "name": "chrome 159",
      "version": "159.0.0.0",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 151200,
          "after": 16200
        },
        "getBlock, 400 transactions": {
          "before": 106800,
          "after": 5800
        },
        "getSignaturesForAddress, 1,000": {
          "before": 13800,
          "after": 300
        },
        "getMultipleAccountsInfo, 100": {
          "before": 2300,
          "after": 400
        },
        "getLeaderSchedule, one epoch": {
          "before": 302600,
          "after": 3300
        },
        "getVoteAccounts, 1,030": {
          "before": 23800,
          "after": 600
        },
        "getSignatureStatuses, 256": {
          "before": 5000,
          "after": 100
        },
        "build, sign, serialize a swap (v0)": {
          "before": 660,
          "after": 139
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 4992,
          "after": 444
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 472,
          "after": 377
        },
        "simulateTransaction, 80 log lines": {
          "before": 214,
          "after": 26
        },
        "VersionedTransaction.deserialize": {
          "before": 52,
          "after": 11
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 20,
          "after": 10
        },
        "Transaction.from": {
          "before": 462,
          "after": 32
        },
        "getAssociatedTokenAddressSync": {
          "before": 56,
          "after": 9
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 26400,
          "after": 5400
        },
        "Keypair.generate": {
          "before": 43,
          "after": 43
        },
        "Keypair.fromSecretKey": {
          "before": 44,
          "after": 43
        },
        "new PublicKey(text)": {
          "before": 1.8,
          "after": 0.65
        },
        "publicKey.toBase58()": {
          "before": 3.3,
          "after": 0.45
        }
      }
    },
    {
      "name": "bun 1.3",
      "version": "1.3.11",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 138037.71,
          "after": 5745.17
        },
        "getBlock, 400 transactions": {
          "before": 118280.29,
          "after": 6469.08
        },
        "getSignaturesForAddress, 1,000": {
          "before": 10139.25,
          "after": 435.88
        },
        "getMultipleAccountsInfo, 100": {
          "before": 2149.25,
          "after": 202.37
        },
        "getLeaderSchedule, one epoch": {
          "before": 233418.92,
          "after": 8173.96
        },
        "getVoteAccounts, 1,030": {
          "before": 23402.83,
          "after": 1032.75
        },
        "getSignatureStatuses, 256": {
          "before": 4289.04,
          "after": 136.67
        },
        "build, sign, serialize a swap (v0)": {
          "before": 656.78,
          "after": 37.45
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5165.82,
          "after": 58.57
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1060.7,
          "after": 29.4
        },
        "simulateTransaction, 80 log lines": {
          "before": 165.96,
          "after": 21.03
        },
        "VersionedTransaction.deserialize": {
          "before": 52.15,
          "after": 9.6
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 23.95,
          "after": 10.92
        },
        "Transaction.from": {
          "before": 442.28,
          "after": 25.37
        },
        "getAssociatedTokenAddressSync": {
          "before": 129.08,
          "after": 8.39
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 11016.21,
          "after": 2731.17
        },
        "Keypair.generate": {
          "before": 84.19,
          "after": 13.01
        },
        "Keypair.fromSecretKey": {
          "before": 86.59,
          "after": 13.36
        },
        "new PublicKey(text)": {
          "before": 2.72,
          "after": 0.41
        },
        "publicKey.toBase58()": {
          "before": 2.74,
          "after": 0.33
        }
      }
    }
  ]
};
export const rust = {
  "date": "2026-12-25",
  "machine": "Apple M2 Max",
  "node": "24.13.0",
  "client": "4.5.2",
  "unit": "microseconds per call, median of three runs of nine rounds",
  "jobs": {
    "load 5,000 accounts": {
      "before": 213271.04,
      "after": 7538.33,
      "rust": 7290.5
    },
    "read a real mainnet block": {
      "before": 239911.42,
      "after": 11374.54,
      "rust": 8523.58
    },
    "read 1,000 signatures": {
      "before": 33420.08,
      "after": 462.29,
      "rust": 432.79
    },
    "read 100 accounts": {
      "before": 3008.25,
      "after": 210.29,
      "rust": 129.25
    },
    "build, sign, serialize a swap (v0)": {
      "before": 709.68,
      "after": 65.27,
      "rust": 15.67
    },
    "build, sign, serialize a swap (legacy)": {
      "before": 5396.58,
      "after": 95.64,
      "rust": 14.77
    },
    "read a v0 transaction from bytes": {
      "before": 58.84,
      "after": 8.7,
      "rust": 0.19
    },
    "find one token address": {
      "before": 234.41,
      "after": 9.18,
      "rust": 2.59
    }
  }
};
