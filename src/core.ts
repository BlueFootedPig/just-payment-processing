/** Framework-neutral entry point. No React renderer or browser-global initialization. */
export { JustPaymentClient } from './core/JustPaymentClient';
export type { InitOptions, JustPaymentRenderer } from './core/JustPaymentClient';
export { PaymentChainRegistry } from './core/PaymentChainRegistry';
export type { PaymentChainDefinition, PaymentRoute, PaymentSelection } from './core/PaymentChainDefinition';
export { AlgorandPaymentChain } from './chains/algorand/AlgorandPaymentChain';
export { SolanaPaymentChain } from './chains/solana/SolanaPaymentChain';
export { PolygonPaymentChain } from './chains/polygon/PolygonPaymentChain';
export { EthereumPaymentChain } from './chains/ethereum/EthereumPaymentChain';
export { createAlgorandStablecoinPayment, createSolanaStablecoinPayment } from './config/stablecoins';
export { createPolygonStablecoinPayment } from './config/polygon';
export { createEthereumStablecoinPayment } from './config/ethereum';
export type { PaymentChain, PaymentResult, PaymentChainResultMap, PaymentReceipt, PaymentAsset, AlgorandNetwork, SolanaNetwork, PolygonNetwork, EthereumNetwork, SolanaCheckoutConfig, PolygonCheckoutConfig, EthereumCheckoutConfig } from './types/payment';

export { createAlgorandTransferTransaction } from './adapters/algorandPayment';
export { buildSolanaTransferRequest, getSolanaReceiptMemo, isExpectedSolanaPayment, callSolanaRpc, createSolanaPaymentReference } from './adapters/solanaPayment';
export { submitPolygonPayment, verifyPolygonPayment } from './adapters/polygonPayment';
export { submitEthereumPayment, verifyEthereumPayment } from './adapters/ethereumPayment';

export { PaymentLifecycle } from './core/payments/PaymentLifecycle';
export type { PaymentState, PaymentPhase, PaymentLifecycleContract } from './core/payments/PaymentLifecycle';
export { AlgorandPaymentService } from './chains/algorand/AlgorandPaymentService';
export type { AlgorandPaymentRequest, AlgorandPaymentRuntime, AlgorandWalletConnection } from './chains/algorand/AlgorandPaymentService';
export { SolanaPaymentService } from './chains/solana/SolanaPaymentService';
export type { SolanaPaymentRequest, SolanaPaymentRuntime } from './chains/solana/SolanaPaymentService';

export type { EvmPaymentRequest } from './chains/evm/EvmPaymentService';
export type { AlgorandWalletPreferences } from './core/payments/AlgorandWalletPreferences';
export type { CheckoutPaymentConfiguration, CheckoutAppearanceOptions, CheckoutWalletPreferenceOptions, CheckoutCompletionCallbacks, CheckoutConfigurationInput, CheckoutConfigurationSection, CheckoutConfigurationSectionValues } from './core/CheckoutConfiguration';

export { PolygonPaymentService } from './chains/polygon/PolygonPaymentService';
export { EthereumPaymentService } from './chains/ethereum/EthereumPaymentService';
export { PaymentTraceDecorator } from './core/payments/PaymentTraceDecorator';
export type { PaymentTraceEvent, PaymentTraceSink, PaymentTraceContext } from './core/payments/PaymentTraceDecorator';

export { CHECKOUT_THEME_PRESETS, DEFAULT_CHECKOUT_THEME_PRESET } from './core/checkoutTheme';
export type { CheckoutThemePreset } from './core/checkoutTheme';

export { PAYMENT_LANGUAGES, resolvePaymentLocale } from './localization/locales';
export type { PaymentLocale } from './localization/locales';

export type { AcceptedPayment, ReceivingWallet, PaymentEnvironment, StablecoinDefinition } from './core/AcceptedPayments';
