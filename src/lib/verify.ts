import "server-only";
import { createHmac } from "node:crypto";
import { isMock } from "./mock";
import { readVerified, writeVerification } from "./solana";
import { fetchCallPost, parseHandleFromUrl, parseTweetId } from "./tweet";

export class VerifyError extends Error {}

const HANDLE = /^[A-Za-z0-9_]{1,15}$/;

export function cleanHandle(input: string): string {
  const h = input.trim().replace(/^@/, "").replace(/^https?:\/\/(x|twitter)\.com\//i, "").split(/[/?]/)[0];
  if (!HANDLE.test(h)) throw new VerifyError("That doesn't look like an X handle.");
  return h;
}

// The code is derived from the handle with a server secret, so nothing needs
// storing between "get code" and "check post", and nobody can guess it.
export function codeFor(handle: string): string {
  const secret = process.env.CALLPROOF_SECRET_KEY || (isMock() ? "demo" : "");
  if (!secret) throw new Error("CALLPROOF_SECRET_KEY is not set");
  const mac = createHmac("sha256", secret).update("verify:" + handle.toLowerCase()).digest("hex");
  return parseInt(mac.slice(0, 10), 16).toString(36).slice(0, 6).toUpperCase().padStart(6, "0");
}

export function postText(handle: string): string {
  return `verifying my calls on callproof. code: ${codeFor(handle)}`;
}

export async function checkVerification(handleInput: string, url: string) {
  const handle = cleanHandle(handleInput);
  const existing = (await readVerified(true)).find((v) => v.h.toLowerCase() === handle.toLowerCase());
  if (existing) return { handle: existing.h, sig: existing.sig, already: true };

  const id = parseTweetId(url);
  if (!id) throw new VerifyError("Paste the link to the post with your code.");
  const code = codeFor(handle);

  let author: string | null;
  let text: string | null;
  if (isMock()) {
    author = parseHandleFromUrl(url);
    text = postText(handle);
  } else {
    const post = await fetchCallPost(id);
    author = post.handle;
    text = post.text;
  }
  if (!text || !author) throw new VerifyError("Couldn't read that post. Make sure it's public, then try again.");
  if (author.toLowerCase() !== handle.toLowerCase()) {
    throw new VerifyError(`That post is from @${author}, not @${handle}.`);
  }
  if (!text.toUpperCase().includes(code.toUpperCase())) {
    throw new VerifyError(`The post doesn't contain your code ${code}.`);
  }
  const sig = await writeVerification({ h: author, post: id });
  return { handle: author, sig, already: false };
}
