// The Rust side: the official solana-rpc-client reads the same replies, and the official crates build the same swaps.
use base64::Engine;
use serde_json::{Value, json};
use solana_client_types::response::RpcKeyedAccount;
use solana_commitment_config::CommitmentConfig;
use solana_hash::Hash;
use solana_instruction::{AccountMeta, Instruction};
use solana_keypair::Keypair;
use solana_message::{Message, VersionedMessage, v0};
use solana_pubkey::Pubkey;
use solana_rpc_client::{
    nonblocking::rpc_client::RpcClient,
    rpc_client::RpcClientConfig,
    rpc_sender::{RpcSender, RpcTransportStats},
};
use solana_rpc_client_api::{client_error::Result as ClientResult, config::RpcBlockConfig, request::RpcRequest};
use solana_signer::Signer;
use solana_transaction::{Transaction, versioned::VersionedTransaction};
use solana_transaction_status_client_types::UiTransactionEncoding;
use std::{hint::black_box, str::FromStr, time::Instant};

/// Answers at once with a saved reply. Reads it the way the client's own HttpSender does.
struct Saved(Vec<u8>);
#[async_trait::async_trait]
impl RpcSender for Saved {
    async fn send(&self, _: RpcRequest, _: Value) -> ClientResult<Value> {
        let mut json: Value = serde_json::from_slice(&self.0).unwrap();
        Ok(json["result"].take())
    }
    fn get_transport_stats(&self) -> RpcTransportStats {
        RpcTransportStats::default()
    }
    fn url(&self) -> String {
        "saved".into()
    }
}

fn read(name: &str) -> Vec<u8> {
    std::fs::read(format!("{}/{name}.json", std::env::args().nth(1).unwrap())).unwrap()
}
fn server(name: &str) -> RpcClient {
    RpcClient::new_sender(Saved(read(name)), RpcClientConfig::with_commitment(CommitmentConfig::confirmed()))
}
/// Median of nine rounds after four to warm up, microseconds per call.
fn time(n: usize, mut job: impl FnMut(usize)) -> f64 {
    let mut times: Vec<f64> = (0..13)
        .map(|_| {
            let start = Instant::now();
            (0..n).for_each(&mut job);
            start.elapsed().as_secs_f64() * 1e6 / n as f64
        })
        .skip(4)
        .collect();
    times.sort_by(f64::total_cmp);
    times[4]
}
fn key(v: &Value) -> Pubkey {
    Pubkey::from_str(v.as_str().unwrap()).unwrap()
}

fn main() {
    let run = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
    let jobs: Value = serde_json::from_slice(&read("jobs")).unwrap();
    let secret: Vec<u8> = jobs["payer"].as_array().unwrap().iter().map(|b| b.as_u64().unwrap() as u8).collect();
    let payer = Keypair::try_from(&secret[..]).unwrap();
    let owner = payer.pubkey();
    let hash = Hash::from_str(jobs["blockhash"].as_str().unwrap()).unwrap();
    let mints: Vec<Pubkey> = jobs["mints"].as_array().unwrap().iter().map(key).collect();
    let swaps: Vec<Vec<Instruction>> = jobs["swaps"].as_array().unwrap().iter().map(|list| {
        list.as_array().unwrap().iter().map(|ix| Instruction {
            program_id: key(&ix["programId"]),
            accounts: ix["keys"].as_array().unwrap().iter().map(|k| AccountMeta { pubkey: key(&k[0]), is_signer: k[1].as_bool().unwrap(), is_writable: k[2].as_bool().unwrap() }).collect(),
            data: base64::engine::general_purpose::STANDARD.decode(ix["data"].as_str().unwrap()).unwrap(),
        }).collect()
    }).collect();
    let token = Pubkey::from_str("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA").unwrap();
    let ata = Pubkey::from_str("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL").unwrap();
    let token_address = |mint: &Pubkey| Pubkey::find_program_address(&[owner.as_ref(), token.as_ref(), mint.as_ref()], &ata).0;
    let build_v0 = |ixs: &[Instruction]| {
        let message = v0::Message::try_compile(&owner, ixs, &[], hash).unwrap();
        wincode::serialize(&VersionedTransaction::try_new(VersionedMessage::V0(message), &[&payer]).unwrap()).unwrap()
    };
    let build_legacy = |ixs: &[Instruction]| {
        wincode::serialize(&Transaction::new(&[&payer], Message::new(ixs, Some(&owner)), hash)).unwrap()
    };

    let (accounts, hundred, signatures, block) = (server("accounts"), server("hundred"), server("signatures"), server("block"));
    let raw = read("accounts");
    let config = || RpcBlockConfig { encoding: Some(UiTransactionEncoding::Json), max_supported_transaction_version: Some(1), ..Default::default() };
    assert_eq!(run.block_on(accounts.get_program_accounts(&token)).unwrap().len(), 5000);
    assert_eq!(run.block_on(signatures.get_signatures_for_address(&token)).unwrap().len(), 1000);
    assert_eq!(run.block_on(block.get_block_with_config(1, config())).unwrap().transactions.unwrap().len(), jobs["blockTransactions"].as_u64().unwrap() as usize);
    let wires: Vec<Vec<u8>> = swaps.iter().map(|s| build_v0(s)).collect();

    #[derive(serde::Deserialize)]
    struct Reply { result: Vec<RpcKeyedAccount> }
    let out = json!({
        "accounts": time(1, |_| { black_box(run.block_on(accounts.get_program_accounts(&token)).unwrap()); }),
        "accountsDirect": time(1, |_| {
            let reply: Reply = serde_json::from_slice(&raw).unwrap();
            black_box(reply.result.iter().map(|a| (Pubkey::from_str(&a.pubkey).unwrap(), a.account.to_account().unwrap())).collect::<Vec<_>>());
        }),
        "hundred": time(1, |_| { black_box(run.block_on(hundred.get_multiple_accounts(&mints[..100])).unwrap()); }),
        "signatures": time(1, |_| { black_box(run.block_on(signatures.get_signatures_for_address(&token)).unwrap()); }),
        "block": time(1, |_| { black_box(run.block_on(block.get_block_with_config(1, config())).unwrap()); }),
        "swapV0": time(200, |i| { black_box(build_v0(&swaps[i])); }),
        "swapLegacy": time(200, |i| { black_box(build_legacy(&swaps[i])); }),
        "readV0": time(200, |i| { black_box(wincode::deserialize::<VersionedTransaction>(&wires[i]).unwrap()); }),
        "tokenAddress": time(200, |i| { black_box(token_address(&mints[i])); }),
        "check": mints[..3].iter().map(|m| token_address(m).to_string()).collect::<Vec<_>>().join(","),
        "bytes": [wires[0].len(), build_legacy(&swaps[0]).len()],
    });
    println!("{out}");
}
