import { BarChart3, FileCheck2, Info, LayoutDashboard, ListChecks, LogIn, LogOut, Menu, Settings2, ShieldCheck, User, UserCheck, Users, Vote, Wallet, X, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Alert, Logo, WalletButton } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { CONTRACT_ADDRESS, NETWORK_NAME } from "../utils/config";

type Item = [string, string, LucideIcon];
const MAIN: Item[] = [
  ["/dashboard", "Dashboard", LayoutDashboard], ["/elections", "Elections", Vote], ["/candidates", "Candidates", Users],
  ["/results", "Results", BarChart3], ["/verify", "Verify transaction", FileCheck2], ["/wallet", "Wallet", Wallet],
  ["/profile", "Profile", User], ["/about", "About & security", Info],
];
const ADMIN: Item[] = [
  ["/admin", "Admin overview", ShieldCheck], ["/admin/elections", "Manage elections", Settings2],
  ["/admin/candidates", "Manage candidates", ListChecks], ["/admin/voters", "Voter eligibility", UserCheck],
];

export default function AppLayout() {
  const { session, profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => setOpen(false), [pathname]);

  const link = ([to, label, Icon]: Item) => (
    <NavLink key={to} to={to} end={to === "/admin"} className={({ isActive }) =>
      `flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${isActive ? "bg-gradient-to-r from-violet-600/30 to-cyan-600/20 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}>
      <Icon className="h-4 w-4" /> {label}
    </NavLink>
  );

  return (
    <div className="lg:flex">
      {open && <div className="fixed inset-0 z-20 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col gap-1 overflow-y-auto border-r border-white/10 bg-navy p-4 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${open ? "" : "-translate-x-full"}`}>
        <div className="mb-4 flex items-center justify-between">
          <Logo />
          <button className="lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}><X /></button>
        </div>
        {MAIN.map(link)}
        {profile?.role === "admin" && (
          <>
            <div className="mt-4 px-3 text-xs text-slate-600">ADMINISTRATION</div>
            {ADMIN.map(link)}
          </>
        )}
        <div className="mt-auto pt-4">
          {session ? (
            <button className="btn-ghost w-full" onClick={async () => { await signOut(); navigate("/"); }}><LogOut className="h-4 w-4" /> Log out</button>
          ) : (
            <NavLink to="/login" className="btn-ghost w-full"><LogIn className="h-4 w-4" /> Log in</NavLink>
          )}
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <button className="btn-ghost lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></button>
          <span className="hidden text-sm text-slate-500 sm:block">{NETWORK_NAME}</span>
          <div className="ml-auto"><WalletButton /></div>
        </header>
        <main className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6 fade-in">
          {!CONTRACT_ADDRESS && <Alert kind="info">No contract configured. Deploy the contract and set VITE_CONTRACT_ADDRESS.</Alert>}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
