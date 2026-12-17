import { useEffect, useState, type FormEvent } from "react";
import { Alert, Card, PageTitle } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useWallet } from "../context/WalletContext";
import { useAction } from "../hooks/useAsync";
import { supabase } from "../services/supabase";

export default function Profile() {
  const { session, profile, refreshProfile } = useAuth();
  const { account } = useWallet();
  const [name, setName] = useState("");
  const { busy, error, message, run } = useAction();
  useEffect(() => setName(profile?.full_name ?? ""), [profile]);

  const update = (values: { full_name?: string; wallet_address?: string | null }, done: string) => run(async () => {
    const { error } = await supabase!.from("profiles").update(values).eq("id", session!.user.id);
    if (error) throw error;
    await refreshProfile();
    return done;
  });
  const submit = (e: FormEvent) => { e.preventDefault(); void update({ full_name: name.trim() }, "Profile saved."); };

  return (
    <>
      <PageTitle title="Your profile" />
      <Card className="max-w-xl">
        <form onSubmit={submit} className="space-y-4">
          <div><span className="label">Email</span>{session?.user.email}</div>
          <div><span className="label">Role</span><span className="capitalize">{profile?.role}</span></div>
          <label className="block"><span className="label">Full name</span>
            <input className="input" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <button className="btn-primary" disabled={busy}>Save</button>
        </form>
        <hr className="my-5 border-white/10" />
        <span className="label">Saved wallet (informational; the on-chain allow-list decides eligibility)</span>
        <div className="mono mb-3">{profile?.wallet_address || "None"}</div>
        <div className="flex flex-wrap gap-3">
          <button className="btn-ghost" disabled={busy || !account || account === profile?.wallet_address} onClick={() => update({ wallet_address: account }, "Wallet saved.")}>Save connected wallet</button>
          {profile?.wallet_address && <button className="btn-danger" disabled={busy} onClick={() => update({ wallet_address: null }, "Wallet removed.")}>Remove</button>}
        </div>
        <div className="mt-4 space-y-2"><Alert>{error}</Alert><Alert kind="success">{message}</Alert></div>
      </Card>
    </>
  );
}
