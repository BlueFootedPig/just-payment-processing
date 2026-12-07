import { ETHEREUM_STABLECOINS } from '../config/ethereum';
import { EthereumNetwork, EthereumPaymentAsset, EthereumPaymentResult } from '../types/payment';
import { evmAtomicAmount, isEvmAddress } from './evmPayment';

export function resolveEthereumAssets(assets: EthereumPaymentAsset[], network: EthereumNetwork): EthereumPaymentAsset[] {
    if (network !== 'mainnet' && network !== 'sepolia') return [];
    const seen = new Set<string>();
    return assets.flatMap(asset => {
        const token = ETHEREUM_STABLECOINS[asset.symbol];
        if (!token || !isEvmAddress(asset.contract) || asset.decimals !== token.decimals) return [];
        const key = asset.contract.toLowerCase();
        if (seen.has(key)) return [];
        if (network === 'mainnet' && key !== token.contracts.mainnet?.toLowerCase()) return [];
        if (network === 'sepolia' && Object.values(ETHEREUM_STABLECOINS).some(t => t.contracts.mainnet?.toLowerCase() === key)) return [];
        try { evmAtomicAmount(asset.amount, asset.decimals); } catch { return []; }
        seen.add(key);
        return [{ ...asset, name: network === 'sepolia' ? `${token.name} (test)` : token.name }];
    });
}

export function createEthereumPaymentResult(hash: string, network: EthereumNetwork, asset: EthereumPaymentAsset,
    receipt: string, logIndex: number): EthereumPaymentResult {
    return { chain: 'ethereum', network,
        transaction: { chain: 'ethereum', network, id: hash, label: 'Ethereum transaction hash', logIndex },
        asset: { chain: 'ethereum', network, id: asset.contract, symbol: asset.symbol, name: asset.name || asset.symbol, amount: asset.amount, decimals: asset.decimals },
        receipt };
}
