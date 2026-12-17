const env = import.meta.env;
const address = (env.VITE_CONTRACT_ADDRESS ?? "").trim();

export const CHAIN_ID = Number(env.VITE_CHAIN_ID || 11155111);
export const CONTRACT_ADDRESS = /^0x[0-9a-fA-F]{40}$/.test(address) ? address : "";
export const DEPLOY_BLOCK = Number(env.VITE_DEPLOY_BLOCK || 0);
export const RPC_URL = env.VITE_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";
export const IS_SEPOLIA = CHAIN_ID === 11155111;
export const NETWORK_NAME = IS_SEPOLIA ? "Sepolia Testnet" : `Local chain ${CHAIN_ID}`;
export const explorer = (kind: "tx" | "address" | "block", value: string | number) =>
  IS_SEPOLIA ? `https://sepolia.etherscan.io/${kind}/${value}` : "";
