// Creates the app's ledger wallet. Run: node scripts/new-wallet.mjs
// Paste the printed secret into CALLPROOF_SECRET_KEY. Keep it private.
import { generateKeyPairSync } from "node:crypto";
import bs58 from "bs58";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const seed = Buffer.from(privateKey.export({ format: "jwk" }).d, "base64url");
const pub = Buffer.from(publicKey.export({ format: "jwk" }).x, "base64url");
const secret = Buffer.concat([seed, pub]);

console.log("Ledger wallet address (fund this with devnet SOL):");
console.log("  " + bs58.encode(pub));
console.log("\nCALLPROOF_SECRET_KEY (put in .env.local and in Vercel, never in git):");
console.log("  " + bs58.encode(secret));
