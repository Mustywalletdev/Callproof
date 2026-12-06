"use client";

import { useRef, useState } from "react";
import type { Scorecard } from "@/lib/score";
import { fmtX, toneX } from "@/lib/format";
import { useRowLink } from "./Board";

const MAX_LINKS = 25;
const GAP_MS = 1000;
const ADMIN_STORE = "callproof-admin-key";

type Status = "waiting" | "checking" | "recorded" | "already" | "confirm" | "failed";
type Row = {
  id: string;
  url: string;
  status: Status;
  card?: Scorecard;
  error?: string;
  token: string; // token box for retries
};

const LABEL: Record<Status, string> = {
  waiting: "waiting",
  checking: "checking…",
  recorded: "recorded",
  already: "already recorded",
  confirm: "confirm token",
  failed: "failed",
};
const TONE: Record<Status, string> = {
  waiting: "text-zinc-500",
  checking: "text-sky-300",
  recorded: "text-emerald-400",
  already: "text-emerald-300/80",
  confirm: "text-amber-300",
  failed: "text-rose-400",
};

// Keeps X post links only, one per post, in the order pasted.
export function parseLinks(text: string): { links: { id: string; url: string }[]; skipped: number; extra: number } {
  const seen = new Set<string>();
  const links: { id: string; url: string }[] = [];
  let skipped = 0;
  for (const part of text.split(/[\s,]+/).filter(Boolean)) {
    const m = part.match(/^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d{15,25})/i);
    if (!m) {
      skipped++;
      continue;
    }
    if (seen.has(m[2])) {
      skipped++;
      continue;
    }
    seen.add(m[2]);
    links.push({ id: m[2], url: `https://x.com/${m[1]}/status/${m[2]}` });
  }
  return { links: links.slice(0, MAX_LINKS), skipped, extra: Math.max(0, links.length - MAX_LINKS) };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function BulkImport() {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [adminKey, setAdminKey] = useState("");
  const [showAdmin, setShowAdmin] = useState(false);
  const stopRef = useRef(false);
  // Admin key for this run. A key typed earlier in this tab is reused.
  const keyRef = useRef("");

  const parsed = parseLinks(text);

  function patch(id: string, p: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  }

  async function call(path: string, body: object) {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (keyRef.current) headers["x-callproof-admin"] = keyRef.current;
    const res = await fetch(path, { method: "POST", headers, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  // Checks one link. Contract-address matches are recorded by the server in
  // the same request. Ticker and hand-entered matches wait for a confirm.
  // Returns true when the recording limit was hit.
  async function checkOne(row: Pick<Row, "id" | "url">, token?: string): Promise<boolean> {
    patch(row.id, { status: "checking", error: undefined });
    try {
      const { ok, data } = await call("/api/score", { url: row.url, token: token || undefined });
      if (!ok) {
        patch(row.id, { status: "failed", error: data.error || "Something went wrong" });
        return false;
      }
      const card = data.card as Scorecard;
      if (data.recorded) {
        patch(row.id, { status: data.autoRecorded ? "recorded" : "already", card });
      } else if (data.recordError) {
        patch(row.id, { status: "failed", card, error: data.recordError });
        return Boolean(data.rateLimited);
      } else if (card.post.status !== "found") {
        patch(row.id, {
          status: "failed",
          card,
          error:
            card.post.status === "missing"
              ? "Post not found on X (deleted, private or not real). Can't be recorded."
              : "Couldn't reach X to confirm the post. Retry in a minute.",
        });
      } else {
        patch(row.id, { status: "confirm", card });
      }
    } catch {
      patch(row.id, { status: "failed", error: "Network error" });
    }
    return false;
  }

  async function confirm(row: Row) {
    if (!row.card) return;
    patch(row.id, { status: "checking", error: undefined });
    try {
      const { ok, data } = await call("/api/record", { url: row.url, token: row.card.token.address });
      if (!ok) patch(row.id, { status: "failed", error: data.error || "Couldn't record" });
      else patch(row.id, { status: data.existing ? "already" : "recorded" });
    } catch {
      patch(row.id, { status: "failed", error: "Network error" });
    }
  }

  async function runAll() {
    const typed = adminKey.trim();
    if (typed) sessionStorage.setItem(ADMIN_STORE, typed);
    keyRef.current = typed || sessionStorage.getItem(ADMIN_STORE) || "";
    const list = parsed.links;
    setRows(list.map((l) => ({ ...l, status: "waiting", token: "" })));
    setNotice(null);
    setRunning(true);
    stopRef.current = false;
    for (let i = 0; i < list.length; i++) {
      if (stopRef.current) break;
      if (i > 0) await sleep(GAP_MS);
      const limited = await checkOne(list[i]);
      if (limited) {
        setNotice("Stopped: the recording limit for this hour was reached. The rest are still waiting.");
        break;
      }
    }
    setRunning(false);
  }

  const count = (s: Status) => rows.filter((r) => r.status === s).length;
  const done = rows.length > 0 && !running;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={10}
          disabled={running}
          placeholder={"Paste up to 25 X post links, one per line (spaces or commas work too)\nhttps://x.com/…/status/…\nhttps://x.com/…/status/…"}
          className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 font-mono text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-zinc-400 disabled:opacity-60"
        />
        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500">
          <span>
            {parsed.links.length} link{parsed.links.length === 1 ? "" : "s"}
            {parsed.skipped > 0 && ` · ${parsed.skipped} skipped (duplicates or not X post links)`}
            {parsed.extra > 0 && ` · ${parsed.extra} over the limit of ${MAX_LINKS}, left out`}
          </span>
        </div>
        {showAdmin ? (
          <input
            type="password"
            value={adminKey}
            onChange={(e) => setAdminKey(e.target.value)}
            placeholder="admin key (optional, skips the hourly recording limit)"
            autoComplete="off"
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 font-mono text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-zinc-400"
          />
        ) : (
          <button type="button" onClick={() => setShowAdmin(true)} className="self-start text-xs text-zinc-500 hover:text-zinc-300">
            + admin key
          </button>
        )}
        <div className="flex gap-3">
          <button
            onClick={runAll}
            disabled={running || parsed.links.length === 0}
            className="rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {running ? "Working…" : "Check and record all"}
          </button>
          {running && (
            <button
              onClick={() => (stopRef.current = true)}
              className="rounded-lg border border-zinc-700 px-4 py-3 text-sm text-zinc-300 hover:border-zinc-500"
            >
              Stop
            </button>
          )}
        </div>
      </div>

      {rows.length > 0 && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-zinc-300">
            <span className="text-emerald-400">{count("recorded")} recorded</span>
            {" · "}
            <span className="text-emerald-300/80">{count("already")} already recorded</span>
            {" · "}
            <span className="text-rose-400">{count("failed")} failed</span>
            {count("confirm") > 0 && (
              <>
                {" · "}
                <span className="text-amber-300">{count("confirm")} to confirm</span>
              </>
            )}
            {(running || count("waiting") > 0) && (
              <span className="text-zinc-500">
                {" · "}
                {count("waiting") + count("checking")} left
              </span>
            )}
          </p>
          {notice && <p className="rounded-md border border-amber-900 bg-amber-950/40 px-3 py-2 text-sm text-amber-200">{notice}</p>}
          <div className="overflow-x-auto rounded-lg border border-zinc-800">
            <table className="w-full text-sm">
              <thead className="bg-zinc-900 text-left text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-3 py-2">Link</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Token</th>
                  <th className="px-3 py-2 text-right">Peak</th>
                  <th className="px-3 py-2 text-right">Now</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {rows.map((r) => (
                  <BulkRow
                    key={r.id}
                    row={r}
                    busy={running}
                    onToken={(token) => patch(r.id, { token })}
                    onRetry={() => checkOne(r, r.token.trim())}
                    onConfirm={() => confirm(r)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          {done && count("waiting") === 0 && count("failed") === 0 && count("confirm") === 0 && (
            <p className="text-sm text-zinc-400">All done.</p>
          )}
        </div>
      )}
    </div>
  );
}

function BulkRow({
  row,
  busy,
  onToken,
  onRetry,
  onConfirm,
}: {
  row: Row;
  busy: boolean;
  onToken: (t: string) => void;
  onRetry: () => void;
  onConfirm: () => void;
}) {
  const c = row.card;
  const linked = row.status === "recorded" || row.status === "already";
  const rowLink = useRowLink();
  const link = linked ? rowLink(`/r/${row.id}`) : null;
  return (
    <tr {...link} className={"align-top " + (link?.className ?? "")}>
      <td className="px-3 py-2 font-mono text-xs">
        {linked ? (
          <a href={`/r/${row.id}`} className="text-zinc-200 underline">
            {row.url.replace(/^https:\/\//, "")}
          </a>
        ) : (
          <a href={row.url} target="_blank" rel="noreferrer" className="text-zinc-400 hover:text-zinc-200">
            {row.url.replace(/^https:\/\//, "")}
          </a>
        )}
      </td>
      <td className="px-3 py-2">
        <span className={TONE[row.status]}>{LABEL[row.status]}</span>
        {row.status === "confirm" && c && (
          <div className="mt-1 flex flex-col gap-1 text-xs text-zinc-400">
            <span>{c.matchedBy === "cashtag" ? `Matched by ticker $${c.token.symbol}.` : "Token entered by hand."}</span>
            <button
              onClick={onConfirm}
              className="self-start rounded bg-emerald-500 px-2 py-1 font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              Record on Solana
            </button>
          </div>
        )}
        {row.status === "failed" && (
          <div className="mt-1 flex max-w-xs flex-col gap-1.5">
            <span className="text-xs text-rose-300">{row.error}</span>
            <div className="flex gap-1.5">
              <input
                value={row.token}
                onChange={(e) => onToken(e.target.value)}
                placeholder="contract address or $TICKER"
                className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-xs text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-zinc-400"
              />
              <button
                onClick={onRetry}
                disabled={busy}
                className="rounded border border-zinc-600 px-2 py-1 text-xs text-zinc-200 hover:border-zinc-400 disabled:opacity-50"
              >
                Retry
              </button>
            </div>
          </div>
        )}
      </td>
      <td className="px-3 py-2 text-zinc-200">{c ? `$${c.token.symbol}` : ""}</td>
      <td className={"px-3 py-2 text-right font-mono " + toneX(c?.peakX)}>{c ? fmtX(c.peakX) : ""}</td>
      <td className={"px-3 py-2 text-right font-mono " + toneX(c?.nowX)}>{c ? fmtX(c.nowX) : ""}</td>
    </tr>
  );
}
