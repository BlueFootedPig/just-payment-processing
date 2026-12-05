import { AcceptedAlgorandAsset, AlgorandNetwork, SolanaNetwork, SolanaPaymentAsset } from '../types/payment';

export interface StablecoinMetadata {
    symbol: string;
    name: string;
    fiatCurrency: 'USD' | 'EUR';
    issuer: string;
    canonical: true;
    enabledByDefault: boolean;
    source: string;
}

export const ALGORAND_STABLECOINS: Record<'USDC' | 'EURQ' | 'USDQ', {
    metadata: StablecoinMetadata;
    decimals: 6;
    assetIds: Partial<Record<AlgorandNetwork, number>>;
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
    },
    USDQ: {
        metadata: {
            symbol: 'USDQ',
            name: 'Quantoz USDQ',
            fiatCurrency: 'USD',
            issuer: 'Quantoz Payments',
            canonical: true,
            enabledByDefault: false,
            source: 'https://www.quantoz.com/tokens/'
        },
        decimals: 6,
        assetIds: { mainnet: 2768603795 }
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
        mints: {
            'mainnet-beta': 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
            devnet: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'
        },
        source: 'https://developers.circle.com/stablecoins/usdc-contract-addresses'
    },
    USDT: {
        symbol: 'USDT',
        name: 'Tether USD',
        fiatCurrency: 'USD',
        issuer: 'Tether',
        canonical: true,
        enabledByDefault: false,
        decimals: 6,
        mints: {
            'mainnet-beta': 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'
        },
        source: 'https://tether.to/en/supported-protocols/'
    }
} as const;

export function createAlgorandStablecoinPayment(
    symbol: 'USDC' | 'EURQ' | 'USDQ',
    amount: string,
    assetIds: Partial<Record<AlgorandNetwork, number>> = {}
): AcceptedAlgorandAsset {
    const token = ALGORAND_STABLECOINS[symbol];
    return {
        symbol,
        name: token.metadata.name,
        amount,
        decimals: token.decimals,
        assetIds: { ...token.assetIds, ...assetIds }
    };
}

export function createSolanaStablecoinPayment(
    symbol: 'USDC' | 'USDT',
    amount: string,
    network: SolanaNetwork = 'mainnet-beta',
    testMint?: string
): SolanaPaymentAsset {
    const token = SOLANA_STABLECOINS[symbol];
    const mints = token.mints as Partial<Record<SolanaNetwork, string>>;
    const mint = mints[network] || (network === 'devnet' ? testMint : undefined);
    if (!mint) {
        throw new Error('No canonical ' + symbol + ' mint is configured for ' + network + '. Supply a merchant-controlled test mint for devnet.');
    }
    return {
        symbol: token.symbol,
        name: token.name,
        amount,
        decimals: token.decimals,
        mint
    };
}
