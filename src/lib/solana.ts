import "server-only";
import {
  address as toAddress,
  appendTransactionMessageInstruction,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createTransactionMessage,
  getBase58Encoder,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type KeyPairSigner,
} from "@solana/kit";
import type { Signature } from "@solana/kit";
import { getAddMemoInstruction } from "@solana-program/memo";
import { isMock } from "./mock";
import { timed } from "./timing";

// Every receipt is a memo transaction signed by one app wallet.
// That wallet's history on Solana is the public ledger: anyone can read it
// on an explorer and check that no record was changed or removed.

export type ReceiptRecord = {
  id: string; // X post id
  h: string | null; // caller handle
  m: string; // token mint
  s: string; // token symbol
  p: number; // entry price in USD
  ts: number; // call time, unix sec
};

export type LedgerEntry = ReceiptRecord & { sig: string; recordedAt: number | null };

export const CLUSTER = process.env.SOLANA_CLUSTER || "devnet";
const PUBLIC_RPC = `https://api.${CLUSTER}.solana.com`;
const RPC_URL = process.env.SOLANA_RPC_URL || PUBLIC_RPC;
// Ledger reads need the memo text in getSignaturesForAddress. Some providers
// (Helius) return memo: null there, so reads default to the public RPC.
const READ_RPC_URL = process.env.SOLANA_READ_RPC_URL || PUBLIC_RPC;
const APP_TAG = "callproof:v1";

export function explorerTx(sig: string) {
  return `https://explorer.solana.com/tx/${sig}${CLUSTER === "mainnet-beta" ? "" : `?cluster=${CLUSTER}`}`;
}
export function explorerAddress(addr: string) {
  return `https://explorer.solana.com/address/${addr}${CLUSTER === "mainnet-beta" ? "" : `?cluster=${CLUSTER}`}`;
}

let signerPromise: Promise<KeyPairSigner> | null = null;
function getSigner(): Promise<KeyPairSigner> {
  if (!signerPromise) {
    const raw = process.env.CALLPROOF_SECRET_KEY;
    if (!raw) throw new Error("CALLPROOF_SECRET_KEY is not set");
    const bytes = raw.trim().startsWith("[")
      ? new Uint8Array(JSON.parse(raw))
      : new Uint8Array(getBase58Encoder().encode(raw.trim()));
    signerPromise = createKeyPairSignerFromBytes(bytes);
  }
  return signerPromise;
}

export async function ledgerAddress(): Promise<string> {
  if (isMock()) return "MockLedger1111111111111111111111111111111111";
  return (await getSigner()).address;
}

const rpc = () => createSolanaRpc(RPC_URL);
const readRpc = () => createSolanaRpc(READ_RPC_URL);

export function encodeMemo(r: ReceiptRecord): string {
  return `${APP_TAG} ${JSON.stringify(r)}`;
}

export function decodeMemo(memo: string | null | undefined): ReceiptRecord | null {
  if (!memo) return null;
  // RPC returns memos as "[length] text", joined by "; " when there are several.
  for (const part of memo.split(/;\s(?=\[\d+\])/)) {
    const text = part.replace(/^\[\d+\]\s*/, "");
    if (!text.startsWith(APP_TAG + " ")) continue;
    try {
      const r = JSON.parse(text.slice(APP_TAG.length + 1));
      if (typeof r.id === "string" && typeof r.m === "string" && typeof r.p === "number") return r;
    } catch {
      // not ours
    }
  }
  return null;
}

// Verified callers: a caller proves they own an X account by posting a code.
// The proof is written to the same ledger, so verification is public too.
const VERIFY_TAG = "callproof:verify:v1";
export type Verification = { h: string; post: string };
export type VerifiedEntry = Verification & { sig: string; at: number | null };

export function decodeVerify(memo: string | null | undefined): Verification | null {
  if (!memo) return null;
  for (const part of memo.split(/;\s(?=\[\d+\])/)) {
    const text = part.replace(/^\[\d+\]\s*/, "");
    if (!text.startsWith(VERIFY_TAG + " ")) continue;
    try {
      const v = JSON.parse(text.slice(VERIFY_TAG.length + 1));
      if (typeof v.h === "string" && typeof v.post === "string") return v;
    } catch {
      // not ours
    }
  }
  return null;
}

// ---- demo ledger ----
const g = globalThis as unknown as { __mockLedger?: LedgerEntry[]; __mockVerified?: VerifiedEntry[] };
const mockLedger = () => (g.__mockLedger ??= []);
const mockVerified = () => (g.__mockVerified ??= []);
const mockSig = () => "mock" + Math.random().toString(36).slice(2) + Date.now().toString(36);

type Parsed = { entries: LedgerEntry[]; verified: VerifiedEntry[] };
let cache: { at: number; data: Parsed } | null = null;

const MEMO_PROGRAM = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

// True if any of these transactions ran the memo program. A ledger whose
// transactions are all plain transfers (a new wallet that was only funded)
// is genuinely empty.
async function memosHidden(signatures: Signature[]): Promise<boolean> {
  for (const sig of signatures) {
    const tx = await readRpc()
      .getTransaction(sig, { commitment: "confirmed", encoding: "json", maxSupportedTransactionVersion: 0 })
      .send();
    if (tx?.meta?.logMessages?.some((l) => l.includes(MEMO_PROGRAM))) return true;
  }
  return false;
}

async function readAll(force: boolean): Promise<Parsed> {
  if (isMock()) return { entries: [...mockLedger()], verified: [...mockVerified()] };
  if (!force && cache && Date.now() - cache.at < 20_000) return cache.data;
  const addr = toAddress(await ledgerAddress());
  // "confirmed", not the default "finalized": a memo written a few seconds ago
  // must already count, or a quick repeat could write the same post again.
  const sigs = await timed("solana ledger read", () => readRpc().getSignaturesForAddress(addr, { limit: 1000, commitment: "confirmed" }).send());
  // Some RPCs (Helius) return memo: null here even for memo transactions. That
  // would look like an empty ledger and let every post be written again, so
  // when no memo text comes back, check the newest transactions themselves.
  if (sigs.length > 0 && sigs.every((s) => !s.memo) && (await memosHidden(sigs.slice(0, 3).map((s) => s.signature)))) {
    throw new Error("The Solana RPC returned no memo text for the ledger. Set SOLANA_READ_RPC_URL to an RPC that includes memos.");
  }
  const entries: LedgerEntry[] = [];
  const verified: VerifiedEntry[] = [];
  const seen = new Set<string>();
  const seenH = new Set<string>();
  for (const s of sigs) {
    if (s.err) continue;
    const at = s.blockTime == null ? null : Number(s.blockTime);
    const r = decodeMemo(s.memo);
    if (r && !seen.has(r.id)) {
      seen.add(r.id);
      entries.push({ ...r, sig: s.signature, recordedAt: at });
      continue;
    }
    const v = decodeVerify(s.memo);
    if (v && !seenH.has(v.h.toLowerCase())) {
      seenH.add(v.h.toLowerCase());
      verified.push({ ...v, sig: s.signature, at });
    }
  }
  const data = { entries, verified };
  cache = { at: Date.now(), data };
  return data;
}

export async function readLedger(force = false): Promise<LedgerEntry[]> {
  return (await readAll(force)).entries;
}

export async function readVerified(force = false): Promise<VerifiedEntry[]> {
  return (await readAll(force)).verified;
}

export async function writeReceipt(r: ReceiptRecord): Promise<string> {
  if (isMock()) {
    const sig = mockSig();
    mockLedger().unshift({ ...r, sig, recordedAt: Math.floor(Date.now() / 1000) });
    return sig;
  }
  return writeMemo(encodeMemo(r));
}

export async function writeVerification(v: Verification): Promise<string> {
  if (isMock()) {
    const sig = mockSig();
    mockVerified().unshift({ ...v, sig, at: Math.floor(Date.now() / 1000) });
    return sig;
  }
  return writeMemo(`${VERIFY_TAG} ${JSON.stringify(v)}`);
}

async function writeMemo(memo: string): Promise<string> {
  const signer = await getSigner();
  const client = rpc();
  const sig = await timed("solana send", async () => {
    const { value: blockhash } = await client.getLatestBlockhash().send();
    const message = pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(signer, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
      (m) => appendTransactionMessageInstruction(getAddMemoInstruction({ memo }), m),
    );
    const signed = await signTransactionMessageWithSigners(message);
    await client.sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: "base64" }).send();
    return getSignatureFromTransaction(signed);
  });

  // Polls fast at first: devnet usually confirms in under 2 seconds.
  await timed("solana confirm", async () => {
    const deadline = Date.now() + 20_000;
    for (let i = 0; Date.now() < deadline; i++) {
      await new Promise((res) => setTimeout(res, i < 6 ? 300 : 700));
      const { value } = await client.getSignatureStatuses([sig]).send();
      const st = value[0];
      if (st?.err) throw new Error("Solana rejected the transaction");
      if (st && (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) return;
    }
    // sent, still confirming
  }).finally(() => {
    cache = null;
  });
  return sig;
}
