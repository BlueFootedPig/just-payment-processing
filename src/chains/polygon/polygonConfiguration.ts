import { PolygonNetwork, PolygonPaymentAsset, PolygonStablecoin } from '../../types/payment';

export const POLYGON_NETWORKS = {
    mainnet: { chainId: 137, label: 'Polygon PoS Mainnet', rpcUrl: 'https://polygon.drpc.org' },
    amoy: { chainId: 80002, label: 'Polygon Amoy Testnet', rpcUrl: 'https://polygon-amoy.drpc.org' }
} as const;

// Reviewed identifiers. Only native issuer deployments enter automatic peg defaults.
// Omnichain/bridged entries remain explicit merchant opt-ins.
export const POLYGON_STABLECOINS: Record<PolygonStablecoin, {
    name: string; decimals: number; fiatCurrency: 'USD' | 'EUR' | 'BRL' | 'JPY';
    classification: 'native' | 'omnichain' | 'pos-bridged';
    enabledByDefault: false; source: string;
    contracts: Partial<Record<PolygonNetwork, string>>;
}> = {
    USDC: {
        name: 'USD Coin', decimals: 6, fiatCurrency: 'USD', classification: 'native', enabledByDefault: false,
        source: 'https://developers.circle.com/stablecoins/usdc-contract-addresses',
        contracts: { mainnet: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', amoy: '0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582' }
    },
    USDT: {
        name: 'Tether USD (USDT0)', decimals: 6, fiatCurrency: 'USD', classification: 'omnichain', enabledByDefault: false,
        source: 'https://docs.usdt0.to/technical-documentation/deployments',
        contracts: { mainnet: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F' }
    },
    EURQ: {
        name: 'Quantoz Euro', decimals: 6, fiatCurrency: 'EUR', classification: 'native', enabledByDefault: false,
        source: 'https://www.quantoz.com/tokens/',
        contracts: { mainnet: '0xd571edb2ef29df10fcd6200fd6d0ed2389983db3' }
    },
    DAI: {
        name: 'Dai (Polygon PoS bridged)', decimals: 18, fiatCurrency: 'USD', classification: 'pos-bridged', enabledByDefault: false,
        source: 'https://docs.polygon.technology/pos/reference/mapped-tokens',
        contracts: { mainnet: '0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063' }
    },
    BRZ: {
        name: 'Brazilian Real', decimals: 18, fiatCurrency: 'BRL', classification: 'native', enabledByDefault: false,
        source: 'https://transfero.com/brz-stablecoin', contracts: { mainnet: '0x4eD141110F6EeeAbA9A1df36d8c26f684d2475Dc' }
    },
    JPYC: {
        name: 'JPY Coin', decimals: 18, fiatCurrency: 'JPY', classification: 'native', enabledByDefault: false,
        source: 'https://github.com/jpycoin', contracts: { mainnet: '0xE7C3D8C9a439feDe00D2600032D5dB0Be71C3c29' }
    }
};

export function createPolygonStablecoinPayment(symbol: PolygonStablecoin, amount: string,
    network: PolygonNetwork = 'mainnet', testContract?: string): PolygonPaymentAsset {
    const token = POLYGON_STABLECOINS[symbol];
    const contract = network === 'amoy' && testContract ? testContract : token.contracts[network];
    if (!contract) throw new Error(`No published ${symbol} contract for ${network}. Supply a test contract for Amoy.`);
    return { symbol, amount, contract, decimals: token.decimals, name: token.name };
}
