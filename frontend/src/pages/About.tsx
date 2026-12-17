import { Card, PageTitle } from "../components/ui";

const SECTIONS = [
  ["What the contract enforces", ["Only listed wallets can vote, once per election.", "Votes are accepted only between the start and end times.", "Candidates, voter list and election text freeze when voting starts.", "No function lets anyone edit or delete a recorded vote."]],
  ["Administrator trust", ["Administrators choose candidates and eligible wallets before the start, so they could list wallets they control or leave people out.", "The default admin can grant or revoke the administrator role.", "Candidate biographies and images are stored off-chain and can be changed by someone with database access."]],
  ["Privacy limits", ["This is not a secret ballot. Transaction data publicly links each wallet to its chosen candidate.", "Hiding tallies until the end is an interface and getter rule; the data is readable on-chain at any time.", "It does not prevent vote buying or coercion.", "No names, emails or other personal details are written on-chain."]],
  ["Identity limits", ["A wallet is not a person. Eligibility does not prove one human per wallet.", "A wallet saved on a profile is self-declared and not proof of ownership."]],
  ["Intended use", ["An educational Sepolia testnet demonstration. It is not audited and not suitable for government or binding elections."]],
] as const;

export default function About() {
  return (
    <>
      <PageTitle title="About & security" subtitle="What VOTEXA guarantees, and what it does not." />
      {SECTIONS.map(([title, items]) => (
        <Card key={title}><h2 className="mb-2 text-lg font-bold">{title}</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">{items.map((i) => <li key={i}>{i}</li>)}</ul></Card>
      ))}
    </>
  );
}
