import React from 'react';
import { act, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { createJustPaymentClient } from './lib';
import { PaymentChainCheckoutRegistry } from './Components/PaymentPopup/PaymentChainCheckoutRegistry';
import type { PaymentChainCheckoutAdapterProps } from './Components/PaymentPopup/PaymentChainCheckoutAdapter';
import type { PaymentChainDefinition, PaymentRoute } from './core/PaymentChainDefinition';

interface TestClientPaymentConfiguration { recipient: string; amount: string }

declare module './core/JustPaymentClient' {
    interface InitOptions {
        clientPaymentConfigurationForTest?: TestClientPaymentConfiguration;
    }
}

function createClientPaymentRegistry(chainId: 'polygon' | 'solana', adapterLabel: string) {
    const chain: PaymentChainDefinition<TestClientPaymentConfiguration> = {
        chainId, displayName: adapterLabel,
        createPaymentLifecycle: () => { throw new Error('Route-only test double'); },
        getConfiguredPaymentRoutes(checkout): PaymentRoute[] {
            const configuration = checkout.clientPaymentConfigurationForTest;
            return configuration ? [{ id: `${chainId}:test`, chain: chainId, chainLabel: adapterLabel,
                network: 'test', label: 'Test network', recipient: configuration.recipient,
                wallets: [{ id: 'test-wallet', label: 'Test wallet' }],
                assets: [{ id: 'test-token', symbol: 'TEST', label: 'Test token', amount: configuration.amount }] }] : [];
        },
        createPaymentConfiguration: checkout => ({ ...checkout.clientPaymentConfigurationForTest! }),
        captureChainConfiguration: checkout => ({ clientPaymentConfigurationForTest: checkout.clientPaymentConfigurationForTest && { ...checkout.clientPaymentConfigurationForTest } }),
        getPreferredPaymentSelection: () => undefined
    };
    function TestClientPaymentAdapter({ configuration }: PaymentChainCheckoutAdapterProps<TestClientPaymentConfiguration>) {
        return <output aria-label={adapterLabel}>{configuration.recipient} · {configuration.amount}</output>;
    }
    return new PaymentChainCheckoutRegistry().registerPaymentChain(chain, TestClientPaymentAdapter);
}

test('independent clients forward extension configuration into their own registered checkout adapters', () => {
    const firstRegistry = createClientPaymentRegistry('polygon', 'First client adapter');
    const secondRegistry = createClientPaymentRegistry('solana', 'Second client adapter');
    const firstClient = createJustPaymentClient(firstRegistry);
    const secondClient = createJustPaymentClient(secondRegistry);
    try {
        act(() => {
            firstClient.init({ merchantWalletAddress: '', clientPaymentConfigurationForTest: { recipient: 'FIRST_RECEIVER', amount: '1' } });
            secondClient.init({ merchantWalletAddress: '', clientPaymentConfigurationForTest: { recipient: 'SECOND_RECEIVER', amount: '2' } });
        });
        expect(document.querySelectorAll('.just-payment-root')).toHaveLength(2);
        expect(screen.getByLabelText('First client adapter')).toHaveTextContent('FIRST_RECEIVER · 1');
        expect(screen.getByLabelText('Second client adapter')).toHaveTextContent('SECOND_RECEIVER · 2');
        expect(firstRegistry.getPaymentChainCheckoutAdapter('solana')).toBeUndefined();
        expect(secondRegistry.getPaymentChainCheckoutAdapter('polygon')).toBeUndefined();
        act(() => firstClient.configure({ merchantWalletAddress: '', clientPaymentConfigurationForTest: { recipient: 'UPDATED_RECEIVER', amount: '9' } }));
        expect(screen.getByLabelText('First client adapter')).toHaveTextContent('UPDATED_RECEIVER · 9');
        expect(screen.getByLabelText('Second client adapter')).toHaveTextContent('SECOND_RECEIVER · 2');
        act(() => firstClient.destroy());
        expect(document.querySelectorAll('.just-payment-root')).toHaveLength(1);
        expect(screen.queryByLabelText('First client adapter')).not.toBeInTheDocument();
        expect(screen.getByLabelText('Second client adapter')).toHaveTextContent('SECOND_RECEIVER · 2');
    } finally {
        act(() => { firstClient.destroy(); secondClient.destroy(); });
    }
});


test('section and field updates work with extension modules without modifying shared configuration code', () => {
    const client = createJustPaymentClient(createClientPaymentRegistry('polygon', 'Extension configuration'));
    try {
        act(() => { client.configureSection('clientPaymentConfigurationForTest', { recipient: 'RECEIVER', amount: '2' }).open(); });
        expect(screen.getByLabelText('Extension configuration')).toHaveTextContent('RECEIVER · 2');
        act(() => { client.setConfigurationField('clientPaymentConfigurationForTest', 'amount', '7'); });
        expect(screen.getByLabelText('Extension configuration')).toHaveTextContent('RECEIVER · 7');
    } finally { act(() => { client.destroy(); }); }
});
