import { useState } from "react";
import { Alert, ElectionCard, Empty, PageTitle, Spinner } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { fetchElections, STATUS } from "../services/contract";
import { getElectionMeta } from "../services/supabase";

export default function Elections() {
  const { data, error, loading } = useAsync(async () => Promise.all([fetchElections(), getElectionMeta()]), []);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [elections, meta] = data ?? [[], {}];
  const shown = elections.filter((e) =>
    (filter === "All" || e.status === filter) &&
    `${e.title} ${meta[e.id]?.category ?? ""}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <PageTitle title="Elections" subtitle="Read directly from the smart contract." />
      <div className="flex flex-wrap gap-2">
        {["All", ...STATUS].map((s) => (
          <button key={s} className={filter === s ? "btn-primary" : "btn-ghost"} onClick={() => setFilter(s)}>{s}</button>
        ))}
        <input className="input sm:ml-auto sm:max-w-xs" placeholder="Search title or category" aria-label="Search elections" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <Alert>{error}</Alert>
      {loading ? <Spinner /> : shown.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{shown.map((e) => <ElectionCard key={e.id} election={e} />)}</div>
      ) : !error && <Empty>No elections match.</Empty>}
    </>
  );
}
