import { Contract, Interface, JsonRpcProvider, Network, getAddress } from "ethers";
import artifact from "../contracts/VotexaElections.json";
import { CHAIN_ID, CONTRACT_ADDRESS, DEPLOY_BLOCK, RPC_URL } from "../utils/config";

export const contractInterface = new Interface(artifact.abi);
export const readProvider = new JsonRpcProvider(RPC_URL, CHAIN_ID, {
  staticNetwork: Network.from(CHAIN_ID),
  cacheTimeout: -1,
});

export function reader() {
  if (!CONTRACT_ADDRESS) throw new Error("Contract address is not configured (VITE_CONTRACT_ADDRESS).");
  return new Contract(CONTRACT_ADDRESS, artifact.abi, readProvider);
}

export const STATUS = ["Upcoming", "Active", "Ended", "Cancelled"] as const;
export type Status = (typeof STATUS)[number];

export interface Election {
  id: number;
  title: string;
  description: string;
  startTime: number;
  endTime: number;
  candidateCount: number;
  eligibleCount: number;
  totalVotes: number;
  closed: boolean;
  status: Status;
}

export async function fetchElection(id: number): Promise<Election> {
  const c = reader();
  const [e, status] = await Promise.all([c.getElection(id), c.getStatus(id)]);
  return {
    id,
    title: e.title,
    description: e.description,
    startTime: Number(e.startTime),
    endTime: Number(e.endTime),
    candidateCount: Number(e.candidateCount),
    eligibleCount: Number(e.eligibleCount),
    totalVotes: Number(e.totalVotes),
    closed: e.closed,
    status: STATUS[Number(status)],
  };
}

export async function fetchElections(): Promise<Election[]> {
  const count = Number(await reader().electionCount());
  return Promise.all(Array.from({ length: count }, (_, i) => fetchElection(count - i)));
}

export const fetchCandidateNames = async (id: number): Promise<string[]> =>
  Array.from(await reader().getCandidateNames(id)) as string[];

export const fetchResults = async (id: number): Promise<number[]> =>
  Array.from(await reader().getResults(id), Number);

export async function fetchWalletStatus(id: number, wallet: string) {
  const c = reader();
  const [eligible, voted] = await Promise.all([c.isEligible(id, wallet), c.hasVoted(id, wallet)]);
  return { eligible: eligible as boolean, voted: voted as boolean };
}

export async function isContractAdmin(wallet: string): Promise<boolean> {
  const c = reader();
  return c.hasRole(await c.ADMIN_ROLE(), wallet);
}

export interface TxInfo {
  hash: string;
  state: "not-found" | "pending" | "success" | "failed";
  blockNumber?: number;
  confirmations?: number;
  from?: string;
  to?: string | null;
  isVotexa?: boolean;
  events: string[];
}

export async function inspectTransaction(hash: string): Promise<TxInfo> {
  const tx = await readProvider.getTransaction(hash);
  if (!tx) return { hash, state: "not-found", events: [] };
  const receipt = await readProvider.getTransactionReceipt(hash);
  const base = {
    hash,
    from: tx.from,
    to: tx.to,
    isVotexa: !!tx.to && !!CONTRACT_ADDRESS && getAddress(tx.to) === getAddress(CONTRACT_ADDRESS),
  };
  if (!receipt) return { ...base, state: "pending", events: [] };
  const events = receipt.logs
    .filter((l) => CONTRACT_ADDRESS && getAddress(l.address) === getAddress(CONTRACT_ADDRESS))
    .map((l) => contractInterface.parseLog(l))
    .filter((l) => l !== null)
    .map((l) => (l!.args.electionId !== undefined ? `${l!.name} (election #${l!.args.electionId})` : l!.name));
  return {
    ...base,
    state: receipt.status === 1 ? "success" : "failed",
    blockNumber: receipt.blockNumber,
    confirmations: await receipt.confirmations(),
    events,
  };
}

/** Vote receipts for a wallet, read from chain events. Public RPCs limit ranges, so query in chunks. */
export async function fetchVoteEvents(wallet: string): Promise<Record<number, string>> {
  const c = reader();
  const latest = await readProvider.getBlockNumber();
  const out: Record<number, string> = {};
  const size = 45_000;
  const first = Math.max(DEPLOY_BLOCK, latest - size * 10);
  for (let from = first; from <= latest; from += size) {
    const logs = await c.queryFilter(c.filters.VoteCast(null, wallet), from, Math.min(from + size - 1, latest));
    for (const log of logs as any[]) out[Number(log.args.electionId)] = log.transactionHash;
  }
  return out;
}
