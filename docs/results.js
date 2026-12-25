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
          "before": 236517.88,
          "after": 5627.96
        },
        "getBlock, 400 transactions": {
          "before": 149032.79,
          "after": 6358.5
        },
        "getSignaturesForAddress, 1,000": {
          "before": 39814.25,
          "after": 495.67
        },
        "getMultipleAccountsInfo, 100": {
          "before": 3353,
          "after": 202.79
        },
        "getLeaderSchedule, one epoch": {
          "before": 363909.58,
          "after": 4039.54
        },
        "getVoteAccounts, 1,030": {
          "before": 28567.71,
          "after": 1018.29
        },
        "getSignatureStatuses, 256": {
          "before": 14916.71,
          "after": 246.75
        },
        "build, sign, serialize a swap (v0)": {
          "before": 732.46,
          "after": 53.17
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5542.6,
          "after": 73.62
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1667.13,
          "after": 49.04
        },
        "simulateTransaction, 80 log lines": {
          "before": 196.69,
          "after": 22.11
        },
        "VersionedTransaction.deserialize": {
          "before": 60.09,
          "after": 8.13
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 22.74,
          "after": 8.69
        },
        "Transaction.from": {
          "before": 413.51,
          "after": 23.82
        },
        "getAssociatedTokenAddressSync": {
          "before": 250.6,
          "after": 9.53
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 12533.75,
          "after": 3845.08
        },
        "Keypair.generate": {
          "before": 150.43,
          "after": 58.94
        },
        "Keypair.fromSecretKey": {
          "before": 140.54,
          "after": 53.59
        },
        "tweetnacl, sign a message": {
          "before": 2285.25,
          "after": 86.55
        },
        "tweetnacl, check a signature": {
          "before": 4548.29,
          "after": 94.25
        },
        "new PublicKey(text)": {
          "before": 1.78,
          "after": 0.5
        },
        "publicKey.toBase58()": {
          "before": 2.76,
          "after": 0.38
        }
      }
    },
    {
      "name": "node 24",
      "version": "24.13.0",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 214383,
          "after": 5622.92
        },
        "getBlock, 400 transactions": {
          "before": 141691.37,
          "after": 7046.46
        },
        "getSignaturesForAddress, 1,000": {
          "before": 33825.63,
          "after": 469.71
        },
        "getMultipleAccountsInfo, 100": {
          "before": 3090.08,
          "after": 172.63
        },
        "getLeaderSchedule, one epoch": {
          "before": 376330.46,
          "after": 3934.04
        },
        "getVoteAccounts, 1,030": {
          "before": 29757.79,
          "after": 902.12
        },
        "getSignatureStatuses, 256": {
          "before": 12637.17,
          "after": 227.58
        },
        "build, sign, serialize a swap (v0)": {
          "before": 724.91,
          "after": 47.17
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5536.16,
          "after": 68.94
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1671.55,
          "after": 45.64
        },
        "simulateTransaction, 80 log lines": {
          "before": 193.29,
          "after": 20.89
        },
        "VersionedTransaction.deserialize": {
          "before": 57.99,
          "after": 8.22
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 21.95,
          "after": 8.86
        },
        "Transaction.from": {
          "before": 416.26,
          "after": 25.19
        },
        "getAssociatedTokenAddressSync": {
          "before": 227.76,
          "after": 8.41
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 12069.88,
          "after": 3643.58
        },
        "Keypair.generate": {
          "before": 137.87,
          "after": 44.81
        },
        "Keypair.fromSecretKey": {
          "before": 136.85,
          "after": 45.24
        },
        "tweetnacl, sign a message": {
          "before": 1416.21,
          "after": 74.56
        },
        "tweetnacl, check a signature": {
          "before": 2847.39,
          "after": 88.23
        },
        "new PublicKey(text)": {
          "before": 1.8,
          "after": 0.49
        },
        "publicKey.toBase58()": {
          "before": 2.77,
          "after": 0.35
        }
      }
    },
    {
      "name": "node 22",
      "version": "22.23.4",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 210278.29,
          "after": 6180.21
        },
        "getBlock, 400 transactions": {
          "before": 140114.71,
          "after": 7524.96
        },
        "getSignaturesForAddress, 1,000": {
          "before": 32799.04,
          "after": 485.04
        },
        "getMultipleAccountsInfo, 100": {
          "before": 3045.83,
          "after": 185.63
        },
        "getLeaderSchedule, one epoch": {
          "before": 364994.29,
          "after": 4833.29
        },
        "getVoteAccounts, 1,030": {
          "before": 29055.58,
          "after": 1023.17
        },
        "getSignatureStatuses, 256": {
          "before": 12435.87,
          "after": 242.46
        },
        "build, sign, serialize a swap (v0)": {
          "before": 724.7,
          "after": 50.27
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5467.11,
          "after": 70.97
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1593.41,
          "after": 46.04
        },
        "simulateTransaction, 80 log lines": {
          "before": 194.09,
          "after": 28.82
        },
        "VersionedTransaction.deserialize": {
          "before": 60.42,
          "after": 9.08
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 24.35,
          "after": 9.81
        },
        "Transaction.from": {
          "before": 419.51,
          "after": 26.41
        },
        "getAssociatedTokenAddressSync": {
          "before": 218.59,
          "after": 8.15
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 13212.75,
          "after": 4259.33
        },
        "Keypair.generate": {
          "before": 132.66,
          "after": 54.88
        },
        "Keypair.fromSecretKey": {
          "before": 132.98,
          "after": 50.45
        },
        "tweetnacl, sign a message": {
          "before": 1362.59,
          "after": 80.73
        },
        "tweetnacl, check a signature": {
          "before": 2738.73,
          "after": 89.62
        },
        "new PublicKey(text)": {
          "before": 1.81,
          "after": 0.48
        },
        "publicKey.toBase58()": {
          "before": 2.87,
          "after": 0.38
        }
      }
    },
    {
      "name": "chrome 159",
      "version": "159.0.0.0",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 145700,
          "after": 14500
        },
        "getBlock, 400 transactions": {
          "before": 103900,
          "after": 5600
        },
        "getSignaturesForAddress, 1,000": {
          "before": 13300,
          "after": 200
        },
        "getMultipleAccountsInfo, 100": {
          "before": 2300,
          "after": 400
        },
        "getLeaderSchedule, one epoch": {
          "before": 302900,
          "after": 3300
        },
        "getVoteAccounts, 1,030": {
          "before": 23700,
          "after": 600
        },
        "getSignatureStatuses, 256": {
          "before": 4900,
          "after": 100
        },
        "build, sign, serialize a swap (v0)": {
          "before": 661,
          "after": 130
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 4902,
          "after": 422
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 478,
          "after": 378
        },
        "simulateTransaction, 80 log lines": {
          "before": 214,
          "after": 23
        },
        "VersionedTransaction.deserialize": {
          "before": 53,
          "after": 7
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 21,
          "after": 8
        },
        "Transaction.from": {
          "before": 452,
          "after": 25
        },
        "getAssociatedTokenAddressSync": {
          "before": 56,
          "after": 10
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 25900,
          "after": 5400
        },
        "Keypair.generate": {
          "before": 44,
          "after": 44
        },
        "Keypair.fromSecretKey": {
          "before": 43,
          "after": 43
        },
        "tweetnacl, sign a message": {
          "before": 1982,
          "after": 2007
        },
        "tweetnacl, check a signature": {
          "before": 3920,
          "after": 3908
        },
        "new PublicKey(text)": {
          "before": 1.85,
          "after": 0.7
        },
        "publicKey.toBase58()": {
          "before": 3.2,
          "after": 0.35
        }
      }
    },
    {
      "name": "bun 1.3",
      "version": "1.3.11",
      "jobs": {
        "getProgramAccounts, 5,000 accounts": {
          "before": 137137.92,
          "after": 4602.58
        },
        "getBlock, 400 transactions": {
          "before": 114797.96,
          "after": 5844.46
        },
        "getSignaturesForAddress, 1,000": {
          "before": 10185.92,
          "after": 355.5
        },
        "getMultipleAccountsInfo, 100": {
          "before": 1991.75,
          "after": 154.83
        },
        "getLeaderSchedule, one epoch": {
          "before": 228869.67,
          "after": 7851
        },
        "getVoteAccounts, 1,030": {
          "before": 24198.92,
          "after": 1047.83
        },
        "getSignatureStatuses, 256": {
          "before": 4087.58,
          "after": 139.87
        },
        "build, sign, serialize a swap (v0)": {
          "before": 664.63,
          "after": 28.24
        },
        "build, sign, serialize a swap (legacy)": {
          "before": 5208.95,
          "after": 49.66
        },
        "build, sign, serialize a transfer (legacy)": {
          "before": 1068.05,
          "after": 28.17
        },
        "simulateTransaction, 80 log lines": {
          "before": 163.74,
          "after": 18.58
        },
        "VersionedTransaction.deserialize": {
          "before": 51.94,
          "after": 5.92
        },
        "VersionedTransaction.deserialize, version 1": {
          "before": 20.22,
          "after": 6.65
        },
        "Transaction.from": {
          "before": 447.29,
          "after": 27.28
        },
        "getAssociatedTokenAddressSync": {
          "before": 127.54,
          "after": 8.06
        },
        "AccountLayout.decode, 5,000 token accounts": {
          "before": 11736.38,
          "after": 2974
        },
        "Keypair.generate": {
          "before": 86.05,
          "after": 13.31
        },
        "Keypair.fromSecretKey": {
          "before": 85.14,
          "after": 13.31
        },
        "tweetnacl, sign a message": {
          "before": 1784.56,
          "after": 24.85
        },
        "tweetnacl, check a signature": {
          "before": 3527.8,
          "after": 37
        },
        "new PublicKey(text)": {
          "before": 2.67,
          "after": 0.42
        },
        "publicKey.toBase58()": {
          "before": 2.82,
          "after": 0.32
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
      "before": 213090.08,
      "after": 5274.67,
      "rust": 7445.42
    },
    "read a real mainnet block": {
      "before": 236726.29,
      "after": 11108.83,
      "rust": 8599.21
    },
    "read 1,000 signatures": {
      "before": 33586.25,
      "after": 468.37,
      "rust": 424.58
    },
    "read 100 accounts": {
      "before": 3037.42,
      "after": 177.29,
      "rust": 126.46
    },
    "build, sign, serialize a swap (v0)": {
      "before": 709.52,
      "after": 43.34,
      "rust": 15.65
    },
    "build, sign, serialize a swap (legacy)": {
      "before": 5481.41,
      "after": 68.35,
      "rust": 14.83
    },
    "read a v0 transaction from bytes": {
      "before": 58.29,
      "after": 6.18,
      "rust": 0.19
    },
    "find one token address": {
      "before": 235.42,
      "after": 9.02,
      "rust": 2.59
    }
  }
};
