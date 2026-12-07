"use client";

import { useState } from "react";
import { CallTable, LedgerNote, Leaderboard, PeriodTabs, useLedger } from "./Board";
import { callerStats, inPeriod, MIN_CALLS, type Period } from "@/lib/stats";

const PAGE_SIZE = 25;

function Shell({ title, sub, period, setPeriod, children }: {
  title: string;
  sub: string;
  period: Period;
  setPeriod: (p: Period) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-50">{title}</h1>
          <p className="mt-1 text-sm text-zinc-400">{sub}</p>
        </div>
        <PeriodTabs value={period} onChange={setPeriod} />
      </div>
      {children}
    </div>
  );
}

const Status = ({ text }: { text: string }) => <p className="text-center text-sm text-zinc-500">{text}</p>;

// Every call on the ledger, newest first, 25 per page.
export function AllCalls() {
  const { data, error } = useLedger();
  const [period, setPeriod] = useState<Period>("all");
  const [page, setPage] = useState(0);
  const choose = (p: Period) => {
    setPeriod(p);
    setPage(0);
  };
  const calls = data ? inPeriod(data.receipts, period) : [];
  const pages = Math.max(1, Math.ceil(calls.length / PAGE_SIZE));
  const at = Math.min(page, pages - 1);
  return (
    <Shell title="All calls" sub="Every call recorded on Hitrate, newest first." period={period} setPeriod={choose}>
      {error ? (
        <Status text={`Couldn't load calls: ${error}`} />
      ) : !data ? (
        <Status text="Loading calls…" />
      ) : (
        <>
          <CallTable receipts={calls.slice(at * PAGE_SIZE, (at + 1) * PAGE_SIZE)} showCaller />
          <div className="flex items-center justify-between gap-3 text-sm">
            <button
              onClick={() => setPage(at - 1)}
              disabled={at === 0}
              className="rounded-lg border border-zinc-800 px-3 py-1.5 text-zinc-300 hover:bg-zinc-900 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
            >
              ← Previous
            </button>
            <span className="font-mono text-xs text-zinc-500">
              Page {at + 1} of {pages} · {calls.length} {calls.length === 1 ? "call" : "calls"}
            </span>
            <button
              onClick={() => setPage(at + 1)}
              disabled={at >= pages - 1}
              className="rounded-lg border border-zinc-800 px-3 py-1.5 text-zinc-300 hover:bg-zinc-900 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
            >
              Next →
            </button>
          </div>
          <LedgerNote ledger={data.ledger} />
        </>
      )}
    </Shell>
  );
}

// Every caller, ranked the same way as the home page.
export function AllCallers() {
  const { data, error } = useLedger();
  const [period, setPeriod] = useState<Period>("all");
  return (
    <Shell
      title="Leaderboard"
      sub={`Callers ranked by the median peak of their calls. Callers with fewer than ${MIN_CALLS} calls are listed below the ranked ones.`}
      period={period}
      setPeriod={setPeriod}
    >
      {error ? (
        <Status text={`Couldn't load calls: ${error}`} />
      ) : !data ? (
        <Status text="Loading callers…" />
      ) : (
        <>
          <Leaderboard rows={callerStats(inPeriod(data.receipts, period))} verified={data.verified} />
          <LedgerNote ledger={data.ledger} />
        </>
      )}
    </Shell>
  );
}
