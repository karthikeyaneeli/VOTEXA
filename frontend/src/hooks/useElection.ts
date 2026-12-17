import { useWallet } from "../context/WalletContext";
import { fetchCandidateNames, fetchElection, fetchWalletStatus } from "../services/contract";
import { getCandidateProfiles, getElectionMeta } from "../services/supabase";
import { useAsync } from "./useAsync";

export function useElection(id: number) {
  const { account } = useWallet();
  return useAsync(async () => {
    if (!Number.isInteger(id) || id < 1) throw new Error("That election does not exist.");
    const [election, names, profiles, meta, wallet] = await Promise.all([
      fetchElection(id), fetchCandidateNames(id), getCandidateProfiles(id), getElectionMeta(),
      account ? fetchWalletStatus(id, account) : Promise.resolve(null),
    ]);
    const candidates = names.map((name, i) => ({ id: i + 1, name, bio: profiles[i + 1]?.bio ?? "", image: profiles[i + 1]?.image_url }));
    return { election, candidates, meta: meta[id], wallet };
  }, [id, account]);
}
