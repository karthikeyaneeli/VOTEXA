import { CheckCircle2, Clock, Percent, Vote } from "lucide-react";
import { Link } from "react-router-dom";
import { Alert, Card, ElectionCard, Empty, PageTitle, Spinner, Stat, TxLink } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useWallet } from "../context/WalletContext";
import { useAsync } from "../hooks/useAsync";
import { fetchElections, fetchVoteEvents, fetchWalletStatus } from "../services/contract";
import { percent } from "../utils/format";
import { readReceipts } from "../utils/receipts";

export default function Dashboard() {
  const { profile } = useAuth();
  const { account } = useWallet();
  const { data, error, loading } = useAsync(async () => {
    const elections = await fetchElections();
    const statuses = account ? await Promise.all(elections.map((e) => fetchWalletStatus(e.id, account))) : [];
    // Event lookup can be refused by public RPCs; local receipts are the fallback.
    const events = account ? await fetchVoteEvents(account).catch(() => ({}) as Record<number, string>) : {};
    const receipts: Record<number, string> = { ...readReceipts(account), ...events };
    return { rows: elections.map((election, i) => ({ election, ...statuses[i] })), receipts };
  }, [account]);

  const rows = data?.rows ?? [];
  const eligible = rows.filter((r) => r.eligible);
  const voted = rows.filter((r) => r.voted);
  const finishedOrVoted = eligible.filter((r) => r.voted || r.election.status === "Ended");
  const elections = (status: string) => rows.filter((r) => r.election.status === status).map((r) => r.election);

  return (
    <>
      <PageTitle title={`Welcome, ${profile?.full_name || "voter"}`} subtitle={account ? `Connected wallet: ${account}` : "No wallet connected"} />
      {!account && <Alert kind="info">Connect your wallet to see your eligibility and voting history.</Alert>}
      <Alert>{error}</Alert>
      {loading ? <Spinner /> : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat icon={Vote} label="Available to you" value={eligible.filter((r) => !r.voted && r.election.status === "Active").length} />
            <Stat icon={CheckCircle2} label="Elections voted" value={voted.length} />
            <Stat icon={Clock} label="Eligible elections" value={eligible.length} />
            <Stat icon={Percent} label="Your participation" value={finishedOrVoted.length ? `${percent(voted.length, finishedOrVoted.length)}%` : "—"} />
          </div>
          <Card>
            <h2 className="mb-3 text-lg font-bold">Your eligibility and history</h2>
            {!account || rows.length === 0 ? <p className="text-sm text-slate-400">Nothing to show yet.</p> : (
              <ul className="divide-y divide-white/10">
                {rows.map(({ election: e, eligible, voted }) => (
                  <li key={e.id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
                    <div className="min-w-0">
                      <Link to={`/elections/${e.id}`} className="font-medium text-white hover:text-cyan-300">{e.title}</Link>
                      {data!.receipts[e.id] && <TxLink hash={data!.receipts[e.id]} />}
                    </div>
                    <span className={voted ? "text-emerald-300" : eligible ? "text-cyan-300" : "text-slate-500"}>
                      {voted ? "Voted" : eligible ? "Eligible" : "Not eligible"} · {e.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {(["Active", "Upcoming", "Ended"] as const).map((status) => (
            <section key={status}>
              <h2 className="mb-3 text-lg font-bold">{status === "Ended" ? "Completed" : status} elections</h2>
              {elections(status).length ? (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{elections(status).map((e) => <ElectionCard key={e.id} election={e} />)}</div>
              ) : <Empty>No {status === "Ended" ? "completed" : status.toLowerCase()} elections.</Empty>}
            </section>
          ))}
        </>
      )}
    </>
  );
}
