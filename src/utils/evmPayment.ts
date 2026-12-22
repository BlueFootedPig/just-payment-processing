import { POLYGON_STABLECOINS } from '../config/polygon';
import { PolygonNetwork, PolygonPaymentAsset, PolygonPaymentResult } from '../types/payment';

export const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
export function isEvmAddress(value: string): boolean {
    return /^0x[0-9a-fA-F]{40}$/.test(value) && !/^0x0{40}$/i.test(value);
}
export function evmAtomicAmount(value: string, decimals: number): bigint {
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18 || !/^(0|[1-9]\d*)(\.\d+)?$/.test(value)) throw new Error('Invalid token amount.');
    const [whole, fraction = ''] = value.split('.');
    if (fraction.length > decimals) throw new Error(`Use at most ${decimals} decimal places.`);
    const amount = BigInt(whole + fraction.padEnd(decimals, '0'));
    if (amount <= BigInt(0) || amount >= BigInt(2) ** BigInt(256)) throw new Error('Amount is outside the token range.');
    return amount;
}
export function encodeErc20Transfer(recipient: string, amount: bigint): string {
    if (!isEvmAddress(recipient)) throw new Error('Invalid EVM recipient address.');
    return '0xa9059cbb' + recipient.slice(2).toLowerCase().padStart(64, '0') + amount.toString(16).padStart(64, '0');
}
export function resolvePolygonAssets(assets: PolygonPaymentAsset[], network: PolygonNetwork): PolygonPaymentAsset[] {
    if (network !== 'mainnet' && network !== 'amoy') return [];
    const seen = new Set<string>();
    return assets.flatMap(asset => {
        const token = Object.prototype.hasOwnProperty.call(POLYGON_STABLECOINS, asset.symbol) ? POLYGON_STABLECOINS[asset.symbol as keyof typeof POLYGON_STABLECOINS] : undefined;
        if (asset.custom === true) {
            if (!isEvmAddress(asset.contract)) return [];
            const customKey = asset.contract.toLowerCase();
            if (seen.has(customKey)) return [];
            try { evmAtomicAmount(asset.amount, asset.decimals); } catch { return []; }
            seen.add(customKey);
            return [{ ...asset, name: asset.name || asset.symbol }];
        }
        if (!token || !isEvmAddress(asset.contract) || asset.decimals !== token.decimals) return [];
        const key = asset.contract.toLowerCase();
        if (seen.has(key)) return [];
        if (network === 'mainnet' && key !== token.contracts.mainnet?.toLowerCase()) return [];
        if (network === 'amoy' && Object.values(POLYGON_STABLECOINS).some(t => t.contracts.mainnet?.toLowerCase() === key)) return [];
        try { evmAtomicAmount(asset.amount, asset.decimals); } catch { return []; }
        seen.add(key);
        return [{ ...asset, name: network === 'amoy' ? `${token.name} (test)` : token.name }];
    });
}

export interface EvmLog { address: string; topics: string[]; data: string; logIndex: string; removed?: boolean }
export interface EvmTransaction { hash: string; from: string; to: string; input: string; value: string; blockHash: string; blockNumber: string }
export interface EvmReceipt { transactionHash: string; status: string; blockHash: string; blockNumber: string; logs: EvmLog[] }
export interface EvmPaymentAsset { contract: string; symbol: string; amount: string; decimals: number; name?: string }
export interface ExpectedEvmPayment { hash: string; from: string; recipient: string; asset: EvmPaymentAsset; data: string }

export function matchingTransferLog(receipt: EvmReceipt, tx: EvmTransaction, expected: ExpectedEvmPayment): EvmLog | undefined {
    const equal = (a: string, b: string) => a?.toLowerCase() === b?.toLowerCase();
    if (receipt.status !== '0x1' || !equal(receipt.transactionHash, expected.hash) || !equal(tx.hash, expected.hash)
        || !equal(tx.from, expected.from) || !equal(tx.to, expected.asset.contract)
        || !equal(tx.input, expected.data) || BigInt(tx.value) !== BigInt(0)
        || !equal(receipt.blockHash, tx.blockHash) || receipt.blockNumber !== tx.blockNumber) return undefined;
    const fromTopic = '0x' + expected.from.slice(2).toLowerCase().padStart(64, '0');
    const toTopic = '0x' + expected.recipient.slice(2).toLowerCase().padStart(64, '0');
    const matches = receipt.logs.filter(log => !log.removed && equal(log.address, expected.asset.contract)
        && log.topics.length === 3 && equal(log.topics[0], TRANSFER_TOPIC)
        && equal(log.topics[1], fromTopic) && equal(log.topics[2], toTopic)
        && /^0x[0-9a-f]{64}$/i.test(log.data)
        && BigInt(log.data) === evmAtomicAmount(expected.asset.amount, expected.asset.decimals));
    return matches.length === 1 ? matches[0] : undefined;
}

export function createPolygonPaymentResult(hash: string, network: PolygonNetwork, asset: PolygonPaymentAsset,
    receipt: string, logIndex: number): PolygonPaymentResult {
    return { chain: 'polygon', network,
        transaction: { chain: 'polygon', network, id: hash, label: 'Polygon transaction hash', logIndex },
        asset: { chain: 'polygon', network, id: asset.contract, symbol: asset.symbol, name: asset.name || asset.symbol, amount: asset.amount, decimals: asset.decimals },
        receipt };
}
