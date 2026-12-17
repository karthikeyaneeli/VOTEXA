import { BadgeCheck, BarChart3, Clock, FileCheck2, Lock, ShieldCheck, UserCheck, Users, Vote, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { Stat, WalletButton } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { fetchElections } from "../services/contract";
import { NETWORK_NAME } from "../utils/config";

const STEPS = [
  ["Create your account", "Register with email, then connect MetaMask and share your wallet address with the organiser."],
  ["Get listed", "The administrator adds your wallet to an election's on-chain allow-list before it starts."],
  ["Cast your vote", "Pick a candidate, review it, and sign one transaction while the election is open."],
  ["Verify", "Check your transaction on-chain and see final results after voting ends."],
];
const FEATURES = [
  [Vote, "One wallet, one vote", "The smart contract rejects a second vote from the same wallet."],
  [Clock, "Enforced voting window", "Start and end times are checked on-chain using block time."],
  [UserCheck, "Allow-listed voters", "Only registered wallets can vote, and the list freezes at the start."],
  [FileCheck2, "Verifiable receipts", "Every vote has a transaction hash you can look up."],
  [BarChart3, "Result analytics", "Turnout and vote distribution charts after each election."],
  [Users, "Candidate profiles", "Read biographies before you decide."],
] as const;

export default function Landing() {
  const { data } = useAsync(fetchElections, []);
  const stat = (n?: number) => n ?? "—";
  const sum = (f: (e: NonNullable<typeof data>[number]) => number) => data?.reduce((t, e) => t + f(e), 0);
  return (
    <div className="mx-auto max-w-6xl space-y-24 px-4 py-16">
      <section className="fade-in grid items-center gap-10 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs text-cyan-200">Running on {NETWORK_NAME}</span>
          <h1 className="mt-5 text-4xl font-bold leading-tight sm:text-6xl">
            Your Vote. Your Voice.{" "}
            <span className="bg-gradient-to-r from-violet-400 via-blue-400 to-cyan-300 bg-clip-text text-transparent">Powered by Blockchain.</span>
          </h1>
          <p className="mt-5 max-w-xl text-slate-400">
            VOTEXA runs elections through an Ethereum smart contract, so eligibility, the voting window and the count
            are enforced by public code instead of a private server.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <WalletButton />
            <Link to="/elections" className="btn-ghost">Explore Elections</Link>
          </div>
        </div>
        <img src="/logo.svg" alt="VOTEXA logo" className="mx-auto w-56 drop-shadow-[0_0_60px_rgba(99,102,241,.55)] sm:w-72" />
      </section>

      <section>
        <h2 className="mb-6 text-2xl font-bold">How It Works</h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="glass p-5">
              <div className="font-display text-3xl text-violet-400">{i + 1}</div>
              <h3 className="mt-2 font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-slate-400">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="mb-6 text-2xl font-bold">Platform features</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([Icon, title, body]) => (
            <div key={title} className="glass p-5 transition hover:border-violet-400/40">
              <Icon className="h-6 w-6 text-cyan-300" />
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-slate-400">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="glass grid gap-6 p-6 md:grid-cols-3">
        <div><ShieldCheck className="text-cyan-300" /><h2 className="mt-2 text-xl font-bold">Security, honestly</h2>
          <p className="mt-2 text-sm text-slate-400">The contract uses OpenZeppelin access control and has automated tests. It has not been independently audited.</p></div>
        <div><Lock className="text-violet-300" /><h3 className="mt-2 font-semibold">Not a secret ballot</h3>
          <p className="mt-2 text-sm text-slate-400">A public blockchain links your wallet to the choice in your transaction. Do not use this where secrecy matters.</p></div>
        <div><BadgeCheck className="text-blue-300" /><h3 className="mt-2 font-semibold">Wallet is not identity</h3>
          <p className="mt-2 text-sm text-slate-400">Eligibility proves a wallet is listed, not that each person has only one. <Link to="/about" className="text-cyan-300 underline">Read more</Link></p></div>
      </section>

      <section>
        <h2 className="mb-6 text-2xl font-bold">Live on-chain statistics</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat icon={Vote} label="Elections" value={stat(data?.length)} />
          <Stat icon={Clock} label="Active now" value={stat(data?.filter((e) => e.status === "Active").length)} />
          <Stat icon={Wallet} label="Eligibility entries" value={stat(sum((e) => e.eligibleCount))} />
          <Stat icon={FileCheck2} label="Votes recorded" value={stat(sum((e) => e.totalVotes))} />
        </div>
      </section>
    </div>
  );
}
