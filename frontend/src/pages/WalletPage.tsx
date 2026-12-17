import { Alert, Card, PageTitle } from "../components/ui";
import { useWallet } from "../context/WalletContext";
import { useAction } from "../hooks/useAsync";
import { CHAIN_ID, explorer, NETWORK_NAME } from "../utils/config";

export default function WalletPage() {
  const w = useWallet();
  const { busy, error, message, run } = useAction();
  return (
    <>
      <PageTitle title="Wallet" subtitle="Your MetaMask wallet signs votes. VOTEXA never sees your private key." />
      {!w.installed && <Alert kind="info">MetaMask was not detected. <a className="underline" href="https://metamask.io/download/" target="_blank" rel="noreferrer">Install it</a> and reload. On a phone, open this site in the MetaMask in-app browser.</Alert>}
      <Card className="space-y-4">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div><dt className="label">Address</dt><dd className="mono">{w.account || "Not connected"}</dd></div>
          <div><dt className="label">Network</dt><dd>{w.account ? (w.wrongNetwork ? `Wrong network (chain ${w.chainId})` : `${NETWORK_NAME} (${CHAIN_ID})`) : "—"}</dd></div>
          <div><dt className="label">Balance on {NETWORK_NAME}</dt><dd>{w.account && w.balance ? `${Number(w.balance).toFixed(5)} ETH` : "—"}</dd></div>
        </dl>
        {w.account && w.balance === "0.0" && <Alert kind="info">This wallet has no ETH for gas. Request free test ETH from a Sepolia faucet.</Alert>}
        <div className="flex flex-wrap gap-3">
          {!w.account && <button className="btn-primary" disabled={busy} onClick={() => run(w.connect)}>Connect Wallet</button>}
          {w.wrongNetwork && <button className="btn-primary" disabled={busy} onClick={() => run(w.switchNetwork)}>Switch network</button>}
          {w.account && <button className="btn-ghost" onClick={() => run(async () => { await navigator.clipboard.writeText(w.account); return "Address copied."; })}>Copy address</button>}
          {w.account && <button className="btn-danger" disabled={busy} onClick={() => run(w.disconnect)}>Disconnect</button>}
          {w.account && explorer("address", w.account) && <a className="btn-ghost" href={explorer("address", w.account)} target="_blank" rel="noreferrer">Etherscan</a>}
        </div>
        <Alert>{error}</Alert>
        <Alert kind="success">{message}</Alert>
      </Card>
    </>
  );
}
