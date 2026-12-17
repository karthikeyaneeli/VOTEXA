import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { BrowserProvider, Contract, formatEther, getAddress, isError, type ContractTransactionReceipt } from "ethers";
import artifact from "../contracts/VotexaElections.json";
import { readProvider } from "../services/contract";
import { CHAIN_ID, CONTRACT_ADDRESS, IS_SEPOLIA, NETWORK_NAME, RPC_URL } from "../utils/config";

const DISCONNECTED = "votexa:disconnected";

interface Wallet {
  installed: boolean;
  account: string;
  chainId: number | null;
  balance: string;
  wrongNetwork: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  switchNetwork: () => Promise<void>;
  send: (method: string, args: unknown[], onHash?: (hash: string) => void) => Promise<ContractTransactionReceipt>;
}
const Ctx = createContext<Wallet>(null!);
export const useWallet = () => useContext(Ctx);

export function WalletProvider({ children }: { children: ReactNode }) {
  const eth = window.ethereum;
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState<number | null>(null);
  const [balance, setBalance] = useState("");

  const apply = (accounts: string[]) => setAccount(accounts[0] ? getAddress(accounts[0]) : "");

  useEffect(() => {
    if (!eth) return;
    eth.request({ method: "eth_chainId" }).then((id) => setChainId(Number(id))).catch(() => {});
    if (!localStorage.getItem(DISCONNECTED))
      eth.request({ method: "eth_accounts" }).then(apply).catch(() => {});
    const onAccounts = (a: string[]) => { if (!localStorage.getItem(DISCONNECTED)) apply(a); };
    const onChain = (id: string) => setChainId(Number(id));
    eth.on?.("accountsChanged", onAccounts);
    eth.on?.("chainChanged", onChain);
    return () => {
      eth.removeListener?.("accountsChanged", onAccounts);
      eth.removeListener?.("chainChanged", onChain);
    };
  }, [eth]);

  const refreshBalance = useCallback(async () => {
    if (!account) return setBalance("");
    try { setBalance(formatEther(await readProvider.getBalance(account))); } catch { setBalance(""); }
  }, [account]);
  useEffect(() => { void refreshBalance(); }, [refreshBalance, chainId]);

  const connect = async () => {
    if (!eth) throw new Error("MetaMask was not detected. Install the extension, then reload this page.");
    localStorage.removeItem(DISCONNECTED);
    apply(await eth.request({ method: "eth_requestAccounts" }));
    setChainId(Number(await eth.request({ method: "eth_chainId" })));
  };

  const disconnect = async () => {
    localStorage.setItem(DISCONNECTED, "1");
    setAccount("");
    try { await eth?.request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] }); } catch { /* unsupported wallet */ }
  };

  const switchNetwork = async () => {
    if (!eth) throw new Error("MetaMask was not detected.");
    const hex = "0x" + CHAIN_ID.toString(16);
    try {
      await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
    } catch (e: any) {
      if (e?.code !== 4902) throw e;
      await eth.request({
        method: "wallet_addEthereumChain",
        params: [{
          chainId: hex,
          chainName: NETWORK_NAME,
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
          rpcUrls: [RPC_URL],
          blockExplorerUrls: IS_SEPOLIA ? ["https://sepolia.etherscan.io"] : [],
        }],
      });
    }
    setChainId(Number(await eth.request({ method: "eth_chainId" })));
  };

  /** Simulate, check gas funds, submit and wait for one confirmation. */
  const send: Wallet["send"] = async (method, args, onHash) => {
    if (!eth || !account) throw new Error("Connect your wallet first.");
    if (!CONTRACT_ADDRESS) throw new Error("Contract address is not configured.");
    const provider = new BrowserProvider(eth);
    if (Number((await provider.getNetwork()).chainId) !== CHAIN_ID) throw new Error(`Switch your wallet to ${NETWORK_NAME}.`);
    const signer = await provider.getSigner(account);
    const fn = new Contract(CONTRACT_ADDRESS, artifact.abi, signer).getFunction(method);
    await fn.staticCall(...args); // surfaces contract errors before any gas is spent
    const [gas, fees, funds] = await Promise.all([
      fn.estimateGas(...args),
      provider.getFeeData(),
      provider.getBalance(account),
    ]);
    if (funds < gas * (fees.maxFeePerGas ?? fees.gasPrice ?? 0n))
      throw new Error("Not enough ETH to pay for gas. Get free Sepolia ETH from a faucet and try again.");
    const tx = await fn.send(...args);
    onHash?.(tx.hash);
    try {
      const receipt = await tx.wait();
      return receipt as ContractTransactionReceipt;
    } catch (e: any) {
      // Sped-up transactions get a new hash but still succeed.
      if (isError(e, "TRANSACTION_REPLACED") && !e.cancelled && e.receipt.status === 1) {
        onHash?.(e.receipt.hash);
        return e.receipt as ContractTransactionReceipt;
      }
      throw e;
    } finally {
      void refreshBalance();
    }
  };

  return (
    <Ctx.Provider value={{
      installed: !!eth, account, chainId, balance,
      wrongNetwork: !!account && chainId !== CHAIN_ID,
      connect, disconnect, switchNetwork, send,
    }}>
      {children}
    </Ctx.Provider>
  );
}
