import { ethers } from "hardhat";
import { expect } from "chai";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { VviToken, Bridge } from "../typechain-types";

describe("Bridge", function () {
    let owner: HardhatEthersSigner;
    let user1: HardhatEthersSigner;
    let token: VviToken;
    let bridge: Bridge;

    const INITIAL_SUPPLY = ethers.parseUnits("1000", 18);

    beforeEach(async function () {
        [owner, user1] = await ethers.getSigners();

        const tokenFactory = await ethers.getContractFactory("VviToken");
        token = await tokenFactory.deploy(owner.address);
        await token.waitForDeployment();
        const tokenAddress = await token.getAddress();

        const bridgeFactory = await ethers.getContractFactory("Bridge");
        bridge = await bridgeFactory.deploy(tokenAddress, owner.address);
        await bridge.waitForDeployment();
        const bridgeAddress = await bridge.getAddress();

        await token.connect(owner).mint(user1.address, INITIAL_SUPPLY);

        await token.transferOwnership(bridgeAddress);
    });

    describe("Deployment", function () {
        it("Should set the right owner", async function () {
            expect(await bridge.owner()).to.equal(owner.address);
        });

        it("Should have the correct token address", async function () {
            expect(await bridge.token()).to.equal(await token.getAddress());
        });

        it("Bridge contract should be the owner of the token contract", async function () {
            expect(await token.owner()).to.equal(await bridge.getAddress());
        });
    });

    describe("deposit", function () {
        const DEPOSIT_AMOUNT = ethers.parseUnits("100", 18);

        it("Should burn user's tokens and emit a Deposit event", async function () {
            await token.connect(user1).approve(await bridge.getAddress(), DEPOSIT_AMOUNT);

            const initialTotalSupply = await token.totalSupply();
            const initialUserBalance = await token.balanceOf(user1.address);

            const depositTx = await bridge.connect(user1).deposit(DEPOSIT_AMOUNT);

            expect(await token.balanceOf(user1.address)).to.equal(initialUserBalance - DEPOSIT_AMOUNT);
            expect(await token.totalSupply()).to.equal(initialTotalSupply - DEPOSIT_AMOUNT);

            await expect(depositTx)
                .to.emit(bridge, "Deposit")
                .withArgs(user1.address, DEPOSIT_AMOUNT, 0);
        });

        it("Should fail if user did not approve tokens", async function () {
            const tx = bridge.connect(user1).deposit(DEPOSIT_AMOUNT);
            const bridgeAddress = await bridge.getAddress();

            await expect(tx).to.be.revertedWithCustomError(
                token,
                "ERC20InsufficientAllowance"
            ).withArgs(bridgeAddress, 0, DEPOSIT_AMOUNT);
        });

        it("Should fail if depositing zero tokens", async function () {
            await expect(bridge.connect(user1).deposit(0))
                .to.be.revertedWith("Bridge: amount must be greater than 0");
        });
    });

    describe("redeem", function () {
        const REDEEM_AMOUNT = ethers.parseUnits("200", 18);
        const NONCE = 123;

        it("Should mint tokens to the user and mark nonce as processed", async function () {
            const initialUserBalance = await token.balanceOf(user1.address);
            const initialTotalSupply = await token.totalSupply();

            const redeemTx = await bridge.connect(owner).redeem(user1.address, REDEEM_AMOUNT, NONCE);

            expect(await token.balanceOf(user1.address)).to.equal(initialUserBalance + REDEEM_AMOUNT);
            expect(await token.totalSupply()).to.equal(initialTotalSupply + REDEEM_AMOUNT);
            expect(await bridge.processedNonces(NONCE)).to.be.true;
            await expect(redeemTx)
                .to.emit(bridge, "Redeemed")
                .withArgs(user1.address, REDEEM_AMOUNT, NONCE);
        });

        it("Should fail if called by a non-owner", async function () {
            await expect(bridge.connect(user1).redeem(user1.address, REDEEM_AMOUNT, NONCE))
                .to.be.revertedWithCustomError(bridge, "OwnableUnauthorizedAccount");
        });

        it("Should fail if the same nonce is used twice", async function () {
            await bridge.connect(owner).redeem(user1.address, REDEEM_AMOUNT, NONCE);

            await expect(bridge.connect(owner).redeem(user1.address, REDEEM_AMOUNT, NONCE))
                .to.be.revertedWith("Bridge: transfer already processed");
        });
    });
});