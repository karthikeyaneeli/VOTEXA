import { createClient } from "@supabase/supabase-js";
import { CHAIN_ID, CONTRACT_ADDRESS } from "../utils/config";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
// A malformed URL would make createClient throw and blank the whole site.
export const supabase = url && key && /^https?:\/\/\S+$/.test(url) ? createClient(url, key) : null;

const scope = { chain_id: CHAIN_ID, contract_address: CONTRACT_ADDRESS.toLowerCase() };

export interface ElectionMeta { election_id: number; category: string; cover_image_url: string | null; starts_at: string }
export interface CandidateProfile { candidate_id: number; bio: string; image_url: string | null }

function db() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}
function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export async function getElectionMeta(): Promise<Record<number, ElectionMeta>> {
  if (!supabase) return {};
  const { data } = await supabase.from("election_metadata").select("*").match(scope);
  return Object.fromEntries((data ?? []).map((m) => [m.election_id, m]));
}

export async function saveElectionMeta(electionId: number, startTime: number, category: string, cover: string) {
  const { error } = await db().from("election_metadata").upsert({
    ...scope,
    election_id: electionId,
    starts_at: new Date(startTime * 1000).toISOString(),
    category: category || "General",
    cover_image_url: cover || null,
  });
  check(error);
}

export async function getCandidateProfiles(electionId: number): Promise<Record<number, CandidateProfile>> {
  if (!supabase) return {};
  const { data } = await supabase.from("candidate_profiles").select("*").match({ ...scope, election_id: electionId });
  return Object.fromEntries((data ?? []).map((c) => [c.candidate_id, c]));
}

export async function saveCandidateProfile(electionId: number, candidateId: number, bio: string, imageUrl: string) {
  const { error } = await db()
    .from("candidate_profiles")
    .upsert({ ...scope, election_id: electionId, candidate_id: candidateId, bio, image_url: imageUrl || null });
  check(error);
}

export async function getEligibility(electionId: number) {
  const { data, error } = await db()
    .from("voter_eligibility")
    .select("wallet_address,label,eligible,tx_hash")
    .match({ ...scope, election_id: electionId })
    .order("updated_at", { ascending: false });
  check(error);
  return data ?? [];
}

export async function saveEligibility(electionId: number, wallets: string[], label: string, eligible: boolean, txHash: string) {
  const { error } = await db().from("voter_eligibility").upsert(
    wallets.map((w) => ({
      ...scope,
      election_id: electionId,
      wallet_address: w,
      label,
      eligible,
      tx_hash: txHash,
      updated_at: new Date().toISOString(),
    })),
  );
  check(error);
}

/** Best-effort audit trail. Never call this for votes. */
export async function logActivity(action: string, details: Record<string, unknown> = {}) {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  if (data.session) await supabase.from("activity_logs").insert({ action, details });
}
