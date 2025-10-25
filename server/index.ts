import { ethers } from "ethers";
import * as dotenv from "dotenv";
import BridgeABI from "./Bridge.json";
import { Bridge } from "../typechain-types";

dotenv.config();

const SEPOLIA_RPC_URL = process.env.SEPOLIA_RPC_URL!;
const SEPOLIA_RPC_URL_WSS = process.env.SEPOLIA_RPC_URL_WSS!;
const HOLESKY_RPC_URL = process.env.HOLESKY_RPC_URL!;
const BRIDGE_OPERATOR_PRIVATE_KEY = process.env.BRIDGE_OPERATOR_PRIVATE_KEY!;

const SEPOLIA_BRIDGE_ADDRESS = "0x921ac227c876EEE0a3dDf6FF99627eC17fEaCf3e";
const HOLESKY_BRIDGE_ADDRESS = "0x57F1c8f2241253353Bc50edb0c4b0bcD85090dCC";

if (!SEPOLIA_RPC_URL || !HOLESKY_RPC_URL || !BRIDGE_OPERATOR_PRIVATE_KEY) {
    throw new Error("Необходимо задать все переменные окружения в .env файле!");
}

async function main() {
    const sepoliaProvider = new ethers.WebSocketProvider(SEPOLIA_RPC_URL_WSS);
    const bridgeA = new ethers.Contract(
        SEPOLIA_BRIDGE_ADDRESS,
        BridgeABI.abi,
        sepoliaProvider
    );

    const bnbProvider = new ethers.JsonRpcProvider(HOLESKY_RPC_URL);
    const operatorWallet = new ethers.Wallet(BRIDGE_OPERATOR_PRIVATE_KEY, bnbProvider);
    const bridgeB = new ethers.Contract(
        HOLESKY_BRIDGE_ADDRESS,
        BridgeABI.abi,
        operatorWallet
    );

    console.log("Сервер-мост запущен.");
    console.log(`Слушаем события 'Deposit' на контракте ${SEPOLIA_BRIDGE_ADDRESS} в сети Sepolia...`);

    bridgeA.on("Deposit", async (from, amount, nonce) => {
        console.log("----------- НОВОЕ СОБЫТИЕ -----------");
        console.log(`Получено событие Deposit:`);
        console.log(`  От: ${from}`);
        console.log(`  Сумма: ${ethers.formatEther(amount)} токенов`);
        console.log(`  Nonce: ${nonce.toString()}`);

        try {
            const isProcessed = await bridgeB.processedNonces(nonce);
            if (isProcessed) {
                console.log(`Nonce ${nonce.toString()} уже был обработан. Пропускаем.`);
                return;
            }

            console.log(`Отправляем транзакцию redeem в сеть BNB Holesky...`);

            const tx = await bridgeB.redeem(from, amount, nonce);

            console.log(`Транзакция отправлена! Хэш: ${tx.hash}`);
            console.log("Ожидаем подтверждения...");

            await tx.wait();

            console.log("Транзакция подтверждена! Токены успешно выпущены в сети Holesky.");
            console.log("---------------------------------\n");

        } catch (error) {
            console.error("Произошла ошибка при обработке события Deposit:", error);
        }
    });
}

main().catch((error) => {
    console.error("Критическая ошибка в работе сервера:", error);
    process.exitCode = 1;
});