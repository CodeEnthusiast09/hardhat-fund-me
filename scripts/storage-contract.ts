// import hre from "hardhat";
// import {
//     developmentChains,
//     networkConfig,
// } from "../utils/helper-hardhat.config";
// import verify from "../utils/verify";
// import { ethers } from "hardhat";
// import StorageContractModule from "../ignition/modules/storage-contract";

// async function main() {
//     if (developmentChains.includes(hre.network.name)) {
//         console.log("Local network detected, deploying mocks...");
//         const mockResult = await hre.ignition.deploy(StorageContractModule);
//         const mock = mockResult.storage;
//     } else {
//         const feed = networkConfig[hre.network.name]?.ethUsdPriceFeed;
//         if (!feed) throw new Error(`Missing feed for ${hre.network.name}`);
//     }

//     console.log("Deploying storage...");

//     const storageResult = await hre.ignition.deploy(StorageContractModule, {});

//     const storage = storageResult.storage;
//     const fundMeAddress = await storage.getAddress();

//     console.log(`storage deployed to: ${fundMeAddress}`);

//     // Wait for block confirmations here
//     const deploymentTx = storage.deploymentTransaction();

//     if (!deploymentTx) {
//         console.log(
//             "No new deployment transaction (contract may already be deployed).",
//         );
//     } else {
//         const confirmations =
//             networkConfig[hre.network.name]?.blockConfirmations || 1;

//         const txReceipt = await hre.ethers.provider.waitForTransaction(
//             deploymentTx.hash,
//             confirmations,
//         );

//         if (!txReceipt) {
//             throw new Error("Failed to fetch transaction receipt");
//         }

//         console.log(
//             `Deployment confirmed in ${txReceipt.confirmations} blocks`,
//         );
//     }

//     if (
//         !developmentChains.includes(hre.network.name) &&
//         process.env.ETHERSCAN_API_KEY
//     ) {
//         await verify(fundMeAddress, []);
//     }

//     for (let i = 0; i < 10; i++) {
//         console.log(
//             `Location ${i}: ${await ethers.provider.getStorage(
//                 storage.target,
//                 i,
//             )}`,
//         );
//     }
// }

// main().catch((error) => {
//     console.error(error);
//     process.exit(1);
// });

/** 
 * @notice A function that finds the storage slot of the arrays and mappings, and then find the data in those slots
 */
import { ethers } from "hardhat";
import { keccak256, toBeHex, zeroPadValue } from "ethers";

async function main() {
    const [deployer] = await ethers.getSigners();

    const storageAddr = "0x5FbDB2315678afecb367f032d93F642f64180aa3"; // Replace with your deployed StorageContract address

    // --- Array ---
    const arraySlot = 2; // myArray is declared at slot 2
    const arrayLength = await ethers.provider.getStorage(
        storageAddr,
        arraySlot,
    );
    console.log(`myArray length: ${parseInt(arrayLength, 16)}`);

    // Compute base slot for elements: keccak256(p)
    const baseSlot = keccak256(
        zeroPadValue(toBeHex(arraySlot), 32), // pad slot to 32 bytes
    );
    console.log(`myArray base slot: ${baseSlot}`);

    // Read myArray[0]
    const firstElement = await ethers.provider.getStorage(
        storageAddr,
        baseSlot,
    );
    console.log(`myArray[0]: ${parseInt(firstElement, 16)}`);

    // --- Mapping ---
    const mappingSlot = 3; // myMap is declared at slot 3
    const key = 0; // we stored myMap[0] = true

    // Compute storage slot: keccak256(h(k) . p)
    const packed = ethers.concat([
        zeroPadValue(toBeHex(key), 32),
        zeroPadValue(toBeHex(mappingSlot), 32),
    ]);
    const mapSlot = keccak256(packed);

    const mapValue = await ethers.provider.getStorage(storageAddr, mapSlot);
    console.log(`myMap[0]: ${parseInt(mapValue, 16) !== 0}`);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
