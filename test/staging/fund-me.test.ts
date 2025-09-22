import { assert } from "chai";
import { ethers, network } from "hardhat";
import fs from "fs";
import path from "path";
import { FundMe } from "../../typechain-types";
import { developmentChains } from "../../utils/helper-hardhat.config";

developmentChains.includes(network.name)
    ? describe.skip
    : describe("FundMe Staging Tests", async function () {
          let fundMe: FundMe;

          const sendValue = ethers.parseEther("0.1");

          beforeEach(async function () {
              const deploymentPath = path.join(
                  __dirname,
                  `../../ignition/deployments/chain-${network.config.chainId}/deployed_addresses.json`,
              );
              const deploymentJson = JSON.parse(
                  fs.readFileSync(deploymentPath, "utf8"),
              );

              const fundMeAddress = deploymentJson["FundMeModule#FundMe"];

              if (!fundMeAddress) {
                  throw new Error("Address not found");
              }

              fundMe = (await ethers.getContractAt(
                  "FundMe",
                  fundMeAddress,
              )) as FundMe;
          });

          it("Allows people to fund and withdraw", async function () {
              const [deployer] = await ethers.getSigners();

              await fundMe.connect(deployer).fund({ value: sendValue });

              await fundMe.connect(deployer).withdraw({
                  gasLimit: 100000,
              });

              const endingFundMeBalance = await ethers.provider.getBalance(
                  await fundMe.getAddress(),
              );

              console.log(
                  endingFundMeBalance.toString() +
                      " should equal 0, running assert equal...",
              );

              assert.equal(endingFundMeBalance.toString(), "0");
          });
      });
