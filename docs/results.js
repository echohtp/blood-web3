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
          "before": 226848.71,
          "after": 5545.21
        },
        "getBlock, 400 transactions": {
          "before": 143332.25,
          "after": 5784.08
        },
        "getSignaturesForAddress, 1,000": {
          "before": 38762.54,
          "after": 386.29
        },
        "getMultipleAccountsInfo, 100": {
          "before": 3232.83,
          "after": 112.71
        },
        "getLeaderSchedule, one epoch": {
          "before": 359737.92,
          "after": 3760.67
        },
        "getVoteAccounts, 1,030": {
          "before": 29044.29,
          "after": 942
        },
        "getSignatureStatuses, 256": {
          "before": 14996.88,
          "after": 106.71
        },
        "build, sign, serialize a swap (v0)": {
          "before": 730.9,
          "after": 44.95
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5495.98,
          "after": 73.26
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1720.84,
          "after": 41.35
        },
        "simulateTransaction, 80 log lines": {
          "before": 190.61,
          "after": 13.59
        },
        "VersionedTransaction.deserialize": {
          "before": 58.89,
          "after": 3.03
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 22.01,
          "after": 2.79
        },
        "Transaction.from": {
          "before": 424.98,
          "after": 20.69
        },
        "getAssociatedTokenAddressSync": {
          "before": 245.5,
          "after": 9.11
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 11910.46,
          "after": 3800.88
        },
        "Keypair.generate": {
          "before": 149.22,
          "after": 56.94
        },
        "Keypair.fromSecretKey": {
          "before": 144.25,
          "after": 52.61
        },
        "tweetnacl, sign a message": {
          "before": 2253.83,
          "after": 84.94
        },
        "tweetnacl, check a signature": {
          "before": 4455.22,
          "after": 89.91
        },
        "new PublicKey(text)": {
          "before": 1.71,
          "after": 0.49
        },
        "publicKey.toBase58()": {
          "before": 2.77,
          "after": 0.26
        }
      }
    },
    {
      "name": "node 24",
      "version": "24.13.0",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 214128.46,
          "after": 5595
        },
        "getBlock, 400 transactions": {
          "before": 135410.71,
          "after": 6460.38
        },
        "getSignaturesForAddress, 1,000": {
          "before": 32868.67,
          "after": 375.67
        },
        "getMultipleAccountsInfo, 100": {
          "before": 2976.5,
          "after": 98.25
        },
        "getLeaderSchedule, one epoch": {
          "before": 365821.67,
          "after": 3612.87
        },
        "getVoteAccounts, 1,030": {
          "before": 28044.71,
          "after": 841.08
        },
        "getSignatureStatuses, 256": {
          "before": 12210.79,
          "after": 99.58
        },
        "build, sign, serialize a swap (v0)": {
          "before": 715.16,
          "after": 40.58
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5464.42,
          "after": 69.55
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1678.21,
          "after": 36.37
        },
        "simulateTransaction, 80 log lines": {
          "before": 183.39,
          "after": 13.36
        },
        "VersionedTransaction.deserialize": {
          "before": 58.91,
          "after": 3.66
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 21.53,
          "after": 3.36
        },
        "Transaction.from": {
          "before": 406.58,
          "after": 21.48
        },
        "getAssociatedTokenAddressSync": {
          "before": 258.02,
          "after": 10.12
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 12192.33,
          "after": 3640.63
        },
        "Keypair.generate": {
          "before": 140.2,
          "after": 44.46
        },
        "Keypair.fromSecretKey": {
          "before": 138.14,
          "after": 43.36
        },
        "tweetnacl, sign a message": {
          "before": 1379.53,
          "after": 72.42
        },
        "tweetnacl, check a signature": {
          "before": 2763.44,
          "after": 86.01
        },
        "new PublicKey(text)": {
          "before": 1.78,
          "after": 0.48
        },
        "publicKey.toBase58()": {
          "before": 2.81,
          "after": 0.22
        }
      }
    },
    {
      "name": "node 22",
      "version": "22.23.4",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 203240.96,
          "after": 5863.62
        },
        "getBlock, 400 transactions": {
          "before": 136210.5,
          "after": 7325.33
        },
        "getSignaturesForAddress, 1,000": {
          "before": 32158.63,
          "after": 381.08
        },
        "getMultipleAccountsInfo, 100": {
          "before": 2940.38,
          "after": 109.38
        },
        "getLeaderSchedule, one epoch": {
          "before": 358679.13,
          "after": 4589.29
        },
        "getVoteAccounts, 1,030": {
          "before": 28655.04,
          "after": 887.62
        },
        "getSignatureStatuses, 256": {
          "before": 12355.04,
          "after": 101.33
        },
        "build, sign, serialize a swap (v0)": {
          "before": 731.21,
          "after": 40.63
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5391.74,
          "after": 69.37
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1651.06,
          "after": 37.82
        },
        "simulateTransaction, 80 log lines": {
          "before": 185.32,
          "after": 20.06
        },
        "VersionedTransaction.deserialize": {
          "before": 60,
          "after": 4.23
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 23.72,
          "after": 4.08
        },
        "Transaction.from": {
          "before": 420.92,
          "after": 23.33
        },
        "getAssociatedTokenAddressSync": {
          "before": 231.16,
          "after": 8.54
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 12762.88,
          "after": 5198.54
        },
        "Keypair.generate": {
          "before": 138.57,
          "after": 52.92
        },
        "Keypair.fromSecretKey": {
          "before": 137.96,
          "after": 48.95
        },
        "tweetnacl, sign a message": {
          "before": 1341.82,
          "after": 77.06
        },
        "tweetnacl, check a signature": {
          "before": 2664.64,
          "after": 85.34
        },
        "new PublicKey(text)": {
          "before": 1.74,
          "after": 0.49
        },
        "publicKey.toBase58()": {
          "before": 2.77,
          "after": 0.23
        }
      }
    },
    {
      "name": "chrome 159",
      "version": "159.0.0.0",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 140700,
          "after": 13900
        },
        "getBlock, 400 transactions": {
          "before": 101800,
          "after": 5000
        },
        "getSignaturesForAddress, 1,000": {
          "before": 13200,
          "after": 200
        },
        "getMultipleAccountsInfo, 100": {
          "before": 2200,
          "after": 300
        },
        "getLeaderSchedule, one epoch": {
          "before": 297700,
          "after": 3000
        },
        "getVoteAccounts, 1,030": {
          "before": 23000,
          "after": 500
        },
        "getSignatureStatuses, 256": {
          "before": 4800,
          "after": 100
        },
        "build, sign, serialize a swap (v0)": {
          "before": 634,
          "after": 117
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 4530,
          "after": 416
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 458,
          "after": 354
        },
        "simulateTransaction, 80 log lines": {
          "before": 208,
          "after": 17
        },
        "VersionedTransaction.deserialize": {
          "before": 51,
          "after": 3
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 19,
          "after": 3
        },
        "Transaction.from": {
          "before": 440,
          "after": 22
        },
        "getAssociatedTokenAddressSync": {
          "before": 57,
          "after": 9
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 26300,
          "after": 5500
        },
        "Keypair.generate": {
          "before": 43,
          "after": 44
        },
        "Keypair.fromSecretKey": {
          "before": 43,
          "after": 43
        },
        "tweetnacl, sign a message": {
          "before": 1863,
          "after": 1904
        },
        "tweetnacl, check a signature": {
          "before": 3796,
          "after": 3780
        },
        "new PublicKey(text)": {
          "before": 1.85,
          "after": 0.7
        },
        "publicKey.toBase58()": {
          "before": 3.2,
          "after": 0.25
        }
      }
    },
    {
      "name": "bun 1.3",
      "version": "1.3.11",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 131234.54,
          "after": 4346.5
        },
        "getBlock, 400 transactions": {
          "before": 113701,
          "after": 5117.92
        },
        "getSignaturesForAddress, 1,000": {
          "before": 11284.62,
          "after": 303.17
        },
        "getMultipleAccountsInfo, 100": {
          "before": 2231.58,
          "after": 108
        },
        "getLeaderSchedule, one epoch": {
          "before": 221171.33,
          "after": 7556.25
        },
        "getVoteAccounts, 1,030": {
          "before": 23861.67,
          "after": 915.96
        },
        "getSignatureStatuses, 256": {
          "before": 3853.33,
          "after": 71.62
        },
        "build, sign, serialize a swap (v0)": {
          "before": 652.36,
          "after": 21.32
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5119.55,
          "after": 46.74
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1080.23,
          "after": 19.76
        },
        "simulateTransaction, 80 log lines": {
          "before": 156.27,
          "after": 13.19
        },
        "VersionedTransaction.deserialize": {
          "before": 50.2,
          "after": 3.06
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 20.49,
          "after": 2.85
        },
        "Transaction.from": {
          "before": 436.14,
          "after": 22.4
        },
        "getAssociatedTokenAddressSync": {
          "before": 124.9,
          "after": 8.41
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 11113.63,
          "after": 2606.37
        },
        "Keypair.generate": {
          "before": 87.37,
          "after": 12.91
        },
        "Keypair.fromSecretKey": {
          "before": 87.06,
          "after": 12.8
        },
        "tweetnacl, sign a message": {
          "before": 1732.4,
          "after": 24.45
        },
        "tweetnacl, check a signature": {
          "before": 3486.05,
          "after": 35.48
        },
        "new PublicKey(text)": {
          "before": 2.68,
          "after": 0.41
        },
        "publicKey.toBase58()": {
          "before": 2.78,
          "after": 0.15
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
      "before": 207285.17,
      "after": 5153.62,
      "rust": 7661.25
    },
    "read a real mainnet block": {
      "before": 231132.38,
      "after": 11145.96,
      "rust": 8398.25
    },
    "read 1,000 signatures": {
      "before": 32763.38,
      "after": 365.25,
      "rust": 423.83
    },
    "read 100 accounts": {
      "before": 2960.12,
      "after": 100.42,
      "rust": 125.29
    },
    "build, sign, serialize a swap (v0)": {
      "before": 708.34,
      "after": 39.49,
      "rust": 15.48
    },
    "build, sign, serialize a swap (legacy)": {
      "before": 5445.24,
      "after": 62.02,
      "rust": 14.65
    },
    "read a v0 transaction from bytes": {
      "before": 57.32,
      "after": 3.87,
      "rust": 0.2
    },
    "find one token address": {
      "before": 244.28,
      "after": 9.03,
      "rust": 2.58
    }
  }
};
