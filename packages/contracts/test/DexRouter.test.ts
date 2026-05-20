import { expect } from "chai";
import { ethers } from "hardhat";
import { DexRouter, MockERC20, MockDexAdapter, PartnerRegistry } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("DexRouter", function () {
    let dexRouter: DexRouter;
    let partnerRegistry: PartnerRegistry;
    let mockTokenA: MockERC20;
    let mockTokenB: MockERC20;
    let adapter1: MockDexAdapter;
    let adapter2: MockDexAdapter;
    let owner: SignerWithAddress;
    let user: SignerWithAddress;
    let otherAccount: SignerWithAddress;

    const PROTOCOL_FEE_BPS = 5;
    const BPS_DENOMINATOR = 10000;

    beforeEach(async function () {
        [owner, user, otherAccount] = await ethers.getSigners();

        // Deploy Mock Tokens
        const MockERC20Factory = await ethers.getContractFactory("MockERC20");
        mockTokenA = await MockERC20Factory.deploy("Token A", "TKNA", ethers.parseEther("10000"));
        mockTokenB = await MockERC20Factory.deploy("Token B", "TKNB", ethers.parseEther("10000"));

        // Deploy Mock Adapters
        const MockDexAdapterFactory = await ethers.getContractFactory("MockDexAdapter");
        adapter1 = await MockDexAdapterFactory.deploy();
        adapter2 = await MockDexAdapterFactory.deploy();

        // Deploy PartnerRegistry
        const PartnerRegistryFactory = await ethers.getContractFactory("PartnerRegistry");
        partnerRegistry = await PartnerRegistryFactory.deploy();

        // Deploy DexRouter with PartnerRegistry
        const DexRouterFactory = await ethers.getContractFactory("DexRouter");
        dexRouter = await DexRouterFactory.deploy(await partnerRegistry.getAddress());

        // Mint tokens to user
        await mockTokenA.mint(user.address, ethers.parseEther("1000"));

        // Mint tokens to adapters so they can fulfill swaps
        await mockTokenB.mint(await adapter1.getAddress(), ethers.parseEther("10000"));
        await mockTokenB.mint(await adapter2.getAddress(), ethers.parseEther("10000"));
    });

    describe("Core Functionality", function () {
        it("Should set the right owner", async function () {
            expect(await dexRouter.owner()).to.equal(owner.address);
        });

        it("Should register an adapter", async function () {
            await dexRouter.registerAdapter("DEX1", await adapter1.getAddress());
            expect(await dexRouter.adapters("DEX1")).to.equal(await adapter1.getAddress());

            const registeredDexes = await dexRouter.getRegisteredDexes();
            expect(registeredDexes).to.include("DEX1");
        });

        it("Should remove an adapter", async function () {
            await dexRouter.registerAdapter("DEX1", await adapter1.getAddress());
            await dexRouter.removeAdapter("DEX1");

            expect(await dexRouter.adapters("DEX1")).to.equal(ethers.ZeroAddress);
            const registeredDexes = await dexRouter.getRegisteredDexes();
            expect(registeredDexes).to.not.include("DEX1");
        });

        it("Should prevent non-owner from registering adapter", async function () {
            await expect(
                dexRouter.connect(otherAccount).registerAdapter("DEX1", await adapter1.getAddress())
            ).to.be.revertedWithCustomError(dexRouter, "OwnableUnauthorizedAccount");
        });
    });

    describe("Fee Collection & Management", function () {
        const amountIn = ethers.parseEther("100");

        beforeEach(async function () {
            await dexRouter.registerAdapter("DEX1", await adapter1.getAddress());
        });

        it("Should verify 0.05% protocol fee rate", async function () {
            expect(await dexRouter.PROTOCOL_FEE_BPS()).to.equal(PROTOCOL_FEE_BPS);
        });

        it("Should accumulate protocol fees in mapping", async function () {
            await mockTokenA.connect(user).approve(await dexRouter.getAddress(), amountIn);

            await dexRouter.connect(user).swapOnDex(
                "DEX1",
                await mockTokenA.getAddress(),
                await mockTokenB.getAddress(),
                amountIn,
                0,
                user.address
            );

            const fee = (amountIn * BigInt(PROTOCOL_FEE_BPS)) / BigInt(BPS_DENOMINATOR);
            expect(await dexRouter.protocolFeeAccumulated(await mockTokenA.getAddress())).to.equal(fee);
        });

        it("Should allow owner to withdraw protocol fees", async function () {
            await mockTokenA.connect(user).approve(await dexRouter.getAddress(), amountIn);
            await dexRouter.connect(user).swapOnDex(
                "DEX1",
                await mockTokenA.getAddress(),
                await mockTokenB.getAddress(),
                amountIn,
                0,
                user.address
            );

            const fee = (amountIn * BigInt(PROTOCOL_FEE_BPS)) / BigInt(BPS_DENOMINATOR);
            const initialOwnerBalance = await mockTokenA.balanceOf(owner.address);

            await dexRouter.withdrawProtocolFees(await mockTokenA.getAddress(), fee, owner.address);

            expect(await mockTokenA.balanceOf(owner.address)).to.equal(initialOwnerBalance + fee);
            expect(await dexRouter.protocolFeeAccumulated(await mockTokenA.getAddress())).to.equal(0);
        });

        it("Should prevent non-owner from withdrawing protocol fees", async function () {
            await expect(
                dexRouter.connect(otherAccount).withdrawProtocolFees(await mockTokenA.getAddress(), 100, otherAccount.address)
            ).to.be.revertedWithCustomError(dexRouter, "OwnableUnauthorizedAccount");
        });
    });

    describe("Swap Execution", function () {
        const amountIn = ethers.parseEther("100");

        beforeEach(async function () {
            await dexRouter.registerAdapter("DEX1", await adapter1.getAddress());
            await dexRouter.registerAdapter("DEX2", await adapter2.getAddress());
        });

        it("Should swap on specific DEX", async function () {
            await mockTokenA.connect(user).approve(await dexRouter.getAddress(), amountIn);

            const tx = await dexRouter.connect(user).swapOnDex(
                "DEX1",
                await mockTokenA.getAddress(),
                await mockTokenB.getAddress(),
                amountIn,
                0,
                user.address
            );

            const fee = (amountIn * BigInt(PROTOCOL_FEE_BPS)) / BigInt(BPS_DENOMINATOR);
            const amountAfterFee = amountIn - fee;
            const expectedOut = (amountAfterFee * BigInt(await adapter1.rate())) / BigInt(1e18); // 1:1 rate in mock

            await expect(tx)
                .to.emit(dexRouter, "SwapExecuted")
                .withArgs(
                    user.address,
                    await mockTokenA.getAddress(),
                    await mockTokenB.getAddress(),
                    amountIn,
                    expectedOut,
                    "DEX1",
                    fee,
                    0,
                    ethers.ZeroAddress
                );

            expect(await mockTokenB.balanceOf(user.address)).to.equal(expectedOut);
        });

        it("Should find best route and swap", async function () {
            // Set DEX2 to have a better rate (1.1x)
            await adapter2.setRate(ethers.parseEther("1.1")); // 10% better

            await mockTokenA.connect(user).approve(await dexRouter.getAddress(), amountIn);

            const tx = await dexRouter.connect(user).swapBestRoute(
                await mockTokenA.getAddress(),
                await mockTokenB.getAddress(),
                amountIn,
                0,
                user.address
            );

            const fee = (amountIn * BigInt(PROTOCOL_FEE_BPS)) / BigInt(BPS_DENOMINATOR);
            const amountAfterFee = amountIn - fee;
            // Should choose DEX2
            const expectedOut = (amountAfterFee * BigInt(11)) / BigInt(10);

            await expect(tx)
                .to.emit(dexRouter, "SwapExecuted")
                .withArgs(
                    user.address,
                    await mockTokenA.getAddress(),
                    await mockTokenB.getAddress(),
                    amountIn,
                    expectedOut,
                    "DEX2",
                    fee,
                    0,
                    ethers.ZeroAddress
                );
        });

        it("Should revert if slippage is too high", async function () {
            await mockTokenA.connect(user).approve(await dexRouter.getAddress(), amountIn);

            // Expecting 200 tokens output for 100 input (impossible with 1:1 rate)
            const minAmountOut = ethers.parseEther("200");

            await expect(
                dexRouter.connect(user).swapOnDex(
                    "DEX1",
                    await mockTokenA.getAddress(),
                    await mockTokenB.getAddress(),
                    amountIn,
                    minAmountOut,
                    user.address
                )
            ).to.be.revertedWith("MockDexAdapter: Insufficient output");
        });
    });

    describe("Partner Fee Swaps", function () {
        const amountIn = ethers.parseEther("100");
        const partnerFeeBps = 25; // 0.25%

        beforeEach(async function () {
            await dexRouter.registerAdapter("DEX1", await adapter1.getAddress());
            await partnerRegistry.registerPartner("test-partner", otherAccount.address);
        });

        it("Should swap with partner fees", async function () {
            await mockTokenA.connect(user).approve(await dexRouter.getAddress(), amountIn);

            const tx = await dexRouter.connect(user).swapOnDexWithPartner(
                "DEX1",
                await mockTokenA.getAddress(),
                await mockTokenB.getAddress(),
                amountIn,
                0,
                user.address,
                "test-partner",
                partnerFeeBps
            );

            const protocolFee = (amountIn * BigInt(PROTOCOL_FEE_BPS)) / BigInt(BPS_DENOMINATOR);
            const partnerFee = (amountIn * BigInt(partnerFeeBps)) / BigInt(BPS_DENOMINATOR);
            const amountAfterFees = amountIn - protocolFee - partnerFee;
            const expectedOut = (amountAfterFees * BigInt(await adapter1.rate())) / BigInt(1e18);

            await expect(tx)
                .to.emit(dexRouter, "SwapExecuted")
                .withArgs(
                    user.address,
                    await mockTokenA.getAddress(),
                    await mockTokenB.getAddress(),
                    amountIn,
                    expectedOut,
                    "DEX1",
                    protocolFee,
                    partnerFee,
                    otherAccount.address
                );

            // Partner should be able to withdraw accumulated fees
            expect(await dexRouter.getPartnerAccumulatedFees(otherAccount.address, await mockTokenA.getAddress())).to.equal(partnerFee);
        });

        it("Should allow partner to withdraw accumulated fees", async function () {
            await mockTokenA.connect(user).approve(await dexRouter.getAddress(), amountIn);
            await dexRouter.connect(user).swapOnDexWithPartner(
                "DEX1",
                await mockTokenA.getAddress(),
                await mockTokenB.getAddress(),
                amountIn,
                0,
                user.address,
                "test-partner",
                partnerFeeBps
            );

            const partnerFee = (amountIn * BigInt(partnerFeeBps)) / BigInt(BPS_DENOMINATOR);
            const initialBalance = await mockTokenA.balanceOf(otherAccount.address);

            await dexRouter.connect(otherAccount).withdrawPartnerFees(await mockTokenA.getAddress(), partnerFee);

            expect(await mockTokenA.balanceOf(otherAccount.address)).to.equal(initialBalance + partnerFee);
            expect(await dexRouter.getPartnerAccumulatedFees(otherAccount.address, await mockTokenA.getAddress())).to.equal(0);
        });
    });

    describe("Quote Functions", function () {
        beforeEach(async function () {
            await dexRouter.registerAdapter("DEX1", await adapter1.getAddress());
            await dexRouter.registerAdapter("DEX2", await adapter2.getAddress());
        });

        it("Should get quote from specific DEX", async function () {
            const amountIn = ethers.parseEther("100");
            const quote = await dexRouter.getQuote("DEX1", await mockTokenA.getAddress(), await mockTokenB.getAddress(), amountIn);
            expect(quote).to.equal(amountIn); // 1:1
        });

        it("Should find best route", async function () {
            const amountIn = ethers.parseEther("100");
            // Set DEX2 to have a better rate (1.1x)
            await adapter2.setRate(ethers.parseEther("1.1")); // 10% better

            const result = await dexRouter.findBestRoute(await mockTokenA.getAddress(), await mockTokenB.getAddress(), amountIn);
            expect(result[0]).to.equal("DEX2");
            expect(result[1]).to.equal((amountIn * BigInt(11)) / BigInt(10));
        });
    });

    // Note: Native AVAX swap tests are omitted from the local Hardhat suite
    // because the DexRouter uses the hardcoded mainnet WAVAX address (0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7).
    // These flows are validated via integration tests on Fuji and mainnet instead.
});
