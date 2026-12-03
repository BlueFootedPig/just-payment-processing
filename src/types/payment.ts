export type AlgorandNetwork = 'testnet' | 'mainnet';
export type SolanaNetwork = 'mainnet-beta' | 'devnet';
export type PaymentChain = 'algorand' | 'solana';
export type PaymentMode = 'payment' | 'donation';

export type AlgorandWalletType = 'pera' | 'exodus';

export type PaymentReceiptValue = string | number | boolean | null | PaymentReceiptValue[] | {
    [key: string]: PaymentReceiptValue;
};

export type PaymentReceipt = string | {
    [key: string]: PaymentReceiptValue;
};

export interface AcceptedAlgorandAsset {
    symbol: string;
    amount: number | string;
    assetIds: Partial<Record<AlgorandNetwork, number>>;
    decimals?: number;
    name?: string;
}

export interface LegacyAcceptedAsset {
    assetId: number;
    cost: number;
    decimals?: number;
    name?: string;
    symbol?: string;
}

export type PaymentAsset = AcceptedAlgorandAsset | LegacyAcceptedAsset;

export interface ResolvedPaymentAsset {
    key: string;
    assetId: number;
    symbol: string;
    amount: number | string;
    decimals: number;
    name: string;
}

export interface SolanaPaymentAsset {
    /** Canonical mainnet mint, or a merchant-provided test mint when network is devnet. */
    mint: string;
    symbol: 'USDC' | 'USDT';
    amount: string;
    decimals: 6;
    name?: string;
}

export interface SolanaCheckoutConfig {
    merchantWalletAddress: string;
    assets: SolanaPaymentAsset[];
    network?: SolanaNetwork;
    rpcUrl?: string;
}

export interface PaymentTransaction {
    chain: 'algorand';
    network: AlgorandNetwork;
    id: string;
    label: string;
}

export interface SolanaPaymentTransaction {
    chain: 'solana';
    network: SolanaNetwork;
    id: string;
    label: string;
}

export interface PaymentAssetResult {
    chain: 'algorand';
    network: AlgorandNetwork;
    id: number;
    symbol: string;
    name: string;
    amount: number | string;
    decimals: number;
}

export interface SolanaPaymentAssetResult {
    chain: 'solana';
    network: SolanaNetwork;
    id: string;
    symbol: 'USDC' | 'USDT';
    name: string;
    amount: string;
    decimals: 6;
}

export interface AlgorandPaymentResult {
    chain: 'algorand';
    transaction: PaymentTransaction;
    asset: PaymentAssetResult;
    network: AlgorandNetwork;
    receipt: string;
}

export interface SolanaPaymentResult {
    chain: 'solana';
    transaction: SolanaPaymentTransaction;
    asset: SolanaPaymentAssetResult;
    network: SolanaNetwork;
    receipt: string;
}

export type PaymentResult = AlgorandPaymentResult | SolanaPaymentResult;
