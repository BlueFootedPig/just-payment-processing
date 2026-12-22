import { SolanaNetwork, SolanaPaymentAsset } from '../types/payment';
import { SOLANA_STABLECOINS } from '../config/stablecoins';

type SolanaIssuerToken = typeof SOLANA_STABLECOINS[keyof typeof SOLANA_STABLECOINS];
const MAINNET_TOKEN_REGISTRY = new Map<string, SolanaIssuerToken>(Object.values(SOLANA_STABLECOINS).map(token => [token.mints['mainnet-beta'], token]));
const DEVNET_TOKEN_REGISTRY = new Map(Object.values(SOLANA_STABLECOINS).flatMap(token => {
    const mint = (token.mints as Partial<Record<SolanaNetwork, string>>).devnet;
    return mint ? [[mint, token] as const] : [];
}));
const MAINNET_MINTS = new Set<string>(MAINNET_TOKEN_REGISTRY.keys());
export function resolveSolanaAsset(asset: SolanaPaymentAsset, network: SolanaNetwork): SolanaPaymentAsset | null {
    if (!['mainnet-beta', 'devnet'].includes(network)) return null;
    if (!isValidAmount(asset.amount, asset.decimals) || !isValidSolanaAddress(asset.mint)) return null;

    if (asset.custom === true) return { ...asset, name: asset.name || asset.symbol };

    if (network === 'mainnet-beta') {
        const canonical = MAINNET_TOKEN_REGISTRY.get(asset.mint);
        return canonical && canonical.symbol === asset.symbol && canonical.decimals === asset.decimals
            ? { ...asset, name: canonical.name }
            : null;
    }

    const testToken = DEVNET_TOKEN_REGISTRY.get(asset.mint);
    if (testToken) {
        return asset.symbol === testToken.symbol && asset.decimals === testToken.decimals ? { ...asset, name: testToken.name } : null;
    }

    // Mainnet issuer mints are never accepted on Devnet. Other Devnet mints are
    // merchant-supplied test assets and have no real-world stablecoin value.
    if (MAINNET_MINTS.has(asset.mint)) return null;
    return { ...asset, name: asset.name || asset.symbol };
}

export function isValidAmount(value: string, decimals = 6): boolean {
    if (typeof value !== 'string' || !Number.isInteger(decimals) || decimals < 0 || decimals > 18 || !/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) return false;
    const [whole, fraction = ''] = value.split('.');
    if (fraction.length > decimals) return false;
    const atomic = BigInt(whole + fraction.padEnd(decimals, '0'));
    return atomic > BigInt(0) && atomic < BigInt(2) ** BigInt(64);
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
