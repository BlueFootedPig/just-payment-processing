import { test, expect, vi } from 'vitest';
import { PaymentChainRegistry } from './PaymentChainRegistry';
import { JustPaymentClient } from './JustPaymentClient';
import { AlgorandPaymentChain } from '../chains/algorand/AlgorandPaymentChain';
import { SolanaPaymentChain } from '../chains/solana/SolanaPaymentChain';
import { PolygonPaymentChain } from '../chains/polygon/PolygonPaymentChain';
import { EthereumPaymentChain } from '../chains/ethereum/EthereumPaymentChain';

const registry = new PaymentChainRegistry().registerPaymentChain(new AlgorandPaymentChain())
    .registerPaymentChain(new SolanaPaymentChain()).registerPaymentChain(new PolygonPaymentChain())
    .registerPaymentChain(new EthereumPaymentChain());
const cases = [
    ['algorand', 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ', 'testnet'],
    ['solana', 'AH7PN9Xfo9coPzyfESCAHP2xb7TLhzU8pP4uAqGDiwME', 'devnet'],
    ['polygon', '0x1111111111111111111111111111111111111111', 'amoy'],
    ['ethereum', '0x1111111111111111111111111111111111111111', 'sepolia']
] as const;

test.each(cases)('%s needs only an address and chain to configure one test payment', (chain, address, network) => {
    const checkout = registry.createTestCheckoutConfiguration(address, chain);
    const routes = registry.getConfiguredPaymentRoutes(checkout);
    expect(routes).toHaveLength(1);
    expect(routes[0]).toMatchObject({ chain, network, recipient: address });
    expect(routes[0].assets).toHaveLength(1);
    expect(routes[0].assets[0]).toMatchObject({ symbol: 'USDC', amount: '1.00' });
    expect(checkout.receipt).toMatchObject({ invoiceNumber: expect.stringMatching(/^TEST-/) });
    expect(() => registry.createTestCheckoutConfiguration('invalid', chain)).toThrow('valid');
});

test('rejects unsupported defaults, opens the standard renderer, and makes independent invoices', () => {
    expect(() => new PaymentChainRegistry().createTestCheckoutConfiguration(cases[0][1], 'algorand')).toThrow('No test checkout defaults');
    const render = vi.fn();
    const client = new JustPaymentClient({ render }, registry);
    client.openTestCheckout(cases[2][1], 'polygon');
    expect(render).toHaveBeenCalledWith(expect.objectContaining({ polygon: expect.objectContaining({ network: 'amoy' }) }), true, expect.any(Function));
    const first = registry.createTestCheckoutConfiguration(cases[2][1], 'polygon');
    const second = registry.createTestCheckoutConfiguration(cases[2][1], 'polygon');
    expect(first.receipt).not.toEqual(second.receipt);
    first.polygon!.assets[0].amount = '99';
    expect(second.polygon!.assets[0].amount).toBe('1.00');
});
