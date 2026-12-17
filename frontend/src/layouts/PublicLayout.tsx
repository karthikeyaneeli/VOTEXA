import { Menu, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { Logo, WalletButton } from "../components/ui";
import { useAuth } from "../context/AuthContext";

export default function PublicLayout() {
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const links = [
    ["/elections", "Elections"], ["/results", "Results"], ["/verify", "Verify"], ["/about", "Security"],
    session ? ["/dashboard", "Dashboard"] : ["/login", "Log in"],
  ];
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-navy/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm md:flex">
            {links.map(([to, label]) => <NavLink key={to} to={to} className="text-slate-300 hover:text-white">{label}</NavLink>)}
          </nav>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block"><WalletButton /></div>
            <button className="btn-ghost md:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="grid gap-3 px-4 pb-4 md:hidden" onClick={() => setOpen(false)}>
            {links.map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}
            <div className="sm:hidden"><WalletButton /></div>
          </nav>
        )}
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-slate-500">
          <Logo />
          <span>Educational testnet demonstration. Not for government or binding elections.</span>
          <Link to="/about" className="hover:text-white">Security &amp; limitations</Link>
        </div>
      </footer>
    </div>
  );
}
