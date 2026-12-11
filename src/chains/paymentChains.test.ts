import { describe, expect, test, vi } from 'vitest';
import type { InitOptions } from '../core/JustPaymentClient';
import type { PaymentChainDefinition, PaymentRoute } from '../core/PaymentChainDefinition';
import { createPolygonStablecoinPayment } from '../config/polygon';
import { createEthereumStablecoinPayment } from '../config/ethereum';
import { createSolanaStablecoinPayment } from '../config/stablecoins';
import { AlgorandPaymentChain } from './algorand/AlgorandPaymentChain';
import { SolanaPaymentChain } from './solana/SolanaPaymentChain';
import { PolygonPaymentChain } from './polygon/PolygonPaymentChain';
import { EthereumPaymentChain } from './ethereum/EthereumPaymentChain';

const definitions: PaymentChainDefinition[] = [new AlgorandPaymentChain(), new SolanaPaymentChain(), new PolygonPaymentChain(), new EthereumPaymentChain()];
const checkout: InitOptions = {
    merchantWalletAddress: 'ALGORAND_RECEIVER', network: 'testnet', rememberWallet: false,
    assets: [{ symbol: 'USDC', amount: '2', decimals: 6, assetIds: { testnet: 10458941 } }],
    solana: { network: 'devnet', merchantWalletAddress: 'SOLANA_RECEIVER', assets: [createSolanaStablecoinPayment('USDC', '3', 'devnet')] },
    polygon: { network: 'amoy', merchantWalletAddress: '0x1111111111111111111111111111111111111111', assets: [createPolygonStablecoinPayment('USDC', '4', 'amoy')] },
    ethereum: { network: 'sepolia', merchantWalletAddress: '0x2222222222222222222222222222222222222222', assets: [createEthereumStablecoinPayment('USDC', '5', 'sepolia')] }
};

function selectPaymentRoute(route: PaymentRoute) { return { route: route.id, asset: route.assets[0].id, wallet: route.wallets[0].id }; }

describe('blockchain configuration boundary', () => {
    test.each(definitions)('$displayName owns its explorer network and transaction identifier', chain => {
        const route = chain.getConfiguredPaymentRoutes(checkout)[0];
        const url = chain.getTransactionExplorerUrl?.(route.network, 'TX/id?extra');
        expect(url).toContain('TX%2Fid%3Fextra');
        expect(chain.getTransactionExplorerUrl?.('unknown-network', 'TX')).toBeUndefined();
    });
    test.each(definitions)('$displayName exposes only merchant-configured payment routes', chain => {
        const routes = chain.getConfiguredPaymentRoutes(checkout);
        expect(routes).toHaveLength(1);
        expect(routes[0]).toMatchObject({ chain: chain.chainId, chainLabel: chain.displayName });
        expect(chain.getConfiguredPaymentRoutes({ merchantWalletAddress: '' })).toEqual([]);
        expect(chain.createPaymentConfiguration(checkout, routes[0], selectPaymentRoute(routes[0]))).toBeDefined();
    });

    test.each(definitions)('$displayName rejects stale assets, foreign routes and incompatible wallets', chain => {
        const route = chain.getConfiguredPaymentRoutes(checkout)[0];
        const selection = selectPaymentRoute(route);
        expect(() => chain.createPaymentConfiguration(checkout, route, { ...selection, asset: 'UNCONFIGURED' })).toThrow();
        expect(() => chain.createPaymentConfiguration(checkout, route, { ...selection, wallet: 'UNCONFIGURED' })).toThrow();
        expect(() => chain.createPaymentConfiguration(checkout, { ...route, chain: chain.chainId === 'algorand' ? 'solana' : 'algorand' }, selection)).toThrow();
        expect(() => chain.createPaymentConfiguration({ merchantWalletAddress: '' }, route, selection)).toThrow();
    });

    test('captures independent chain settings while retaining live EVM provider identity', () => {
        const provider = { request: vi.fn() };
        const original = { ...checkout,
            assets: [{ symbol: 'USDC', amount: '2', decimals: 6, assetIds: { testnet: 10458941 } }],
            polygon: { ...checkout.polygon!, assets: checkout.polygon!.assets.map(asset => ({ ...asset })),
                walletProvider: provider, wallets: ['rabby' as const] } };
        const snapshot = Object.assign({}, ...definitions.map(chain => chain.captureChainConfiguration(original))) as InitOptions;
        original.assets![0].amount = '99';
        original.polygon.assets[0].amount = '99';
        original.polygon.wallets.push('rabby');
        expect(snapshot.assets![0]).toMatchObject({ amount: '2' });
        expect(snapshot.polygon!.assets[0].amount).toBe('4');
        expect(snapshot.polygon!.wallets).toEqual(['rabby']);
        expect(snapshot.polygon!.walletProvider).toBe(provider);
    });

    test('EVM configuration binds the validated contract when an earlier duplicate is invalid', () => {
        const chain = new PolygonPaymentChain();
        const valid = createPolygonStablecoinPayment('USDC', '4', 'amoy');
        const configuration: InitOptions = { merchantWalletAddress: '', polygon: { ...checkout.polygon!, assets: [{ ...valid, decimals: 18 }, valid] } };
        const route = chain.getConfiguredPaymentRoutes(configuration)[0];
        expect(chain.createPaymentConfiguration(configuration, route, selectPaymentRoute(route)).assets).toEqual([expect.objectContaining({ decimals: 6, amount: '4' })]);
    });

    test('an empty wallet allowlist disables a chain even when a provider is supplied', () => {
        const chain = new EthereumPaymentChain();
        expect(chain.getConfiguredPaymentRoutes({ ...checkout, ethereum: { ...checkout.ethereum!, wallets: [], walletProvider: { request: vi.fn() } } })).toEqual([]);
    });
});
