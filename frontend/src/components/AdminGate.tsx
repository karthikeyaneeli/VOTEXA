import { useWallet } from "../context/WalletContext";
import { useAsync } from "../hooks/useAsync";
import { isContractAdmin } from "../services/contract";
import { Alert } from "./ui";

/** Warns when the connected wallet cannot sign admin transactions. */
export default function AdminGate() {
  const { account } = useWallet();
  const { data, loading } = useAsync(async () => (account ? isContractAdmin(account) : false), [account]);
  if (loading || data) return null;
  return <Alert kind="info">{account ? "This wallet does not hold the contract's administrator role, so on-chain actions will fail." : "Connect the administrator wallet to make changes."}</Alert>;
}
