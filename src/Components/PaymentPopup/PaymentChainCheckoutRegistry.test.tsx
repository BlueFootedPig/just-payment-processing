import React from 'react';
import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { PaymentChainCheckoutRegistry } from './PaymentChainCheckoutRegistry';
import type { PaymentChainCheckoutAdapterProps } from './PaymentChainCheckoutAdapter';
import type { PaymentChainDefinition, PaymentRoute, PaymentSelection } from '../../core/PaymentChainDefinition';
import type { InitOptions } from '../../core/JustPaymentClient';
import PaymentPopup from './PaymentPopup';

interface TestPaymentConfiguration { amount: string }
const checkout: InitOptions = { merchantWalletAddress: '' };
const route: PaymentRoute = { id: 'polygon:custom', chain: 'polygon', chainLabel: 'Custom chain', network: 'custom',
    label: 'Custom network', recipient: 'TEST_RECEIVER', wallets: [{ id: 'test-wallet', label: 'Test wallet' }],
    assets: [{ id: 'test-token', label: 'Test token', symbol: 'TEST', amount: '7' }] };
const selection: PaymentSelection = { route: route.id, wallet: route.wallets[0].id, asset: route.assets[0].id };

function createTestPaymentChain(): PaymentChainDefinition<TestPaymentConfiguration> {
    return { chainId: 'polygon', displayName: 'Custom registered blockchain',
        createPaymentLifecycle: () => { throw new Error('Route-only test double'); },
        getConfiguredPaymentRoutes: () => [{ ...route }], createPaymentConfiguration: vi.fn(() => ({ amount: '7' })),
        captureChainConfiguration: () => ({}), getPreferredPaymentSelection: () => undefined };
}

test('dispatches a custom registered blockchain adapter without a built-in chain switch', () => {
    const definition = createTestPaymentChain();
    function CustomPaymentAdapter({ configuration }: PaymentChainCheckoutAdapterProps<TestPaymentConfiguration>) {
        return <p>Custom adapter received {configuration.amount}</p>;
    }
    const registry = new PaymentChainCheckoutRegistry().registerPaymentChain(definition, CustomPaymentAdapter);
    render(<PaymentPopup merchantWalletAddress="" isOpen onClose={vi.fn()} paymentChains={registry} />);
    expect(screen.getByText('Custom adapter received 7')).toBeInTheDocument();
    expect(registry.getConfiguredPaymentRoutes(checkout)[0].chainLabel).toBe('Custom registered blockchain');
    expect(definition.createPaymentConfiguration).toHaveBeenCalledOnce();
});

test('retains adapter state and prepared configuration when equivalent routes are recreated', () => {
    const definition = createTestPaymentChain();
    const mounts = vi.fn();
    const configurations: TestPaymentConfiguration[] = [];
    function CustomPaymentAdapter({ configuration }: PaymentChainCheckoutAdapterProps<TestPaymentConfiguration>) {
        React.useEffect(() => { mounts(); }, []);
        configurations.push(configuration);
        return <p>Registered adapter</p>;
    }
    const registry = new PaymentChainCheckoutRegistry().registerPaymentChain(definition, CustomPaymentAdapter);
    const RegisteredAdapter = registry.getPaymentChainCheckoutAdapter('polygon')!;
    const view = render(<RegisteredAdapter checkout={checkout} route={route} selection={selection} isOpen>{() => null}</RegisteredAdapter>);
    expect(registry.getPaymentChainCheckoutAdapter('polygon')).toBe(RegisteredAdapter);
    view.rerender(<RegisteredAdapter checkout={checkout} route={{ ...route }} selection={{ ...selection }} isOpen={false}>{() => null}</RegisteredAdapter>);
    expect(mounts).toHaveBeenCalledOnce();
    expect(definition.createPaymentConfiguration).toHaveBeenCalledOnce();
    expect(configurations[1]).toBe(configurations[0]);
});

test('checkout registries are independent and duplicate registration cannot replace an adapter', () => {
    function Adapter() { return <p>First adapter</p>; }
    const first = new PaymentChainCheckoutRegistry().registerPaymentChain(createTestPaymentChain(), Adapter);
    const second = new PaymentChainCheckoutRegistry();
    const originalAdapter = first.getPaymentChainCheckoutAdapter('polygon');
    expect(second.getPaymentChainCheckoutAdapter('polygon')).toBeUndefined();
    expect(second.getConfiguredPaymentRoutes(checkout)).toEqual([]);
    expect(() => first.registerPaymentChain(createTestPaymentChain(), Adapter)).toThrow('already registered');
    expect(first.getPaymentChainCheckoutAdapter('polygon')).toBe(originalAdapter);
});
