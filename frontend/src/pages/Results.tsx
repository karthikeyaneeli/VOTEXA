import { CheckCircle2, Clock, Percent, Users, Vote, Wallet } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ElectionSelect from "../components/ElectionSelect";
import { chart, COLORS, shortLabel } from "../components/chart";
import { Alert, Badge, Card, Empty, PageTitle, Spinner, Stat } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { fetchCandidateNames, fetchElections, fetchResults, STATUS, type Election } from "../services/contract";
import { percent } from "../utils/format";

function Distribution({ election }: { election: Election }) {
  const { data, error, loading } = useAsync(async () => {
    const [names, votes] = await Promise.all([fetchCandidateNames(election.id), fetchResults(election.id)]);
    return names.map((name, i) => ({ name, votes: votes[i] }));
  }, [election.id]);
  if (loading) return <Spinner />;
  if (!data) return <Alert>{error}</Alert>;
  const top = Math.max(0, ...data.map((d) => d.votes));
  const leaders = data.filter((d) => d.votes === top).map((d) => d.name);
  return (
    <>
      <Alert kind="success">{top === 0 ? "No votes were cast." : leaders.length > 1 ? `Tie between ${leaders.join(" and ")} with ${top} votes each.` : `${leaders[0]} received the most votes (${top}).`}</Alert>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><h3 className="mb-3 font-semibold">Vote share</h3>
          {top === 0 ? <p className="text-slate-400">Nothing to chart.</p> : (
            <ResponsiveContainer width="100%" height={280}><PieChart>
              <Pie data={data.filter((d) => d.votes)} dataKey="votes" nameKey="name" innerRadius={55} outerRadius={95} stroke="#070b1f">
                {data.filter((d) => d.votes).map((d) => <Cell key={d.name} fill={COLORS[data.indexOf(d) % COLORS.length]} />)}
              </Pie><Tooltip {...chart.tooltip} /><Legend />
            </PieChart></ResponsiveContainer>
          )}
        </Card>
        <Card><h3 className="mb-3 font-semibold">Votes per candidate</h3>
          <ResponsiveContainer width="100%" height={280}><BarChart data={data}>
            <CartesianGrid {...chart.grid} /><XAxis dataKey="name" tickFormatter={shortLabel} {...chart.axis} /><YAxis allowDecimals={false} {...chart.axis} />
            <Tooltip {...chart.tooltip} /><Bar dataKey="votes" radius={[6, 6, 0, 0]}>{data.map((d, i) => <Cell key={d.name} fill={COLORS[i % COLORS.length]} />)}</Bar>
          </BarChart></ResponsiveContainer>
        </Card>
      </div>
      <Card><table className="w-full text-sm"><thead className="text-left text-slate-500"><tr><th className="py-2">Candidate</th><th>Votes</th><th>Share</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.name} className="border-t border-white/10"><td className="py-2">{d.name}</td><td>{d.votes}</td><td>{percent(d.votes, election.totalVotes)}%</td></tr>)}</tbody></table></Card>
    </>
  );
}

export default function Results() {
  const [params, setParams] = useSearchParams();
  const { data: elections, error, loading } = useAsync(fetchElections, []);
  if (loading) return <Spinner />;
  if (!elections) return <Alert>{error}</Alert>;
  const eligible = elections.reduce((t, e) => t + e.eligibleCount, 0);
  const votes = elections.reduce((t, e) => t + e.totalVotes, 0);
  const id = Number(params.get("election")) || elections.find((e) => e.status === "Ended")?.id || elections[0]?.id || 0;
  const selected = elections.find((e) => e.id === id);
  const statusData = STATUS.map((name) => ({ name, value: elections.filter((e) => e.status === name).length }));
  const turnout = [...elections].reverse().filter((e) => e.status !== "Cancelled")
    .map((e) => ({ name: `#${e.id} ${e.title}`, turnout: percent(e.totalVotes, e.eligibleCount) }));
  return (
    <>
      <PageTitle title="Results & analytics" subtitle="Totals come from the contract. Candidate tallies are shown after an election ends." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Stat icon={Vote} label="Total elections" value={elections.length} />
        <Stat icon={Clock} label="Active" value={statusData[1].value} />
        <Stat icon={CheckCircle2} label="Completed" value={statusData[2].value} />
        <Stat icon={Wallet} label="Eligibility entries" value={eligible} />
        <Stat icon={Users} label="Votes recorded" value={votes} />
        <Stat icon={Percent} label="Overall participation" value={`${percent(votes, eligible)}%`} />
      </div>
      {!elections.length ? <Empty>No elections yet.</Empty> : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card><h3 className="mb-3 font-semibold">Election status</h3>
              <ResponsiveContainer width="100%" height={240}><PieChart>
                <Pie data={statusData.filter((s) => s.value)} dataKey="value" nameKey="name" outerRadius={80} stroke="#070b1f">
                  {statusData.filter((s) => s.value).map((s) => <Cell key={s.name} fill={COLORS[STATUS.indexOf(s.name)]} />)}
                </Pie><Tooltip {...chart.tooltip} /><Legend />
              </PieChart></ResponsiveContainer></Card>
            <Card><h3 className="mb-3 font-semibold">Participation by election (%)</h3>
              <ResponsiveContainer width="100%" height={240}><BarChart data={turnout}>
                <CartesianGrid {...chart.grid} /><XAxis dataKey="name" tickFormatter={shortLabel} {...chart.axis} /><YAxis domain={[0, 100]} {...chart.axis} />
                <Tooltip {...chart.tooltip} /><Bar dataKey="turnout" fill={COLORS[1]} radius={[6, 6, 0, 0]} />
              </BarChart></ResponsiveContainer></Card>
          </div>
          <ElectionSelect elections={elections} value={id} onChange={(v) => setParams({ election: String(v) })} />
          {selected && (
            <section className="space-y-4">
              <div className="flex items-center gap-3"><h2 className="text-xl font-bold">{selected.title}</h2><Badge status={selected.status} /></div>
              {selected.status === "Ended" ? <Distribution election={selected} /> : <Empty>Candidate results appear after this election ends.</Empty>}
            </section>
          )}
        </>
      )}
    </>
  );
}
