import { DEFAULT_CHECKOUT_THEME_PRESET } from '../core/checkoutTheme';
import { AlgorandPaymentChain } from '../chains/algorand/AlgorandPaymentChain';
import { SolanaPaymentChain } from '../chains/solana/SolanaPaymentChain';
import { PolygonPaymentChain } from '../chains/polygon/PolygonPaymentChain';
import { EthereumPaymentChain } from '../chains/ethereum/EthereumPaymentChain';
import { PaymentChainRegistry } from '../core/PaymentChainRegistry';
import type { InitOptions } from '../core/JustPaymentClient';
import type { PaymentChain } from '../types/payment';

export type TransferChain = 'algorand' | 'solana' | 'polygon' | 'ethereum';
export const DONATION_ADDRESS = 'VJVQKGORMMHVVA2W3OEODQTRNY6YQ73MRZYUYJVT3YHO3C6VVJK7YHQLBM';
const chains = new PaymentChainRegistry().registerPaymentChain(new AlgorandPaymentChain())
    .registerPaymentChain(new SolanaPaymentChain()).registerPaymentChain(new PolygonPaymentChain()).registerPaymentChain(new EthereumPaymentChain());

export function createTransferCheckout(address: string, chain: TransferChain, live: boolean, amount: string): InitOptions {
    if (!/^(0|[1-9]\d*)(\.\d{1,6})?$/.test(amount) || !/[1-9]/.test(amount)) throw new Error('Enter a positive USDC amount with up to six decimal places.');
    const payment: InitOptions = { merchantWalletAddress: '',
        payments: [{ asset: 'USDC', amount }], wallets: [{ chain, address: address.trim() }],
        environment: live ? 'mainnet' : 'testnet' };
    // Fail configuration errors before opening the modal; modules own the expansion.
    chains.resolveCheckoutConfiguration(payment);
    return { ...payment, theme: { preset: DEFAULT_CHECKOUT_THEME_PRESET }, receipt: { invoiceNumber: `${live ? 'LIVE' : 'TEST'}-${crypto.randomUUID()}`,
        memo: live ? 'Direct wallet transfer' : 'Test transfer. Test tokens have no monetary value.' } };
}

export function createDonationCheckout(): InitOptions {
    return { merchantWalletAddress: DONATION_ADDRESS, network: 'mainnet', mode: 'donation', donationDefaultAmount: '1.00',
        assets: [{ symbol: 'ALGO', name: 'Algorand', amount: '1.00', decimals: 6, assetIds: { mainnet: 0 } }],
        theme: { preset: DEFAULT_CHECKOUT_THEME_PRESET }, branding: { merchantName: 'Support Just Payment' },
        receipt: { invoiceNumber: `DONATION-${crypto.randomUUID()}`, memo: 'Voluntary support for Just Payment development' } };
}
