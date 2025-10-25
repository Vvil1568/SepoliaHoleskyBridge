import { ethers } from "hardhat";

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("Развертывание контрактов с аккаунта:", deployer.address);

    const tokenFactory = await ethers.getContractFactory("VviToken");
    const token = await tokenFactory.deploy(deployer.address);
    await token.waitForDeployment();
    const tokenAddress = await token.getAddress();
    console.log(`Контракт VviToken развернут по адресу: ${tokenAddress}`);

    const bridgeFactory = await ethers.getContractFactory("Bridge");

    const bridge = await bridgeFactory.deploy(tokenAddress, deployer.address);
    await bridge.waitForDeployment();
    const bridgeAddress = await bridge.getAddress();
    console.log(`Контракт Bridge развернут по адресу: ${bridgeAddress}`);

    console.log("Передача прав владения токеном контракту моста...");
    const tx = await token.transferOwnership(bridgeAddress);
    await tx.wait();
    console.log(`Права успешно переданы!`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});