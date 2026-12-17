import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import AdminGate from "../../components/AdminGate";
import ElectionSelect from "../../components/ElectionSelect";
import { Alert, Avatar, Card, Empty, PageTitle, Spinner, TxLink } from "../../components/ui";
import { useWallet } from "../../context/WalletContext";
import { useAction, useAsync } from "../../hooks/useAsync";
import { useElection } from "../../hooks/useElection";
import { contractInterface, fetchElections } from "../../services/contract";
import { logActivity, saveCandidateProfile, saveElectionMeta } from "../../services/supabase";

function Manage({ id }: { id: number }) {
  const { data, error, loading, reload } = useElection(id);
  const { send, account } = useWallet();
  const [form, setForm] = useState({ name: "", bio: "", image: "" });
  const [editing, setEditing] = useState(0);
  const [hash, setHash] = useState("");
  const action = useAction();
  if (loading) return <Spinner />;
  if (!data) return <Alert>{error}</Alert>;
  const { election, candidates, meta } = data;
  const locked = election.status !== "Upcoming";
  const reset = () => { setEditing(0); setForm({ name: "", bio: "", image: "" }); };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void action.run(async () => {
      if (form.image && !form.image.startsWith("https://")) throw new Error("Image must be an https:// URL.");
      let candidateId = editing;
      if (!candidateId) {
        const name = form.name.trim();
        if (new TextEncoder().encode(name).length > 80) throw new Error("Name is too long.");
        const receipt = await send("addCandidate", [id, name], setHash);
        candidateId = Number(receipt.logs.map((l) => contractInterface.parseLog(l)).find((l) => l?.name === "CandidateAdded")?.args.candidateId);
        await logActivity("candidate_added", { election: id, candidate: candidateId, tx: receipt.hash });
        setEditing(candidateId); // if saving the profile fails, retry without adding twice
        reload();
      }
      if (!meta) await saveElectionMeta(id, election.startTime, "General", "");
      await saveCandidateProfile(id, candidateId, form.bio.trim(), form.image.trim());
      reset();
      reload();
      return "Candidate saved.";
    });
  };

  return (
    <>
      {locked && <Alert kind="info">Candidates are frozen because this election is {election.status.toLowerCase()}.</Alert>}
      {!locked && (
        <Card>
          <form onSubmit={submit} className="grid gap-4">
            <h2 className="text-lg font-bold">{editing ? `Profile for candidate #${editing}` : "Add candidate"}</h2>
            <label><span className="label">Name (on-chain, permanent)</span><input className="input" required maxLength={80} disabled={!!editing} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label><span className="label">Biography</span><textarea className="input" rows={4} maxLength={1500} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></label>
            <label><span className="label">Photo URL (https, optional)</span><input className="input" type="url" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} /></label>
            <div className="flex gap-3">
              <button className="btn-primary" disabled={action.busy || (!editing && !account)}>{action.busy ? "Processing…" : editing ? "Save profile" : "Add candidate"}</button>
              {editing > 0 && <button type="button" className="btn-ghost" onClick={reset}>Cancel</button>}
            </div>
          </form>
        </Card>
      )}
      <Alert>{action.error}</Alert>
      <Alert kind="success">{action.message}</Alert>
      {hash && <Card><span className="label">Latest transaction</span><TxLink hash={hash} /></Card>}
      {candidates.map((c) => (
        <Card key={c.id} className="flex items-center gap-4">
          <Avatar name={c.name} url={c.image} />
          <div className="min-w-0 flex-1"><h3 className="font-semibold">{c.name}</h3><p className="line-clamp-2 text-sm text-slate-400">{c.bio || "No biography."}</p></div>
          {!locked && <button className="btn-ghost" onClick={() => { setEditing(c.id); setForm({ name: c.name, bio: c.bio, image: c.image ?? "" }); }}>Edit profile</button>}
        </Card>
      ))}
      {!candidates.length && <Empty>No candidates yet. Voting requires at least two.</Empty>}
    </>
  );
}

export default function CandidateManagement() {
  const [params, setParams] = useSearchParams();
  const { data, error, loading } = useAsync(fetchElections, []);
  const id = Number(params.get("election")) || data?.find((e) => e.status === "Upcoming")?.id || data?.[0]?.id || 0;
  return (
    <>
      <PageTitle title="Candidate management" />
      <AdminGate />
      <Alert>{error}</Alert>
      {loading ? <Spinner /> : data?.length ? (
        <><ElectionSelect elections={data} value={id} onChange={(v) => setParams({ election: String(v) })} /><Manage key={id} id={id} /></>
      ) : !error && <Empty>Create an election first.</Empty>}
    </>
  );
}
