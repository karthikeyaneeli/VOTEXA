import { artifacts } from "hardhat";
import { writeFileSync } from "fs";
import { join } from "path";

async function main() {
  const { abi } = await artifacts.readArtifact("VotexaElections");
  const out = join(__dirname, "../../frontend/src/contracts/VotexaElections.json");
  writeFileSync(out, JSON.stringify({ abi }, null, 2) + "\n");
  console.log("ABI written to", out);
}
main().catch((e) => { console.error(e); process.exit(1); });
