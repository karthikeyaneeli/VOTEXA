import { isError } from "ethers";
import { contractInterface } from "../services/contract";

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const date = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
export const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

const CONTRACT_ERRORS: Record<string, string> = {
  ElectionNotFound: "That election does not exist.",
  ElectionLocked: "Voting has started, so this election can no longer be changed.",
  ElectionIsCancelled: "This election was cancelled.",
  InvalidTimeRange: "The start must be in the future and the end must be after the start.",
  InvalidText: "A text field is empty or too long.",
  TooManyCandidates: "An election can have at most 20 candidates.",
  NotEnoughCandidates: "This election needs at least two candidates.",
  InvalidCandidate: "That candidate does not exist.",
  InvalidBatch: "Provide between 1 and 200 wallet addresses.",
  ZeroAddress: "The zero address is not allowed.",
  NotEligible: "This wallet is not eligible to vote in this election.",
  AlreadyVoted: "This wallet has already voted in this election.",
  VotingNotStarted: "Voting has not started yet (checked against blockchain time).",
  VotingEnded: "Voting has ended.",
  ElectionNotEnded: "The election has not ended yet.",
  AlreadyClosed: "This election is already closed.",
  AccessControlUnauthorizedAccount: "The connected wallet is not a contract administrator.",
};

export function errorMessage(error: unknown): string {
  const e = error as any;
  if (isError(error, "ACTION_REJECTED") || e?.code === 4001) return "You rejected the request in your wallet.";
  const data = e?.data ?? e?.info?.error?.data?.data ?? e?.info?.error?.data;
  let name: string | undefined = e?.revert?.name;
  if (!name && typeof data === "string" && data.startsWith("0x")) name = contractInterface.parseError(data)?.name;
  if (name && CONTRACT_ERRORS[name]) return CONTRACT_ERRORS[name];
  if (isError(error, "INSUFFICIENT_FUNDS") || /insufficient funds/i.test(e?.message ?? ""))
    return "Not enough ETH to pay for gas. Get free Sepolia ETH from a faucet and try again.";
  return e?.shortMessage || e?.message || "Something went wrong.";
}
