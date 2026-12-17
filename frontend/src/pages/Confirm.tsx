import { CheckCircle2, Loader2 } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { Alert, Card, PageTitle, Spinner, TxLink } from "../components/ui";
import { useWallet } from "../context/WalletContext";
import { useAction } from "../hooks/useAsync";
import { useElection } from "../hooks/useElection";
import { NETWORK_NAME } from "../utils/config";
import { saveReceipt } from "../utils/receipts";

export default function Confirm() {
  const id = Number(useParams().id);
  const choice = (useLocation().state as { choice?: number } | null)?.choice;
  const { data, error, loading } = useElection(id);
  const { account, send } = useWallet();
  const action = useAction();
  const [hash, setHash] = useState("");
  const [block, setBlock] = useState(0);

  if (!choice) return <Navigate to={`/elections/${id}/vote`} replace />;
  // Keep the receipt on screen even if the account changes mid-flight.
  if (loading && !hash) return <Spinner />;
  const candidate = data?.candidates.find((c) => c.id === choice);
  if (!hash && (!data || !candidate)) return <Alert>{error || "Candidate not found."}</Alert>;

  const submit = () => action.run(async () => {
    const voter = account;
    const receipt = await send("vote", [id, choice], (h) => { setHash(h); saveReceipt(voter, id, h); });
    setBlock(receipt.blockNumber);
  });

  return (
    <>
      <PageTitle title={block ? "Vote confirmed" : "Confirm your vote"} subtitle={data?.election.title} />
      <Card className="max-w-2xl space-y-4">
        {block ? (
          <div className="flex items-center gap-3 text-emerald-300"><CheckCircle2 className="h-8 w-8" /> Recorded in block {block}.</div>
        ) : (
          <>
            <div><span className="label">Your choice</span><div className="font-display text-2xl text-white">{candidate?.name}</div></div>
            <div><span className="label">Voting wallet</span><div className="mono">{account || "Not connected"}</div></div>
            <Alert kind="info">You can vote once and cannot change it. Your wallet and choice will be publicly visible in the {NETWORK_NAME} transaction data.</Alert>
          </>
        )}
        {hash && <div><span className="label">Transaction hash</span><TxLink hash={hash} /></div>}
        {hash && action.busy && <div className="flex items-center gap-2 text-cyan-200"><Loader2 className="h-4 w-4 animate-spin" /> Waiting for confirmation…</div>}
        <Alert>{action.error}</Alert>
        <div className="flex flex-wrap gap-3">
          {!block && !hash && <>
            <Link to={`/elections/${id}/vote`} className="btn-ghost">Change choice</Link>
            <button className="btn-primary" disabled={action.busy || !account} onClick={submit}>{action.busy ? "Confirm in MetaMask…" : "Submit vote"}</button>
          </>}
          {hash && <Link className="btn-primary" to={`/verify?tx=${hash}`}>Verify transaction</Link>}
          {hash && <Link className="btn-ghost" to="/dashboard">Dashboard</Link>}
        </div>
      </Card>
    </>
  );
}
