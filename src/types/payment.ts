export type AlgorandNetwork = 'testnet' | 'mainnet';
export type SolanaNetwork = 'mainnet-beta' | 'devnet';
/** Augment this map in an extension to add a blockchain's typed payment result. */
export interface PaymentChainResultMap {
    algorand: AlgorandPaymentResult;
    solana: SolanaPaymentResult;
    polygon: PolygonPaymentResult;
    ethereum: EthereumPaymentResult;
}
export type PaymentChain = keyof PaymentChainResultMap;
export type EthereumNetwork = 'mainnet' | 'sepolia';
export type EthereumStablecoin = 'USDC' | 'USDT' | 'USDS' | 'EURC' | 'EURQ' | 'EURCV' | 'BRZ' | 'JPYC';
export type EvmWalletType = 'metamask' | 'coinbase' | 'rabby' | 'injected';

export interface EthereumPaymentAsset {
    contract: string;
    symbol: EthereumStablecoin | (string & {});
    /** Explicit merchant opt-in for an identifier outside the issuer default catalog. */
    custom?: true;
    amount: string;
    decimals: number;
    name?: string;
}

export interface EthereumCheckoutConfig {
    merchantWalletAddress: string;
    assets: EthereumPaymentAsset[];
    network?: EthereumNetwork;
    /** Public browser-accessible Ethereum RPC; never include secret credentials. */
    rpcUrl?: string;
    /** Optional provider from the host's own connection integration. */
    walletProvider?: EvmWalletProvider;
    /** Allowed wallets, in default preference order. Empty disables this chain. */
    wallets?: EvmWalletType[];
}

export interface EthereumPaymentResult {
    chain: 'ethereum';
    network: EthereumNetwork;
    transaction: { chain: 'ethereum'; network: EthereumNetwork; id: string; label: string; logIndex: number };
    asset: { chain: 'ethereum'; network: EthereumNetwork; id: string; symbol: string; name: string; amount: string; decimals: number };
    receipt: string;
}
export type PolygonNetwork = 'mainnet' | 'amoy';
export type PolygonStablecoin = 'USDC' | 'USDT' | 'EURQ' | 'DAI' | 'BRZ' | 'JPYC';

export interface EvmWalletProvider {
    request(args: { method: string; params?: unknown[] }): Promise<unknown>;
}

export interface PolygonPaymentAsset {
    contract: string;
    symbol: PolygonStablecoin | (string & {});
    custom?: true;
    amount: string;
    decimals: number;
    name?: string;
}

export interface PolygonCheckoutConfig {
    merchantWalletAddress: string;
    assets: PolygonPaymentAsset[];
    network?: PolygonNetwork;
    /** Public, browser-accessible RPC URL. Do not embed secret API keys. */
    rpcUrl?: string;
    /** Defaults to window.ethereum. Can be a merchant's WalletConnect provider. */
    walletProvider?: EvmWalletProvider;
    wallets?: EvmWalletType[];
}

export interface PolygonPaymentResult {
    chain: 'polygon';
    network: PolygonNetwork;
    transaction: { chain: 'polygon'; network: PolygonNetwork; id: string; label: string; logIndex: number };
    asset: { chain: 'polygon'; network: PolygonNetwork; id: string; symbol: string; name: string; amount: string; decimals: number };
    receipt: string;
}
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

export type SolanaStablecoin = 'USDC' | 'USDT' | 'EURC' | 'EURCV' | 'BRZ';
export interface SolanaPaymentAsset {
    /** Canonical mainnet mint, or a merchant-provided test mint when network is devnet. */
    mint: string;
    symbol: SolanaStablecoin | (string & {});
    custom?: true;
    amount: string;
    decimals: number;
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
    symbol: string;
    name: string;
    amount: string;
    decimals: number;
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

export type PaymentResult = PaymentChainResultMap[PaymentChain];
