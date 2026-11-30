import { AcceptedAlgorandAsset, SolanaPaymentAsset } from '../types/payment';

export interface StablecoinMetadata {
    symbol: string;
    name: string;
    fiatCurrency: 'USD' | 'EUR';
    issuer: string;
    canonical: true;
    enabledByDefault: boolean;
    source: string;
}

export const ALGORAND_STABLECOINS: Record<'USDC' | 'EURQ', {
    metadata: StablecoinMetadata;
    decimals: 6;
    assetIds: { testnet?: number; mainnet?: number };
}> = {
    USDC: {
        metadata: {
            symbol: 'USDC',
            name: 'USD Coin',
            fiatCurrency: 'USD',
            issuer: 'Circle',
            canonical: true,
            enabledByDefault: true,
            source: 'https://www.circle.com/multi-chain-usdc/algorand'
        },
        decimals: 6,
        assetIds: { testnet: 10458941, mainnet: 31566704 }
    },
    EURQ: {
        metadata: {
            symbol: 'EURQ',
            name: 'Quantoz Euro',
            fiatCurrency: 'EUR',
            issuer: 'Quantoz Payments',
            canonical: true,
            enabledByDefault: false,
            source: 'https://www.quantoz.com/tokens/'
        },
        decimals: 6,
        assetIds: { mainnet: 2768422954 }
    }
};

export const SOLANA_STABLECOINS = {
    USDC: {
        symbol: 'USDC',
        name: 'USD Coin',
        fiatCurrency: 'USD',
        issuer: 'Circle',
        canonical: true,
        enabledByDefault: false,
        decimals: 6,
        mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        source: 'https://www.circle.com/multi-chain-usdc/solana'
    },
    USDT: {
        symbol: 'USDT',
        name: 'Tether USD',
        fiatCurrency: 'USD',
        issuer: 'Tether',
        canonical: true,
        enabledByDefault: false,
        decimals: 6,
        mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
        source: 'https://tether.to/en/supported-protocols/'
    }
} as const;

export function createAlgorandStablecoinPayment(
    symbol: 'USDC' | 'EURQ',
    amount: string
): AcceptedAlgorandAsset {
    const token = ALGORAND_STABLECOINS[symbol];
    return {
        symbol,
        name: token.metadata.name,
        amount,
        decimals: token.decimals,
        assetIds: token.assetIds
    };
}

export function createSolanaStablecoinPayment(
    symbol: 'USDC' | 'USDT',
    amount: string
): SolanaPaymentAsset {
    const token = SOLANA_STABLECOINS[symbol];
    return {
        symbol: token.symbol,
        name: token.name,
        amount,
        decimals: token.decimals,
        mint: token.mint
    };
}
