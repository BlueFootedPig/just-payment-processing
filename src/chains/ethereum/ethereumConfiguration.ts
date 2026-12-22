import { EthereumNetwork, EthereumPaymentAsset, EthereumStablecoin } from '../../types/payment';

export const ETHEREUM_NETWORKS = {
    mainnet: { chainId: 1, label: 'Ethereum Mainnet', rpcUrl: 'https://ethereum-rpc.publicnode.com' },
    sepolia: { chainId: 11155111, label: 'Ethereum Sepolia Testnet', rpcUrl: 'https://ethereum-sepolia-rpc.publicnode.com' }
} as const;

// Reviewed issuer identifiers. Network availability stays explicit; see docs/ACCEPTED_PAYMENTS.md.
export const ETHEREUM_STABLECOINS: Record<EthereumStablecoin, {
    name: string; decimals: number; fiatCurrency: 'USD' | 'EUR' | 'BRL' | 'JPY'; enabledByDefault: false;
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
    },
    USDT: {
        name: 'Tether USD', decimals: 6, fiatCurrency: 'USD', enabledByDefault: false,
        source: 'https://tether.to/en/supported-protocols/',
        contracts: { mainnet: '0xdAC17F958D2ee523a2206206994597C13D831ec7' }
    },
    EURC: {
        name: 'Euro Coin', decimals: 6, fiatCurrency: 'EUR', enabledByDefault: false,
        source: 'https://developers.circle.com/stablecoins/eurc-contract-addresses',
        contracts: { mainnet: '0x1aBaEA1f7C830bD89Acc67eC4af516284b1bC33c', sepolia: '0x08210F9170F89Ab7658F0B5E3fF39b0E03C594D4' }
    },
    EURQ: {
        name: 'Quantoz Euro', decimals: 6, fiatCurrency: 'EUR', enabledByDefault: false,
        source: 'https://www.quantoz.com/tokens', contracts: { mainnet: '0x8dF723295214Ea6f21026eeEb4382d475f146F9f' }
    },
    EURCV: {
        name: 'EUR CoinVertible', decimals: 18, fiatCurrency: 'EUR', enabledByDefault: false,
        source: 'https://www.sgforge.com/wp-content/uploads/2025/10/EURCV-White-Paper_iXBRL_202510.html',
        contracts: { mainnet: '0x5F7827FDeb7c20b443265Fc2F40845B715385Ff2' }
    },
    BRZ: {
        name: 'Brazilian Real', decimals: 18, fiatCurrency: 'BRL', enabledByDefault: false,
        source: 'https://transfero.com/brz-stablecoin', contracts: { mainnet: '0x01d33FD36ec67c6Ada32cf36b31e88EE190B1839' }
    },
    JPYC: {
        name: 'JPY Coin', decimals: 18, fiatCurrency: 'JPY', enabledByDefault: false,
        source: 'https://github.com/jpycoin', contracts: { mainnet: '0xE7C3D8C9a439feDe00D2600032D5dB0Be71C3c29' }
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
