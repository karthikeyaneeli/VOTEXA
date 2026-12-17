import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Alert, Avatar, PageTitle, Spinner } from "../components/ui";
import { useWallet } from "../context/WalletContext";
import { useElection } from "../hooks/useElection";

export default function Vote() {
  const id = Number(useParams().id);
  const { data, error, loading } = useElection(id);
  const { account, wrongNetwork } = useWallet();
  const [choice, setChoice] = useState(0);
  const navigate = useNavigate();
  if (loading) return <Spinner />;
  if (!data) return <Alert>{error}</Alert>;
  const { election: e, candidates, wallet } = data;
  const blocker = !account ? "Connect your wallet to vote."
    : wrongNetwork ? "Switch your wallet to the correct network."
    : e.status !== "Active" ? `Voting is not open: this election is ${e.status.toLowerCase()}.`
    : wallet?.voted ? "This wallet has already voted in this election."
    : !wallet?.eligible ? "This wallet is not eligible for this election."
    : "";
  return (
    <>
      <PageTitle title="Cast your vote" subtitle={e.title} />
      <Alert kind="info">{blocker}</Alert>
      <fieldset disabled={!!blocker} className="grid gap-3 disabled:opacity-60">
        <legend className="sr-only">Candidates</legend>
        {candidates.map((c) => (
          <label key={c.id} className={`glass flex cursor-pointer items-center gap-4 p-4 ${choice === c.id ? "border-cyan-400 bg-cyan-400/10" : ""}`}>
            <input type="radio" name="candidate" className="h-4 w-4 accent-cyan-400" checked={choice === c.id} onChange={() => setChoice(c.id)} />
            <Avatar name={c.name} url={c.image} />
            <div className="min-w-0"><div className="font-semibold text-white">{c.name}</div><div className="line-clamp-2 text-sm text-slate-400">{c.bio}</div></div>
          </label>
        ))}
      </fieldset>
      <div className="flex gap-3">
        <Link to={`/elections/${id}`} className="btn-ghost">Back</Link>
        <button className="btn-primary" disabled={!!blocker || !choice} onClick={() => navigate(`/elections/${id}/confirm`, { state: { choice } })}>Review vote</button>
      </div>
    </>
  );
}
