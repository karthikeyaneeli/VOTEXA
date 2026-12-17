import { run, network } from "hardhat";
import { readFileSync } from "fs";
import { join } from "path";

async function main() {
  const file = join(__dirname, `../deployments/${network.name}.json`);
  const { address, deployer } = JSON.parse(readFileSync(file, "utf8"));
  await run("verify:verify", { address, constructorArguments: [deployer] });
}
main().catch((e) => { console.error(e); process.exit(1); });
