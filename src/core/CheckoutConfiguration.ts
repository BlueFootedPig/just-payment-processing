import type { AlgorandNetwork, PaymentAsset, PaymentMode, PaymentReceipt, PaymentResult,
    SolanaCheckoutConfig, PolygonCheckoutConfig, EthereumCheckoutConfig } from '../types/payment';
import type { CheckoutBranding, CheckoutTheme } from './checkoutTheme';

/** Payment data, independent of appearance and completion callbacks. */
export interface CheckoutPaymentConfiguration {
    merchantWalletAddress: string;
    assets?: PaymentAsset[];
    network?: AlgorandNetwork;
    solana?: SolanaCheckoutConfig;
    polygon?: PolygonCheckoutConfig;
    ethereum?: EthereumCheckoutConfig;
    receipt?: PaymentReceipt;
    mode?: PaymentMode;
    donationDefaultAmount?: number | string;
}
export interface CheckoutAppearanceOptions { branding?: CheckoutBranding; theme?: CheckoutTheme }
export interface CheckoutWalletPreferenceOptions { rememberWallet?: boolean }
export interface CheckoutCompletionCallbacks { onPaymentComplete?: (result: PaymentResult) => void }
