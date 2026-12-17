import { CHAIN_ID, CONTRACT_ADDRESS } from "./config";

// Receipts hold the transaction hash only, never the chosen candidate.
const key = (wallet: string) => `votexa:receipts:${CHAIN_ID}:${CONTRACT_ADDRESS}:${wallet}`.toLowerCase();

export function readReceipts(wallet: string): Record<number, string> {
  try { return JSON.parse(localStorage.getItem(key(wallet)) ?? "{}"); } catch { return {}; }
}
export function saveReceipt(wallet: string, electionId: number, hash: string) {
  try { localStorage.setItem(key(wallet), JSON.stringify({ ...readReceipts(wallet), [electionId]: hash })); } catch { /* storage blocked */ }
}
