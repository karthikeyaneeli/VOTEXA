import { Clock, FileCheck2, Vote, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import AdminGate from "../../components/AdminGate";
import { chart, COLORS, shortLabel } from "../../components/chart";
import { Alert, Card, PageTitle, Spinner, Stat } from "../../components/ui";
import { useAsync } from "../../hooks/useAsync";
import { fetchElections } from "../../services/contract";
import { supabase } from "../../services/supabase";
import { percent } from "../../utils/format";

export default function AdminDashboard() {
  const { data, error, loading } = useAsync(async () => {
    const [elections, logs] = await Promise.all([
      fetchElections(),
      supabase!.from("activity_logs").select("id,action,created_at").order("created_at", { ascending: false }).limit(10),
    ]);
    return { elections, logs: logs.data ?? [] };
  }, []);
  if (loading) return <Spinner />;
  if (!data) return <Alert>{error}</Alert>;
  const { elections, logs } = data;
  const sum = (k: "eligibleCount" | "totalVotes") => elections.reduce((t, e) => t + e[k], 0);
  return (
    <>
      <PageTitle title="Admin overview">
        <div className="flex gap-2"><Link className="btn-primary" to="/admin/elections">New election</Link><Link className="btn-ghost" to="/admin/voters">Manage voters</Link></div>
      </PageTitle>
      <AdminGate />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={Vote} label="Elections" value={elections.length} />
        <Stat icon={Clock} label="Active" value={elections.filter((e) => e.status === "Active").length} />
        <Stat icon={Wallet} label="Eligibility entries" value={sum("eligibleCount")} />
        <Stat icon={FileCheck2} label="Votes" value={sum("totalVotes")} />
      </div>
      <Card><h2 className="mb-3 text-lg font-bold">Eligible wallets and votes</h2>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={[...elections].reverse().map((e) => ({ name: `#${e.id} ${e.title}`, Eligible: e.eligibleCount, Votes: e.totalVotes }))}>
            <CartesianGrid {...chart.grid} /><XAxis dataKey="name" tickFormatter={shortLabel} {...chart.axis} /><YAxis allowDecimals={false} {...chart.axis} />
            <Tooltip {...chart.tooltip} /><Legend /><Bar dataKey="Eligible" fill={COLORS[0]} /><Bar dataKey="Votes" fill={COLORS[1]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>
      <Card><h2 className="mb-3 text-lg font-bold">Election statistics</h2>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-slate-500"><tr><th className="py-2">Election</th><th>Status</th><th>Candidates</th><th>Turnout</th></tr></thead>
          <tbody>{elections.map((e) => <tr key={e.id} className="border-t border-white/10"><td className="py-2 pr-3">{e.title}</td><td>{e.status}{e.closed && " · closed"}</td><td>{e.candidateCount}</td><td>{percent(e.totalVotes, e.eligibleCount)}%</td></tr>)}</tbody></table></div>
      </Card>
      <Card><h2 className="mb-3 text-lg font-bold">Recent activity</h2>
        {logs.length ? <ul className="space-y-1 text-sm">{logs.map((l) => <li key={l.id} className="flex justify-between gap-3"><span>{l.action.replace(/_/g, " ")}</span><span className="text-slate-500">{new Date(l.created_at).toLocaleString()}</span></li>)}</ul> : <p className="text-slate-400">No activity yet.</p>}
      </Card>
    </>
  );
}
