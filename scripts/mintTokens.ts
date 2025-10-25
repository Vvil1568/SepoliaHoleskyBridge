import { ethers } from "hardhat";


const RECEIVER_ADDRESS = "0xbb957Dc1Dff49E8A7B6797f4A26eAb7BBA4241E0";

const SEPOLIA_BRIDGE_ADDRESS = "0x921ac227c876EEE0a3dDf6FF99627eC17fEaCf3e";

const MINT_AMOUNT = ethers.parseUnits("1000", 18);

async function main() {
    console.log(`Подключаемся к контракту моста по адресу: ${SEPOLIA_BRIDGE_ADDRESS}`);
    const bridge = await ethers.getContractAt("Bridge", SEPOLIA_BRIDGE_ADDRESS);

    console.log(`Выпускаем ${ethers.formatEther(MINT_AMOUNT)} VviToken на адрес ${RECEIVER_ADDRESS}...`);

    const tx = await bridge.redeem(RECEIVER_ADDRESS, MINT_AMOUNT, 99999);

    console.log(`Транзакция отправлена, хэш: ${tx.hash}`);
    await tx.wait();

    console.log("Токены успешно выпущены!");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});