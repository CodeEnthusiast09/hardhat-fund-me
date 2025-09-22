import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("StorageContractModule", (m) => {
    const deployer = m.getAccount(0);

    const storage = m.contract("StorageContract", [], { from: deployer });

    return { storage };
});
