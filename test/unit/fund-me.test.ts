import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { assert, expect } from "chai";
import { network, ethers } from "hardhat";
import { FundMe, MockV3Aggregator } from "../../typechain-types";
import { developmentChains } from "../../utils/helper-hardhat.config";
import MockModule from "../../ignition/modules/mock";
import FundMeModule from "../../ignition/modules/fund-me";
import hre from "hardhat";

!developmentChains.includes(network.name)
    ? describe.skip
    : describe("FundMe", function () {
          let fundMe: FundMe;
          let mockV3Aggregator: MockV3Aggregator;
          let deployer: SignerWithAddress;

          beforeEach(async () => {
              const accounts = await ethers.getSigners();

              deployer = accounts[0];

              // Deploy mocks & FundMe with Ignition
              const mockDeployment = await hre.ignition.deploy(MockModule);

              mockV3Aggregator =
                  mockDeployment.mockV3Aggregator as unknown as MockV3Aggregator;

              const fundMeDeployment = await hre.ignition.deploy(FundMeModule, {
                  parameters: {
                      FundMeModule: {
                          // mockPriceFeed: await mockV3Aggregator.getAddress(),
                          // livePriceFeed: await mockV3Aggregator.getAddress(),
                          priceFeed: await mockV3Aggregator.getAddress(),
                      },
                  },
              });

              fundMe = fundMeDeployment.fundMe as unknown as FundMe;
          });

          describe("constructor", function () {
              it("sets the aggregator addresses correctly", async () => {
                  const response = await fundMe.getPriceFeed();

                  assert.equal(response, await mockV3Aggregator.getAddress());
              });
          });

          describe("receive and fallback", function () {
              it("should call fund() when ETH is sent to contract (receive)", async () => {
                  const accounts = await ethers.getSigners();
                  const sender = accounts[1];

                  await sender.sendTransaction({
                      to: fundMe.target,
                      value: ethers.parseEther("1"),
                  });

                  const amountFunded = await fundMe.getAddressToAmountFunded(
                      sender.address,
                  );

                  assert.equal(
                      amountFunded.toString(),
                      ethers.parseEther("1").toString(),
                  );

                  const firstFunder = await fundMe.getFunder(0);
                  assert.equal(firstFunder, sender.address);
              });

              it("should call fund() when calldata is invalid (fallback)", async () => {
                  const accounts = await ethers.getSigners();
                  const sender = accounts[2];

                  await sender.sendTransaction({
                      to: fundMe.target,
                      value: ethers.parseEther("1"),
                      data: "0x1234",
                  });

                  const amountFunded = await fundMe.getAddressToAmountFunded(
                      sender.address,
                  );

                  assert.equal(
                      amountFunded.toString(),
                      ethers.parseEther("1").toString(),
                  );

                  const secondFunder = await fundMe.getFunder(0);
                  assert.equal(secondFunder, sender.address);
              });
          });

          describe("fund", function () {
              // https://ethereum-waffle.readthedocs.io/en/latest/matchers.html
              // could also do assert.fail
              it("Fails if you don't send enough ETH", async () => {
                  await expect(fundMe.fund()).to.be.revertedWithCustomError(
                      fundMe,
                      "FundMe__NotEnoughETH",
                  );
              });

              // we could be even more precise here by making sure exactly $50 works
              // but this is good enough for now
              it("Updates the amount funded data structure", async () => {
                  await fundMe.fund({ value: ethers.parseEther("1") });
                  const response = await fundMe.getAddressToAmountFunded(
                      deployer.address,
                  );

                  assert.equal(
                      response.toString(),
                      ethers.parseEther("1").toString(),
                  );
              });

              it("Adds funder to array of funders", async () => {
                  await fundMe.fund({ value: ethers.parseEther("1") });

                  const response = await fundMe.getFunder(0);

                  assert.equal(response, deployer.address);
              });
          });

          describe("withdraw", function () {
              beforeEach(async () => {
                  await fundMe.fund({ value: ethers.parseEther("1") });
              });

              it("gives a single funder all their ETH back", async () => {
                  // Arrange
                  const startingFundMeBalance =
                      await ethers.provider.getBalance(fundMe.target);

                  const startingDeployerBalance =
                      await ethers.provider.getBalance(deployer.address);

                  // Act
                  const transactionResponse = await fundMe.withdraw();

                  const transactionReceipt = await transactionResponse.wait();

                  if (!transactionReceipt) throw new Error("No receipt");

                  const { gasUsed, gasPrice } = transactionReceipt;

                  const gasCost = gasUsed * gasPrice;

                  const endingFundMeBalance = await ethers.provider.getBalance(
                      fundMe.target,
                  );

                  const endingDeployerBalance =
                      await ethers.provider.getBalance(deployer.address);

                  // Assert
                  assert.equal(endingFundMeBalance.toString(), "0");

                  assert.equal(
                      (
                          startingFundMeBalance + startingDeployerBalance
                      ).toString(),
                      (endingDeployerBalance + gasCost).toString(),
                  );
              });

              // this test is overloaded. Ideally we'd split it into multiple tests
              // but for simplicity we left it as one
              it("is allows us to withdraw with multiple funders", async () => {
                  // Arrange
                  const accounts = await ethers.getSigners();

                  for (let i = 1; i < 0; i++) {
                      const fundMeConnectedContract = fundMe.connect(
                          accounts[i],
                      );

                      await fundMeConnectedContract.fund({
                          value: ethers.parseEther("1"),
                      });
                  }

                  // Act
                  const startingFundMeBalance =
                      await ethers.provider.getBalance(fundMe.target);

                  const startingDeployerBalance =
                      await ethers.provider.getBalance(deployer.address);

                  const transactionResponse = await fundMe.cheaperWithdraw();

                  // Let's comapre gas costs :)
                  // const transactionResponse = await fundMe.withdraw()
                  const transactionReceipt = await transactionResponse.wait();

                  if (!transactionReceipt) throw new Error("No receipt");

                  const { gasUsed, gasPrice } = transactionReceipt;

                  const withdrawGasCost = gasUsed * gasPrice;

                  console.log(`GasCost: ${withdrawGasCost}`);
                  console.log(`GasUsed: ${gasUsed}`);
                  console.log(`GasPrice: ${gasPrice}`);

                  const endingFundMeBalance = await ethers.provider.getBalance(
                      fundMe.target,
                  );

                  const endingDeployerBalance =
                      await ethers.provider.getBalance(deployer.address);

                  // Assert
                  assert.equal(
                      (
                          startingFundMeBalance + startingDeployerBalance
                      ).toString(),
                      (endingDeployerBalance + withdrawGasCost).toString(),
                  );

                  await expect(fundMe.getFunder(0)).to.be.reverted;

                  for (let i = 1; i < 6; i++) {
                      assert.equal(
                          (
                              await fundMe.getAddressToAmountFunded(
                                  accounts[i].address,
                              )
                          ).toString(),
                          "0",
                      );
                  }
              });

              it("Only allows the owner to withdraw", async function () {
                  const accounts = await ethers.getSigners();

                  const attacker = accounts[1];

                  const attackerConnectionContract =
                      await fundMe.connect(attacker);

                  await expect(
                      attackerConnectionContract.withdraw(),
                  ).to.be.revertedWithCustomError(fundMe, "FundMe__NotOwner");
              });
          });
      });
