import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useWallet } from "../context/WalletContext";
import { useAction } from "../hooks/useAsync";
import type { Election, Status } from "../services/contract";
import { explorer, NETWORK_NAME } from "../utils/config";
import { date, percent, short } from "../utils/format";

export function Logo({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2.5">
      <img src="/logo.svg" alt="" className="h-9 w-9" />
      <span className="font-display text-xl font-bold tracking-widest text-white">VOTEXA</span>
    </Link>
  );
}

export function PageTitle({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export const Card = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`glass p-5 ${className}`}>{children}</div>
);

export function Stat({ label, value, icon: Icon }: { label: string; value: ReactNode; icon: LucideIcon }) {
  return (
    <Card>
      <Icon className="mb-3 h-5 w-5 text-cyan-300" />
      <div className="font-display text-2xl font-bold text-white">{value}</div>
      <div className="text-sm text-slate-400">{label}</div>
    </Card>
  );
}

export function Alert({ kind = "error", children }: { kind?: "error" | "success" | "info"; children: ReactNode }) {
  if (!children) return null;
  const style = {
    error: "border-rose-400/30 bg-rose-500/10 text-rose-200",
    success: "border-emerald-400/30 bg-emerald-500/10 text-emerald-200",
    info: "border-cyan-400/25 bg-cyan-500/10 text-cyan-100",
  }[kind];
  const Icon = kind === "success" ? CheckCircle2 : AlertTriangle;
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`flex gap-3 rounded-xl border p-3.5 text-sm ${style}`}>
      <Icon className="h-5 w-5 shrink-0" />
      <div className="min-w-0 break-words">{children}</div>
    </div>
  );
}

export const Spinner = ({ label = "Loading…" }: { label?: string }) => (
  <div className="flex items-center gap-2 py-8 text-slate-400">
    <Loader2 className="h-5 w-5 animate-spin" /> {label}
  </div>
);

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="glass p-8 text-center text-slate-400">{children}</div>
);

export function Badge({ status }: { status: Status }) {
  const style = {
    Upcoming: "bg-blue-500/15 text-blue-200",
    Active: "bg-emerald-500/15 text-emerald-200",
    Ended: "bg-violet-500/15 text-violet-200",
    Cancelled: "bg-rose-500/15 text-rose-200",
  }[status];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${style}`}>{status}</span>;
}

export function ElectionCard({ election: e }: { election: Election }) {
  return (
    <Link to={`/elections/${e.id}`} className="glass fade-in block p-5 transition hover:border-cyan-400/40 hover:-translate-y-0.5">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs text-slate-500">Election #{e.id}</span>
        <Badge status={e.status} />
      </div>
      <h3 className="font-semibold">{e.title}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-slate-400">{e.description}</p>
      <div className="mt-4 text-xs text-slate-500">{date(e.startTime)} → {date(e.endTime)}</div>
      <div className="mt-2 flex justify-between text-sm">
        <span>{e.candidateCount} candidates</span>
        <span>{percent(e.totalVotes, e.eligibleCount)}% turnout</span>
      </div>
    </Link>
  );
}

export function TxLink({ hash }: { hash: string }) {
  const url = explorer("tx", hash);
  return (
    <div className="space-y-1">
      <Link to={`/verify?tx=${hash}`} className="mono block text-cyan-300 hover:underline">{hash}</Link>
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white">
          View on Sepolia Etherscan <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}

export function WalletButton() {
  const { account, wrongNetwork, connect, switchNetwork, installed } = useWallet();
  const { busy, error, run } = useAction();
  return (
    <div className="relative">
      {!account ? (
        <button className="btn-primary" disabled={busy} onClick={() => run(connect)}>Connect Wallet</button>
      ) : wrongNetwork ? (
        <button className="btn-danger" disabled={busy} onClick={() => run(switchNetwork)}>Switch to {NETWORK_NAME}</button>
      ) : (
        <Link to="/wallet" className="btn-ghost font-mono">
          <span className="h-2 w-2 rounded-full bg-emerald-400" /> {short(account)}
        </Link>
      )}
      {error && (
        <div className="absolute right-0 z-30 mt-2 w-72 rounded-xl bg-panel">
          <Alert>{error}{!installed && <> <a className="underline" href="https://metamask.io/download/" target="_blank" rel="noreferrer">Get MetaMask</a></>}</Alert>
        </div>
      )}
    </div>
  );
}

export function Avatar({ name, url, size = "h-14 w-14" }: { name: string; url?: string | null; size?: string }) {
  return url ? (
    <img src={url} alt={name} referrerPolicy="no-referrer" className={`${size} shrink-0 rounded-2xl object-cover`} />
  ) : (
    <div className={`${size} grid shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-600 to-cyan-600 font-display text-xl text-white`}>
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}
