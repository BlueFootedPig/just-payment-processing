import { test, expect } from 'vitest';
import { createDonationCheckout, createTransferCheckout, DONATION_ADDRESS } from './createTransferCheckout';
import { createPaymentChainCheckoutRegistry } from '../chains/createPaymentChainCheckoutRegistry';

test.each([
    ['algorand', 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ', 'testnet', 'mainnet'],
    ['solana', 'AH7PN9Xfo9coPzyfESCAHP2xb7TLhzU8pP4uAqGDiwME', 'devnet', 'mainnet-beta'],
    ['polygon', '0x1111111111111111111111111111111111111111', 'amoy', 'mainnet'],
    ['ethereum', '0x1111111111111111111111111111111111111111', 'sepolia', 'mainnet']
] as const)('%s creates only the explicitly chosen environment and destination', (chain, address, testnet, mainnet) => {
    const registry = createPaymentChainCheckoutRegistry();
    for (const live of [false, true]) {
        const configuration = createTransferCheckout(address, chain, live, '2.50');
        const routes = registry.getConfiguredPaymentRoutes(configuration);
        expect(routes).toHaveLength(1);
        expect(routes[0]).toMatchObject({ chain, recipient: address, network: live ? mainnet : testnet });
        expect(routes[0].assets[0]).toMatchObject({ symbol: 'USDC', amount: '2.50' });
    }
    expect(() => createTransferCheckout(address, chain, false, '-1')).toThrow();
    expect(() => createTransferCheckout('invalid', chain, true, '1')).toThrow();
});

test('donations use only the documented Algorand address and native ALGO', () => {
    const configuration = createDonationCheckout();
    const routes = createPaymentChainCheckoutRegistry().getConfiguredPaymentRoutes(configuration);
    expect(routes).toHaveLength(1);
    expect(routes[0]).toMatchObject({ chain: 'algorand', network: 'mainnet', recipient: DONATION_ADDRESS });
    expect(routes[0].assets[0].symbol).toBe('ALGO');
    expect(configuration.mode).toBe('donation');
});
