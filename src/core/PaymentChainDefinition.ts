import type { InitOptions } from './JustPaymentClient';
import type { PaymentLifecycleContract } from './payments/PaymentLifecycle';
import type { PaymentResult, PaymentChain } from '../types/payment';
import type { AcceptedPayment, ReceivingWallet, PaymentEnvironment } from './AcceptedPayments';

export interface PaymentOption { id: string; label: string }
export interface PaymentWalletOption extends PaymentOption { }
export interface PaymentAssetOption extends PaymentOption {
    symbol: string;
    amount: string | number;
}

/** A merchant-configured way to pay on one blockchain network. */
export interface PaymentRoute {
    id: string;
    chain: PaymentChain;
    chainLabel: string;
    network: string;
    label: string;
    assets: PaymentAssetOption[];
    wallets: PaymentWalletOption[];
    recipient: string;
}

export interface PaymentSelection { route: string; wallet: string; asset: string }

/** Blockchain boundary. Implementations own network, wallet and asset rules, not checkout UI. */
export interface PaymentChainDefinition<TConfiguration = unknown, TRequest = never, TRuntime = never> {
    /** Protocol wiring stays inside the chain. Runtime options are chain-specific. */
    createPaymentLifecycle(configuration: TConfiguration, runtime: TRuntime): PaymentLifecycleContract<TRequest, PaymentResult>;
    readonly chainId: PaymentChain;
    readonly displayName: string;
    createTestCheckoutConfiguration?(receiverAddress: string): InitOptions;
    /** Translate merchant intent into this module's own configuration and issuer-supported assets. */
    configureAcceptedPayments?(payments: readonly AcceptedPayment[], wallet: ReceivingWallet, environment: PaymentEnvironment): Partial<InitOptions>;
    getConfiguredPaymentRoutes(checkout: InitOptions): PaymentRoute[];
    createPaymentConfiguration(checkout: InitOptions, route: PaymentRoute, selection: PaymentSelection): TConfiguration;
    /** Copy chain-owned configuration; keep live wallet providers by identity. */
    captureChainConfiguration(checkout: InitOptions): Partial<InitOptions>;
    getPreferredPaymentSelection(checkout: InitOptions, routes: PaymentRoute[]): PaymentSelection | undefined;
    getTransactionExplorerUrl?(network: string, transactionId: string): string | undefined;
}
