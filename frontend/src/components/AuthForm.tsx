import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAction } from "../hooks/useAsync";
import { logActivity, supabase } from "../services/supabase";
import { Alert } from "./ui";

function authMessage(message: string) {
  if (/invalid login credentials/i.test(message)) return "Wrong email or password. New here? Create an account first.";
  if (/email not confirmed/i.test(message)) return "Please open the confirmation link we emailed you, then log in.";
  if (/already registered/i.test(message)) return "That email already has an account. Log in instead.";
  if (/rate limit/i.test(message)) return "Too many attempts. Wait a few minutes and try again.";
  if (/failed to fetch|networkerror/i.test(message)) return "Cannot reach the sign-in server. Check your connection and the Supabase URL.";
  return message;
}

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const register = mode === "register";
  const { session } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/dashboard";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const { busy, error, message, run } = useAction();
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });

  if (session) return <Navigate to={from} replace />;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      if (!supabase) throw new Error("Supabase is not configured. See the README.");
      if (register) {
        const { data, error } = await supabase.auth.signUp({
          email: form.email, password: form.password,
          options: { data: { full_name: form.name.trim() }, emailRedirectTo: `${location.origin}/login` },
        });
        if (error) throw new Error(authMessage(error.message));
        if (!data.session) return "Check your email to confirm your account, then log in.";
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.password });
        if (error) throw new Error(authMessage(error.message));
        await logActivity("login");
      }
      navigate(from, { replace: true });
    });
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <form onSubmit={submit} className="glass fade-in space-y-4 p-6">
        <h1 className="text-2xl font-bold">{register ? "Create your account" : "Welcome back"}</h1>
        {!supabase && <Alert kind="info">Supabase is not configured, so accounts are unavailable.</Alert>}
        {register && (
          <label className="block"><span className="label">Full name</span>
            <input className="input" required maxLength={80} value={form.name} onChange={set("name")} autoComplete="name" /></label>
        )}
        <label className="block"><span className="label">Email</span>
          <input className="input" type="email" required value={form.email} onChange={set("email")} autoComplete="email" /></label>
        <label className="block"><span className="label">Password</span>
          <input className="input" type="password" required minLength={8} value={form.password} onChange={set("password")}
            autoComplete={register ? "new-password" : "current-password"} /></label>
        <Alert>{error}</Alert>
        <Alert kind="success">{message}</Alert>
        <button className="btn-primary w-full" disabled={busy || !supabase}>{busy ? "Please wait…" : register ? "Register" : "Log in"}</button>
        <p className="text-center text-sm text-slate-400">
          {register ? "Already registered? " : "New here? "}
          <Link className="text-cyan-300" to={register ? "/login" : "/register"}>{register ? "Log in" : "Create an account"}</Link>
        </p>
      </form>
    </div>
  );
}
