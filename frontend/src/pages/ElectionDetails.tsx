import { BarChart3, Vote } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Alert, Avatar, Badge, Card, PageTitle, Spinner } from "../components/ui";
import { useElection } from "../hooks/useElection";
import { date, percent } from "../utils/format";

export default function ElectionDetails() {
  const id = Number(useParams().id);
  const { data, error, loading } = useElection(id);
  if (loading) return <Spinner />;
  if (!data) return <Alert>{error}</Alert>;
  const { election: e, candidates, meta, wallet } = data;
  return (
    <>
      <PageTitle title={e.title} subtitle={meta?.category}><Badge status={e.status} /></PageTitle>
      {meta?.cover_image_url && <img src={meta.cover_image_url} alt="" referrerPolicy="no-referrer" className="h-48 w-full rounded-2xl object-cover" />}
      <Card>
        <p className="whitespace-pre-line text-slate-300">{e.description || "No description."}</p>
        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className="label">Starts</dt><dd>{date(e.startTime)}</dd></div>
          <div><dt className="label">Ends</dt><dd>{date(e.endTime)}</dd></div>
          <div><dt className="label">Eligible wallets</dt><dd>{e.eligibleCount}</dd></div>
          <div><dt className="label">Turnout</dt><dd>{e.totalVotes} votes ({percent(e.totalVotes, e.eligibleCount)}%)</dd></div>
        </dl>
      </Card>
      <Alert kind="info">
        {!wallet ? "Connect your wallet to check eligibility." : wallet.voted ? "This wallet has voted in this election." :
          wallet.eligible ? "This wallet is eligible to vote." : "This wallet is not on the allow-list for this election."}
      </Alert>
      <div className="flex flex-wrap gap-3">
        {e.status === "Active" && wallet?.eligible && !wallet.voted && <Link className="btn-primary" to={`/elections/${id}/vote`}><Vote className="h-4 w-4" /> Vote now</Link>}
        {e.status === "Ended" && <Link className="btn-primary" to={`/results?election=${id}`}><BarChart3 className="h-4 w-4" /> View results</Link>}
      </div>
      <h2 className="text-lg font-bold">Candidates</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {candidates.map((c) => (
          <Link key={c.id} to={`/candidates?election=${id}#c${c.id}`} className="glass flex gap-4 p-4 hover:border-cyan-400/40">
            <Avatar name={c.name} url={c.image} />
            <div className="min-w-0"><h3 className="font-semibold">{c.name}</h3><p className="line-clamp-2 text-sm text-slate-400">{c.bio || "No biography yet."}</p></div>
          </Link>
        ))}
      </div>
      {!candidates.length && <p className="text-slate-400">No candidates yet.</p>}
    </>
  );
}
