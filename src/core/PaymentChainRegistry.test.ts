import { expect, test, vi } from 'vitest';
import { PaymentChainRegistry } from './PaymentChainRegistry';
import type { InitOptions } from './JustPaymentClient';
import type { PaymentChainDefinition, PaymentRoute } from './PaymentChainDefinition';
import { AlgorandPaymentChain } from '../chains/algorand/AlgorandPaymentChain';
import { PolygonPaymentChain } from '../chains/polygon/PolygonPaymentChain';
import { SolanaPaymentChain } from '../chains/solana/SolanaPaymentChain';
import { createPolygonStablecoinPayment } from '../config/polygon';
import type { EvmWalletProvider } from '../types/payment';

test('registration rejects duplicate chains and remains isolated between clients', () => {
    const first = new PaymentChainRegistry().registerPaymentChain(new PolygonPaymentChain());
    const second = new PaymentChainRegistry();
    expect(first.getPaymentChain('polygon')).toBeInstanceOf(PolygonPaymentChain);
    expect(second.getPaymentChain('polygon')).toBeUndefined();
    expect(() => first.registerPaymentChain(new PolygonPaymentChain())).toThrow('already registered');
    expect(first.getPaymentChain('polygon')).toBeInstanceOf(PolygonPaymentChain);
});

test('an empty registry cannot invent payment routes from merchant configuration', () => {
    const checkout: InitOptions = { merchantWalletAddress: '', polygon: {
        merchantWalletAddress: '0x1111111111111111111111111111111111111111', network: 'amoy',
        assets: [createPolygonStablecoinPayment('USDC', '1', 'amoy')]
    } };
    expect(new PaymentChainRegistry().getConfiguredPaymentRoutes(checkout)).toEqual([]);
    const registry = new PaymentChainRegistry().registerPaymentChain(new PolygonPaymentChain());
    expect(registry.getConfiguredPaymentRoutes(checkout)).toHaveLength(1);
    expect(registry.getConfiguredPaymentRoutes({ merchantWalletAddress: '' })).toEqual([]);
});

test('captures public order data without serializing a circular live provider', () => {
    const provider: EvmWalletProvider & { connection?: unknown } = { request: vi.fn() };
    provider.connection = provider;
    const receipt = { invoiceNumber: 'ORIGINAL', items: [{ description: 'Original item' }] };
    const checkout: InitOptions = {
        merchantWalletAddress: 'ALGORECEIVER', network: 'testnet',
        assets: [{ symbol: 'USDC', amount: '1', assetIds: { testnet: 10458941 } }],
        branding: { merchantName: 'Original shop' }, theme: { preset: 'light' },
        receipt,
        onPaymentComplete: vi.fn(),
        polygon: { merchantWalletAddress: '0x1111111111111111111111111111111111111111', network: 'amoy',
            assets: [createPolygonStablecoinPayment('USDC', '2', 'amoy')], wallets: ['rabby'], walletProvider: provider }
    };
    const registry = new PaymentChainRegistry().registerPaymentChain(new AlgorandPaymentChain()).registerPaymentChain(new PolygonPaymentChain());
    const snapshot = registry.captureCheckoutConfiguration(checkout);
    checkout.branding!.merchantName = 'Changed shop';
    checkout.theme!.preset = 'dark';
    receipt.invoiceNumber = 'CHANGED';
    receipt.items[0].description = 'Changed item';
    if ('assetIds' in checkout.assets![0]) checkout.assets![0].assetIds.testnet = 99;
    checkout.polygon!.assets[0].amount = '99';
    checkout.polygon!.wallets!.push('coinbase');
    expect(snapshot.branding!.merchantName).toBe('Original shop');
    expect(snapshot.theme!.preset).toBe('light');
    expect(snapshot.receipt).toEqual({ invoiceNumber: 'ORIGINAL', items: [{ description: 'Original item' }] });
    expect(snapshot.assets![0]).toMatchObject({ assetIds: { testnet: 10458941 } });
    expect(snapshot.polygon!.assets[0].amount).toBe('2');
    expect(snapshot.polygon!.wallets).toEqual(['rabby']);
    expect(snapshot.polygon!.walletProvider).toBe(provider);
    expect(snapshot.onPaymentComplete).toBe(checkout.onPaymentComplete);
});

test('rejects routes that collide or claim a different blockchain', () => {
    const route: PaymentRoute = { id: 'polygon:amoy', chain: 'polygon', chainLabel: 'Wrong label', network: 'amoy',
        label: 'Polygon Amoy', recipient: '', wallets: [{ id: 'rabby', label: 'Rabby' }],
        assets: [{ id: 'USDC', label: 'USDC', symbol: 'USDC', amount: '1' }] };
    const definition: PaymentChainDefinition = { chainId: 'polygon', displayName: 'Custom Polygon',
        createPaymentLifecycle: () => { throw new Error('Route-only test double'); },
        getConfiguredPaymentRoutes: () => [route], createPaymentConfiguration: () => ({}),
        captureChainConfiguration: () => ({}), getPreferredPaymentSelection: () => undefined };
    const registry = new PaymentChainRegistry().registerPaymentChain(definition);
    expect(registry.getConfiguredPaymentRoutes({ merchantWalletAddress: '' })[0].chainLabel).toBe('Custom Polygon');
    definition.getConfiguredPaymentRoutes = () => [route, { ...route }];
    expect(() => registry.getConfiguredPaymentRoutes({ merchantWalletAddress: '' })).toThrow('Duplicate payment route');
    definition.getConfiguredPaymentRoutes = () => [{ ...route, chain: 'solana' }];
    expect(() => registry.getConfiguredPaymentRoutes({ merchantWalletAddress: '' })).toThrow('different blockchain');
});

test('a restricted client ignores unregistered chain settings even with a circular provider', () => {
    const provider: EvmWalletProvider & { connection?: unknown } = { request: vi.fn() };
    provider.connection = provider;
    const registry = new PaymentChainRegistry().registerPaymentChain(new AlgorandPaymentChain()).registerPaymentChain(new SolanaPaymentChain());
    const snapshot = registry.captureCheckoutConfiguration({ merchantWalletAddress: 'ALGORAND_RECEIVER',
        assets: [{ symbol: 'ALGO', amount: '1', assetIds: { testnet: 0 } }],
        polygon: { merchantWalletAddress: '0x1111111111111111111111111111111111111111', network: 'amoy',
            assets: [createPolygonStablecoinPayment('USDC', '2', 'amoy')], walletProvider: provider } });
    expect(snapshot.polygon).toBeUndefined();
    expect(snapshot.assets).toEqual([{ symbol: 'ALGO', amount: '1', assetIds: { testnet: 0 } }]);
    expect(registry.getConfiguredPaymentRoutes(snapshot).every(route => route.chain === 'algorand')).toBe(true);
});
