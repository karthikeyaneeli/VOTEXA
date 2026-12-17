import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import AdminGate from "../../components/AdminGate";
import { Alert, Badge, Card, Empty, PageTitle, Spinner, TxLink } from "../../components/ui";
import { useWallet } from "../../context/WalletContext";
import { useAction, useAsync } from "../../hooks/useAsync";
import { contractInterface, fetchElections, type Election } from "../../services/contract";
import { getElectionMeta, logActivity, saveElectionMeta } from "../../services/supabase";
import { date } from "../../utils/format";

const toLocal = (s: number) => new Date(s * 1000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const blank = () => {
  const now = Math.floor(Date.now() / 1000);
  return { title: "", description: "", start: toLocal(now + 3600), end: toLocal(now + 90000), category: "General", cover: "" };
};
const bytes = (s: string) => new TextEncoder().encode(s).length;

export default function ElectionManagement() {
  const { send, account } = useWallet();
  const { data, error, loading, reload } = useAsync(() => Promise.all([fetchElections(), getElectionMeta()]), []);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(0);
  const [hash, setHash] = useState("");
  const action = useAction();
  const [elections, meta] = data ?? [[], {}];
  const set = (k: keyof ReturnType<typeof blank>) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  const edit = (e: Election) => {
    setEditing(e.id);
    setForm({ title: e.title, description: e.description, start: toLocal(e.startTime), end: toLocal(e.endTime), category: meta[e.id]?.category ?? "General", cover: meta[e.id]?.cover_image_url ?? "" });
    window.scrollTo(0, 0);
  };
  const reset = () => { setEditing(0); setForm(blank()); };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void action.run(async () => {
      const start = Math.floor(new Date(form.start).getTime() / 1000);
      const end = Math.floor(new Date(form.end).getTime() / 1000);
      const title = form.title.trim();
      // The contract limits bytes, not characters.
      if (bytes(title) > 120 || bytes(form.description) > 1000) throw new Error("Title or description is too long.");
      if (form.cover && !form.cover.startsWith("https://")) throw new Error("The cover image must be an https:// URL.");
      const args = [title, form.description.trim(), start, end];
      const receipt = await send(editing ? "updateElection" : "createElection", editing ? [editing, ...args] : args, setHash);
      const id = editing || Number(receipt.logs.map((l) => contractInterface.parseLog(l)).find((l) => l?.name === "ElectionCreated")?.args.electionId);
      reload();
      try {
        await saveElectionMeta(id, start, form.category.trim(), form.cover.trim());
      } catch (e) {
        setEditing(id); // retry as an edit, not a duplicate election
        throw new Error(`Election #${id} is on-chain, but its metadata was not saved: ${(e as Error).message}. Submit again to retry.`);
      }
      await logActivity(editing ? "election_updated" : "election_created", { id, tx: receipt.hash });
      reset();
      return `Election #${id} saved. Next, add candidates and voters.`;
    });
  };

  const act = (method: "cancelElection" | "closeElection", e: Election) => {
    const verb = method === "cancelElection" ? "Cancel" : "Close";
    if (!window.confirm(`${verb} "${e.title}"? This is permanent.`)) return;
    void action.run(async () => {
      const r = await send(method, [e.id], setHash);
      await logActivity(method === "cancelElection" ? "election_cancelled" : "election_closed", { id: e.id, tx: r.hash });
      reload();
      return `${verb} confirmed.`;
    });
  };

  return (
    <>
      <PageTitle title="Election management" subtitle="Each change is a transaction signed by the administrator wallet." />
      <AdminGate />
      <Card>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <h2 className="text-lg font-bold sm:col-span-2">{editing ? `Edit election #${editing}` : "Create election"}</h2>
          <label className="sm:col-span-2"><span className="label">Title (on-chain)</span><input className="input" required maxLength={120} value={form.title} onChange={set("title")} /></label>
          <label className="sm:col-span-2"><span className="label">Description (on-chain, public)</span><textarea className="input" rows={3} maxLength={1000} value={form.description} onChange={set("description")} /></label>
          <label><span className="label">Starts (your local time)</span><input className="input" type="datetime-local" required value={form.start} onChange={set("start")} /></label>
          <label><span className="label">Ends</span><input className="input" type="datetime-local" required value={form.end} onChange={set("end")} /></label>
          <label><span className="label">Category</span><input className="input" maxLength={40} value={form.category} onChange={set("category")} /></label>
          <label><span className="label">Cover image URL (https, optional)</span><input className="input" type="url" value={form.cover} onChange={set("cover")} /></label>
          <div className="flex gap-3 sm:col-span-2">
            <button className="btn-primary" disabled={action.busy || !account}>{action.busy ? "Processing…" : editing ? "Save changes" : "Create election"}</button>
            {editing > 0 && <button type="button" className="btn-ghost" onClick={reset}>Cancel edit</button>}
          </div>
        </form>
      </Card>
      <Alert>{action.error || error}</Alert>
      <Alert kind="success">{action.message}</Alert>
      {hash && <Card><span className="label">Latest transaction</span><TxLink hash={hash} /></Card>}
      {loading ? <Spinner /> : !elections.length ? <Empty>No elections yet.</Empty> : elections.map((e) => (
        <Card key={e.id} className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0"><div className="flex items-center gap-2"><h3 className="font-semibold">#{e.id} {e.title}</h3><Badge status={e.status} />{e.closed && <span className="text-xs text-slate-500">Closed</span>}</div>
            <div className="text-xs text-slate-500">{date(e.startTime)} → {date(e.endTime)}</div></div>
          <div className="flex flex-wrap gap-2">
            <Link className="btn-ghost" to={`/elections/${e.id}`}>View</Link>
            {e.status === "Upcoming" && <>
              <button className="btn-ghost" onClick={() => edit(e)}>Edit</button>
              <Link className="btn-ghost" to={`/admin/candidates?election=${e.id}`}>Candidates</Link>
              <Link className="btn-ghost" to={`/admin/voters?election=${e.id}`}>Voters</Link>
              <button className="btn-danger" disabled={action.busy} onClick={() => act("cancelElection", e)}>Cancel</button>
            </>}
            {e.status === "Ended" && !e.closed && <button className="btn-primary" disabled={action.busy} onClick={() => act("closeElection", e)}>Close</button>}
          </div>
        </Card>
      ))}
    </>
  );
}
