// @vitest-environment node
import { expect, test } from 'vitest';
import { JustPaymentClient } from './JustPaymentClient';
import type { InitOptions } from './JustPaymentClient';
import { PaymentChainRegistry } from './PaymentChainRegistry';
import { PolygonPaymentChain } from '../chains/polygon/PolygonPaymentChain';
import { EthereumPaymentChain } from '../chains/ethereum/EthereumPaymentChain';
import { SolanaPaymentChain } from '../chains/solana/SolanaPaymentChain';
import { AlgorandPaymentChain } from '../chains/algorand/AlgorandPaymentChain';
import { createPolygonStablecoinPayment } from '../config/polygon';
import { createEthereumStablecoinPayment } from '../config/ethereum';
import { createSolanaStablecoinPayment } from '../config/stablecoins';

test('chains tolerate staged configuration, show only ready routes and safely snapshot other incomplete sections', () => {
    const registry = new PaymentChainRegistry().registerPaymentChain(new PolygonPaymentChain())
        .registerPaymentChain(new EthereumPaymentChain()).registerPaymentChain(new SolanaPaymentChain());
    let options: InitOptions = { merchantWalletAddress: '' };
    const client = new JustPaymentClient({ render: updated => { options = updated; } });
    const chains = () => registry.getConfiguredPaymentRoutes(options).map(route => route.chain);
    const receiver = '0x' + '1'.repeat(40);
    client.configureSection('polygon', { network: 'amoy' }).setConfigurationField('polygon', 'merchantWalletAddress', receiver);
    expect(chains()).toEqual([]);
    client.setConfigurationField('polygon', 'assets', [createPolygonStablecoinPayment('USDC', '1', 'amoy')]);
    expect(chains()).toEqual(['polygon']);
    client.configureSection('ethereum', { network: 'sepolia' }).configureSection('solana', { network: 'devnet' });
    expect(chains()).toEqual(['polygon']);
    expect(() => registry.captureCheckoutConfiguration(options)).not.toThrow();
    client.setConfigurationField('ethereum', 'assets', [createEthereumStablecoinPayment('USDC', '1', 'sepolia')]);
    client.setConfigurationField('solana', 'assets', [createSolanaStablecoinPayment('USDC', '1', 'devnet')]);
    expect(chains()).toEqual(['polygon']);
    client.setConfigurationField('ethereum', 'merchantWalletAddress', receiver)
        .setConfigurationField('solana', 'merchantWalletAddress', '11111111111111111111111111111111');
    expect(chains()).toEqual(['polygon', 'ethereum', 'solana']);
    client.setConfigurationField('ethereum', undefined).setConfigurationField('polygon', 'assets', []);
    expect(chains()).toEqual(['solana']);
});

test('Algorand field-by-field setup never invents a receiving address or payment asset', () => {
    const registry = new PaymentChainRegistry().registerPaymentChain(new AlgorandPaymentChain());
    let options: InitOptions = { merchantWalletAddress: '' };
    const client = new JustPaymentClient({ render: updated => { options = updated; } });
    client.setConfigurationField('assets', [{ symbol: 'ALGO', amount: '1', assetIds: { testnet: 0 } }])
        .setConfigurationField('network', 'testnet');
    expect(registry.getConfiguredPaymentRoutes(options)).toEqual([]);
    client.setConfigurationField('merchantWalletAddress', 'RECEIVING-ADDRESS');
    expect(registry.getConfiguredPaymentRoutes(options)).toHaveLength(1);
    client.setConfigurationField('assets', []);
    expect(registry.getConfiguredPaymentRoutes(options)).toEqual([]);
});
