import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("FundMeModule", (m) => {
    const deployer = m.getAccount(0);

    const priceFeedAddress = m.getParameter("priceFeed");

    const fundMe = m.contract("FundMe", [priceFeedAddress], { from: deployer });

    return { fundMe };
});
