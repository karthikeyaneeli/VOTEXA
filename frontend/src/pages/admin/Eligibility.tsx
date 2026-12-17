import { getAddress, isAddress } from "ethers";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import AdminGate from "../../components/AdminGate";
import ElectionSelect from "../../components/ElectionSelect";
import { Alert, Card, Empty, PageTitle, Spinner, TxLink } from "../../components/ui";
import { useWallet } from "../../context/WalletContext";
import { useAction, useAsync } from "../../hooks/useAsync";
import { fetchElections, fetchWalletStatus, type Election } from "../../services/contract";
import { getEligibility, logActivity, saveEligibility, supabase } from "../../services/supabase";
import { short } from "../../utils/format";

function Manage({ election, onChange }: { election: Election; onChange: () => void }) {
  const { send, account } = useWallet();
  const [text, setText] = useState("");
  const [label, setLabel] = useState("");
  const [check, setCheck] = useState("");
  const [hash, setHash] = useState("");
  const action = useAction();
  const lookup = useAction();
  const records = useAsync(() => getEligibility(election.id), [election.id]);
  const profiles = useAsync(async () => {
    const { data } = await supabase!.from("profiles").select("id,full_name,wallet_address").not("wallet_address", "is", null).limit(200);
    return data ?? [];
  }, []);
  const locked = election.status !== "Upcoming";

  const apply = (eligible: boolean) => action.run(async () => {
    const parts = text.split(/[\s,;]+/).filter(Boolean);
    const bad = parts.filter((p) => !isAddress(p));
    if (bad.length) throw new Error(`Invalid address: ${bad[0]}`);
    const wallets = [...new Set(parts.map((p) => getAddress(p)))];
    if (!wallets.length || wallets.length > 200) throw new Error("Enter between 1 and 200 addresses.");
    const receipt = await send("setVoterEligibility", [election.id, wallets, eligible], setHash);
    onChange();
    await saveEligibility(election.id, wallets, label.trim(), eligible, receipt.hash);
    await logActivity(eligible ? "voters_added" : "voters_removed", { election: election.id, count: wallets.length, tx: receipt.hash });
    setText("");
    records.reload();
    return `${wallets.length} wallet(s) ${eligible ? "registered" : "removed"}.`;
  });

  return (
    <>
      <Card className="space-y-4">
        <p className="text-sm text-slate-400">{election.eligibleCount} wallet(s) currently on the allow-list.</p>
        {locked ? <Alert kind="info">The voter list is frozen because this election is {election.status.toLowerCase()}.</Alert> : (
          <>
            <label className="block"><span className="label">Wallet addresses (one per line, or comma separated)</span>
              <textarea className="input font-mono" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="0x…" /></label>
            <label className="block"><span className="label">Private note (database only, optional)</span>
              <input className="input" maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. CSE section A" /></label>
            {!!profiles.data?.length && (
              <div><span className="label">Add a registered user's saved wallet (self-declared: confirm it belongs to them)</span>
                <div className="flex flex-wrap gap-2">{profiles.data.map((p) => (
                  <button key={p.id} className="btn-ghost" onClick={() => setText((t) => `${t}${t && !t.endsWith("\n") ? "\n" : ""}${p.wallet_address}\n`)}>{p.full_name || "User"} · {short(p.wallet_address!)}</button>
                ))}</div></div>
            )}
            <div className="flex flex-wrap gap-3">
              <button className="btn-primary" disabled={action.busy || !account || !text.trim()} onClick={() => apply(true)}>{action.busy ? "Processing…" : "Register wallets"}</button>
              <button className="btn-danger" disabled={action.busy || !account || !text.trim()} onClick={() => apply(false)}>Remove wallets</button>
            </div>
          </>
        )}
        <Alert>{action.error}</Alert>
        <Alert kind="success">{action.message}</Alert>
        {hash && <TxLink hash={hash} />}
      </Card>
      <Card className="space-y-3">
        <h2 className="text-lg font-bold">Check a wallet on-chain</h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input className="input font-mono" aria-label="Wallet to check" value={check} onChange={(e) => setCheck(e.target.value.trim())} placeholder="0x…" />
          <button className="btn-ghost" disabled={lookup.busy || !isAddress(check)} onClick={() => lookup.run(async () => {
            const s = await fetchWalletStatus(election.id, getAddress(check));
            return s.eligible ? "Eligible." : "Not eligible.";
          })}>Check</button>
        </div>
        <Alert kind="info">{lookup.message}</Alert><Alert>{lookup.error}</Alert>
      </Card>
      <Card>
        <h2 className="mb-3 text-lg font-bold">Administration records</h2>
        <Alert>{records.error}</Alert>
        {records.data?.length ? (
          <ul className="divide-y divide-white/10 text-sm">{records.data.map((r) => (
            <li key={r.wallet_address} className="flex flex-wrap justify-between gap-2 py-2">
              <span className="mono">{r.wallet_address}</span><span className="text-slate-400">{r.label}</span>
              <span className={r.eligible ? "text-emerald-300" : "text-rose-300"}>{r.eligible ? "Added" : "Removed"}</span>
            </li>))}</ul>
        ) : <p className="text-sm text-slate-400">No records yet.</p>}
      </Card>
    </>
  );
}

export default function Eligibility() {
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload } = useAsync(fetchElections, []);
  const id = Number(params.get("election")) || data?.find((e) => e.status === "Upcoming")?.id || data?.[0]?.id || 0;
  const election = data?.find((e) => e.id === id);
  return (
    <>
      <PageTitle title="Voter eligibility" />
      <AdminGate />
      <Alert>{error}</Alert>
      {loading && !data ? <Spinner /> : data?.length ? (
        <><ElectionSelect elections={data} value={id} onChange={(v) => setParams({ election: String(v) })} />
          {election && <Manage key={id} election={election} onChange={reload} />}</>
      ) : !error && <Empty>Create an election first.</Empty>}
    </>
  );
}
