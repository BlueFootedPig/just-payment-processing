import { EthereumNetwork, EthereumPaymentAsset, EthereumStablecoin } from '../types/payment';

export const ETHEREUM_NETWORKS = {
    mainnet: { chainId: 1, label: 'Ethereum Mainnet', rpcUrl: 'https://ethereum-rpc.publicnode.com' },
    sepolia: { chainId: 11155111, label: 'Ethereum Sepolia Testnet', rpcUrl: 'https://ethereum-sepolia-rpc.publicnode.com' }
} as const;

// Issuer identifiers checked December 5, 2026. Tokens are explicitly opt-in.
export const ETHEREUM_STABLECOINS: Record<EthereumStablecoin, {
    name: string; decimals: number; fiatCurrency: 'USD'; enabledByDefault: false;
    source: string; contracts: Partial<Record<EthereumNetwork, string>>;
}> = {
    USDC: {
        name: 'USD Coin', decimals: 6, fiatCurrency: 'USD', enabledByDefault: false,
        source: 'https://developers.circle.com/stablecoins/usdc-contract-addresses',
        contracts: {
            mainnet: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
            sepolia: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238'
        }
    },
    USDS: {
        name: 'Sky Dollar', decimals: 18, fiatCurrency: 'USD', enabledByDefault: false,
        source: 'https://chainlog.skyeco.com/api/mainnet/active.json',
        contracts: { mainnet: '0xdC035D45d973E3EC169d2276DDab16f1e407384F' }
    }
};

export function createEthereumStablecoinPayment(symbol: EthereumStablecoin, amount: string,
    network: EthereumNetwork = 'mainnet', testContract?: string): EthereumPaymentAsset {
    const token = ETHEREUM_STABLECOINS[symbol];
    if (!token || !(network in ETHEREUM_NETWORKS)) throw new Error('Unsupported Ethereum token or network.');
    const contract = network === 'sepolia' && testContract ? testContract : token.contracts[network];
    if (!contract) throw new Error(`No bundled ${symbol} contract for ${network}. Supply a Sepolia test contract.`);
    return { symbol, amount, contract, decimals: token.decimals, name: token.name };
}
