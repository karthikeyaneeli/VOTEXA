import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Alert, Card, PageTitle, Spinner } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { inspectTransaction } from "../services/contract";
import { CHAIN_ID, CONTRACT_ADDRESS, explorer, NETWORK_NAME } from "../utils/config";

const valid = (h: string) => /^0x[0-9a-fA-F]{64}$/.test(h);

function Result({ hash }: { hash: string }) {
  const { data, error, loading, reload } = useAsync(() => inspectTransaction(hash), [hash]);
  if (loading) return <Spinner label="Reading the blockchain…" />;
  if (!data) return <Alert>{error}</Alert>;
  if (data.state === "not-found") return <Alert>No transaction with this hash was found on {NETWORK_NAME}.</Alert>;
  const label = { pending: "Pending", success: "Confirmed: succeeded", failed: "Confirmed: failed (reverted)" }[data.state];
  const rows: [string, React.ReactNode][] = [
    ["Status", <b className={data.state === "success" ? "text-emerald-300" : data.state === "failed" ? "text-rose-300" : "text-amber-300"}>{label}</b>],
    ["Block number", data.blockNumber ?? "—"],
    ["Confirmations", data.confirmations ?? 0],
    ["From", <span className="mono">{data.from}</span>],
    ["To", <span className="mono">{data.to}</span>],
    ["VOTEXA contract?", data.isVotexa ? "Yes" : "No, this transaction went elsewhere"],
    ["Contract events", data.events.join(", ") || "None"],
  ];
  return (
    <Card>
      <dl className="divide-y divide-white/10 text-sm">
        {rows.map(([k, v]) => <div key={k} className="grid gap-1 py-2.5 sm:grid-cols-[12rem_1fr]"><dt className="text-slate-500">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}
      </dl>
      <div className="mt-4 flex flex-wrap gap-3">
        <button className="btn-ghost" onClick={reload}>Refresh</button>
        {explorer("tx", hash) && <a className="btn-primary" href={explorer("tx", hash)} target="_blank" rel="noreferrer">Open in Sepolia Etherscan</a>}
      </div>
    </Card>
  );
}

export default function Verify() {
  const [params, setParams] = useSearchParams();
  const hash = params.get("tx") ?? "";
  const [input, setInput] = useState(hash);
  const submit = (e: FormEvent) => { e.preventDefault(); setParams({ tx: input.trim() }); };
  return (
    <>
      <PageTitle title="Transaction verification" />
      <Card className="text-sm">
        <div className="label">Smart contract</div>
        {CONTRACT_ADDRESS ? (explorer("address", CONTRACT_ADDRESS)
          ? <a className="mono text-cyan-300 underline" href={explorer("address", CONTRACT_ADDRESS)} target="_blank" rel="noreferrer">{CONTRACT_ADDRESS}</a>
          : <span className="mono">{CONTRACT_ADDRESS}</span>) : "Not configured"}
        <div className="label mt-3">Network</div>{NETWORK_NAME} (chain ID {CHAIN_ID})
      </Card>
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
        <input className="input font-mono" placeholder="0x… transaction hash" aria-label="Transaction hash" value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="btn-primary" disabled={!valid(input.trim())}>Verify</button>
      </form>
      {hash && (valid(hash) ? <Result hash={hash} /> : <Alert>That is not a valid transaction hash.</Alert>)}
    </>
  );
}
