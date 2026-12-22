import type { AcceptedAlgorandAsset, AlgorandNetwork } from '../../types/payment';
import type { StablecoinMetadata } from '../../core/StablecoinMetadata';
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

