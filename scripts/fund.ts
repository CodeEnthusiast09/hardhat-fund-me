import { ethers, network } from "hardhat";
import fs from "fs";
import path from "path";
import { FundMe } from "../typechain-types";

async function main() {
    let fundMe: FundMe;

    const chainId = network.config.chainId ?? 31337;

    const deploymentPath = path.join(
        __dirname,
        `../ignition/deployments/chain-${chainId}/deployed_addresses.json`,
    );
    const deploymentJson = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));

    const fundMeAddress = deploymentJson["FundMeModule#FundMe"];

    fundMe = (await ethers.getContractAt("FundMe", fundMeAddress)) as FundMe;

    console.log(`Got contract FundMe at ${fundMe.target}`);

    console.log("Funding contract...");

    const transactionResponse = await fundMe.fund({
        value: ethers.parseEther("0.05"),
    });

    await transactionResponse.wait();

    console.log("Funded!");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
