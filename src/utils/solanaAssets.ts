import { SolanaNetwork, SolanaPaymentAsset } from '../types/payment';
import { SOLANA_STABLECOINS } from '../config/stablecoins';

const MAINNET_TOKEN_REGISTRY: Record<string, { symbol: 'USDC' | 'USDT'; name: string }> = {
    [SOLANA_STABLECOINS.USDC.mints['mainnet-beta']]: { symbol: 'USDC', name: SOLANA_STABLECOINS.USDC.name },
    [SOLANA_STABLECOINS.USDT.mints['mainnet-beta']]: { symbol: 'USDT', name: SOLANA_STABLECOINS.USDT.name }
};
const DEVNET_USDC_MINT = SOLANA_STABLECOINS.USDC.mints.devnet;
const MAINNET_MINTS = new Set(Object.keys(MAINNET_TOKEN_REGISTRY));
export function resolveSolanaAsset(asset: SolanaPaymentAsset, network: SolanaNetwork): SolanaPaymentAsset | null {
    if (!['mainnet-beta', 'devnet'].includes(network) || !['USDC', 'USDT'].includes(asset.symbol)) return null;
    if (asset.decimals !== 6 || !isValidAmount(asset.amount) || !isValidSolanaAddress(asset.mint)) return null;

    if (network === 'mainnet-beta') {
        const canonical = MAINNET_TOKEN_REGISTRY[asset.mint];
        return canonical && canonical.symbol === asset.symbol
            ? { ...asset, name: canonical.name }
            : null;
    }

    if (asset.mint === DEVNET_USDC_MINT && asset.symbol === 'USDC') {
        return { ...asset, name: SOLANA_STABLECOINS.USDC.name };
    }

    // Mainnet issuer mints are never accepted on Devnet. Other Devnet mints are
    // merchant-supplied test assets and have no real-world stablecoin value.
    if (MAINNET_MINTS.has(asset.mint)) return null;
    return { ...asset, name: asset.name || asset.symbol };
}

export function isValidAmount(value: string): boolean {
    return /^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/.test(value) && /[1-9]/.test(value.replace('.', ''));
}

export function isValidSolanaAddress(address: string): boolean {
    try {
        return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address) && decodeBase58(address).length === 32;
    } catch {
        return false;
    }
}

export function decodeBase58(value: string): Uint8Array {
    const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const bytes = [0];
    for (const character of value) {
        const digit = alphabet.indexOf(character);
        if (digit < 0) throw new Error('Invalid base58 address.');
        let carry = digit;
        for (let index = 0; index < bytes.length; index++) {
            carry += bytes[index] * 58;
            bytes[index] = carry & 255;
            carry >>= 8;
        }
        while (carry > 0) {
            bytes.push(carry & 255);
            carry >>= 8;
        }
    }
    const leadingZeroes = (value.match(/^1*/) || [''])[0].length;
    const significant = bytes.length === 1 && bytes[0] === 0 ? [] : bytes.reverse();
    return new Uint8Array(Array(leadingZeroes).fill(0).concat(significant));
}
