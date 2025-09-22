import hre from "hardhat";
import MockModule from "../ignition/modules/mock";
import FundMeModule from "../ignition/modules/fund-me";
import {
    developmentChains,
    networkConfig,
} from "../utils/helper-hardhat.config";
import verify from "../utils/verify";

async function main() {
    let priceFeedAddress: string;

    if (developmentChains.includes(hre.network.name)) {
        console.log("Local network detected, deploying mocks...");
        const mockResult = await hre.ignition.deploy(MockModule);
        const mock = mockResult.mockV3Aggregator;
        priceFeedAddress = await mock.getAddress();
    } else {
        const feed = networkConfig[hre.network.name]?.ethUsdPriceFeed;
        if (!feed) throw new Error(`Missing feed for ${hre.network.name}`);
        priceFeedAddress = feed;
    }

    console.log("Deploying FundMe...");

    const fundMeResult = await hre.ignition.deploy(FundMeModule, {
        parameters: {
            FundMeModule: {
                // mockPriceFeed: priceFeedAddress,
                // livePriceFeed: priceFeedAddress,
                priceFeed: priceFeedAddress,
            },
        },
    });

    const fundMe = fundMeResult.fundMe;
    const fundMeAddress = await fundMe.getAddress();

    console.log(`FundMe deployed to: ${fundMeAddress}`);

    // Wait for block confirmations here
    const deploymentTx = fundMe.deploymentTransaction();

    if (!deploymentTx) {
        console.log(
            "No new deployment transaction (contract may already be deployed).",
        );
    } else {
        const confirmations =
            networkConfig[hre.network.name]?.blockConfirmations || 1;

        const txReceipt = await hre.ethers.provider.waitForTransaction(
            deploymentTx.hash,
            confirmations,
        );

        if (!txReceipt) {
            throw new Error("Failed to fetch transaction receipt");
        }

        console.log(
            `Deployment confirmed in ${txReceipt.confirmations} blocks`,
        );
    }

    if (
        !developmentChains.includes(hre.network.name) &&
        process.env.ETHERSCAN_API_KEY
    ) {
        await verify(fundMeAddress, [priceFeedAddress]);
    }
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
