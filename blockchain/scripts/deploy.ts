import { ethers, network } from "hardhat";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  if (!deployer) throw new Error("No deployer account. Set DEPLOYER_PRIVATE_KEY in blockchain/.env");
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Network: ${network.name}\nDeployer: ${deployer.address}\nBalance: ${ethers.formatEther(balance)} ETH`);
  if (balance === 0n) throw new Error("Deployer has no ETH. Use a Sepolia faucet first.");

  const contract = await ethers.deployContract("VotexaElections", [deployer.address]);
  const receipt = await contract.deploymentTransaction()!.wait();
  const address = await contract.getAddress();

  const record = {
    network: network.name,
    address,
    deployer: deployer.address,
    txHash: receipt!.hash,
    blockNumber: receipt!.blockNumber,
  };
  const dir = join(__dirname, "../deployments");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${network.name}.json`), JSON.stringify(record, null, 2) + "\n");

  console.log(record);
  console.log(`\nSet in frontend/.env:\nVITE_CONTRACT_ADDRESS=${address}\nVITE_DEPLOY_BLOCK=${receipt!.blockNumber}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
