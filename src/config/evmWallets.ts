import type { EvmWalletType } from '../types/payment';

/** Display and discovery identifiers shared by EVM payment chains and wallet adapters. */
export const EVM_WALLETS: Record<EvmWalletType, { label: string; rdns?: string }> = {
    metamask: { label: 'MetaMask', rdns: 'io.metamask' },
    coinbase: { label: 'Coinbase Wallet', rdns: 'com.coinbase.wallet' },
    rabby: { label: 'Rabby', rdns: 'io.rabby' },
    injected: { label: 'Other EVM wallet' }
};
