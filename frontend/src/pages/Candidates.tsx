import { useSearchParams } from "react-router-dom";
import ElectionSelect from "../components/ElectionSelect";
import { Alert, Avatar, Card, Empty, PageTitle, Spinner } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useElection } from "../hooks/useElection";
import { fetchElections } from "../services/contract";

function Profiles({ id }: { id: number }) {
  const { data, error, loading } = useElection(id);
  if (loading) return <Spinner />;
  if (!data) return <Alert>{error}</Alert>;
  if (!data.candidates.length) return <Empty>No candidates registered yet.</Empty>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {data.candidates.map((c) => (
        <div key={c.id} id={`c${c.id}`}>
          <Card>
            <div className="flex items-center gap-4"><Avatar name={c.name} url={c.image} size="h-20 w-20" />
              <div><h2 className="text-lg font-bold">{c.name}</h2><p className="text-xs text-slate-500">Candidate #{c.id}</p></div></div>
            <p className="mt-4 whitespace-pre-line text-sm text-slate-300">{c.bio || "No biography yet."}</p>
          </Card>
        </div>
      ))}
    </div>
  );
}

export default function Candidates() {
  const [params, setParams] = useSearchParams();
  const { data, error, loading } = useAsync(fetchElections, []);
  const id = Number(params.get("election")) || data?.[0]?.id || 0;
  return (
    <>
      <PageTitle title="Candidate profiles" />
      <Alert>{error}</Alert>
      {loading ? <Spinner /> : data?.length ? (
        <><ElectionSelect elections={data} value={id} onChange={(v) => setParams({ election: String(v) })} /><Profiles id={id} /></>
      ) : !error && <Empty>No elections yet.</Empty>}
    </>
  );
}
