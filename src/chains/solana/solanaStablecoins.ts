import type { SolanaNetwork, SolanaPaymentAsset, SolanaStablecoin } from '../../types/payment';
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
    },
    EURC: {
        symbol: 'EURC', name: 'Euro Coin', fiatCurrency: 'EUR', issuer: 'Circle', canonical: true, enabledByDefault: false,
        decimals: 6, mints: { 'mainnet-beta': 'HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr', devnet: 'HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr' },
        source: 'https://developers.circle.com/stablecoins/eurc-contract-addresses'
    },
    EURCV: {
        symbol: 'EURCV', name: 'EUR CoinVertible', fiatCurrency: 'EUR', issuer: 'Societe Generale-FORGE', canonical: true, enabledByDefault: false,
        decimals: 2, mints: { 'mainnet-beta': 'DghpMkatCiUsofbTmid3M3kAbDTPqDwKiYHnudXeGG52' },
        source: 'https://www.sgforge.com/wp-content/uploads/2025/10/EURCV-White-Paper_iXBRL_202510.html'
    },
    BRZ: {
        symbol: 'BRZ', name: 'Brazilian Real', fiatCurrency: 'BRL', issuer: 'Transfero', canonical: true, enabledByDefault: false,
        decimals: 6, mints: { 'mainnet-beta': 'BRZbFNQDcWLfcdHmAkqEVnLHCAWKTRf6eHyEaWdZp3JN' },
        source: 'https://transfero.com/brz-stablecoin'
    }
} as const;

export function createSolanaStablecoinPayment(
    symbol: SolanaStablecoin,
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
