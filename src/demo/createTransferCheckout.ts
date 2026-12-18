import { DEFAULT_CHECKOUT_THEME_PRESET } from '../core/checkoutTheme';
import { AlgorandPaymentChain } from '../chains/algorand/AlgorandPaymentChain';
import { SolanaPaymentChain } from '../chains/solana/SolanaPaymentChain';
import { PolygonPaymentChain } from '../chains/polygon/PolygonPaymentChain';
import { EthereumPaymentChain } from '../chains/ethereum/EthereumPaymentChain';
import { PaymentChainRegistry } from '../core/PaymentChainRegistry';
import type { InitOptions } from '../core/JustPaymentClient';
import type { PaymentChain } from '../types/payment';
import { createAlgorandStablecoinPayment, createSolanaStablecoinPayment } from '../config/stablecoins';
import { createPolygonStablecoinPayment } from '../config/polygon';
import { createEthereumStablecoinPayment } from '../config/ethereum';

export type TransferChain = 'algorand' | 'solana' | 'polygon' | 'ethereum';
export const DONATION_ADDRESS = 'VJVQKGORMMHVVA2W3OEODQTRNY6YQ73MRZYUYJVT3YHO3C6VVJK7YHQLBM';
const chains = new PaymentChainRegistry().registerPaymentChain(new AlgorandPaymentChain())
    .registerPaymentChain(new SolanaPaymentChain()).registerPaymentChain(new PolygonPaymentChain()).registerPaymentChain(new EthereumPaymentChain());

export function createTransferCheckout(address: string, chain: TransferChain, live: boolean, amount: string): InitOptions {
    if (!/^(0|[1-9]\d*)(\.\d{1,6})?$/.test(amount) || !/[1-9]/.test(amount)) throw new Error('Enter a positive USDC amount with up to six decimal places.');
    // Reuse the chain-owned address checks and safe test defaults.
    const configuration = chains.createTestCheckoutConfiguration(address.trim(), chain as PaymentChain);
    const payment: InitOptions = live ? {
        algorand: () => ({ merchantWalletAddress: address.trim(), network: 'mainnet' as const, assets: [createAlgorandStablecoinPayment('USDC', amount)] }),
        solana: () => ({ merchantWalletAddress: '', solana: { merchantWalletAddress: address.trim(), network: 'mainnet-beta' as const, assets: [createSolanaStablecoinPayment('USDC', amount)] } }),
        polygon: () => ({ merchantWalletAddress: '', polygon: { merchantWalletAddress: address.trim(), network: 'mainnet' as const, assets: [createPolygonStablecoinPayment('USDC', amount)] } }),
        ethereum: () => ({ merchantWalletAddress: '', ethereum: { merchantWalletAddress: address.trim(), network: 'mainnet' as const, assets: [createEthereumStablecoinPayment('USDC', amount)] } })
    }[chain]() : configuration;
    if (!live) {
        if (payment.assets) payment.assets = [createAlgorandStablecoinPayment('USDC', amount)];
        if (payment.solana) payment.solana.assets[0].amount = amount;
        if (payment.polygon) payment.polygon.assets[0].amount = amount;
        if (payment.ethereum) payment.ethereum.assets[0].amount = amount;
    }
    return { ...payment, theme: { preset: DEFAULT_CHECKOUT_THEME_PRESET }, receipt: { invoiceNumber: `${live ? 'LIVE' : 'TEST'}-${crypto.randomUUID()}`,
        memo: live ? 'Direct wallet transfer' : 'Test transfer. Test tokens have no monetary value.' } };
}

export function createDonationCheckout(): InitOptions {
    return { merchantWalletAddress: DONATION_ADDRESS, network: 'mainnet', mode: 'donation', donationDefaultAmount: '1.00',
        assets: [{ symbol: 'ALGO', name: 'Algorand', amount: '1.00', decimals: 6, assetIds: { mainnet: 0 } }],
        theme: { preset: DEFAULT_CHECKOUT_THEME_PRESET }, branding: { merchantName: 'Support Just Payment' },
        receipt: { invoiceNumber: `DONATION-${crypto.randomUUID()}`, memo: 'Voluntary support for Just Payment development' } };
}
