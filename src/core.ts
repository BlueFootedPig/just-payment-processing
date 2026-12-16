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
export type { PaymentState, PaymentPhase, PaymentClock } from './core/payments/PaymentLifecycle';
export { AlgorandPaymentService } from './core/payments/AlgorandPaymentService';
export type { AlgorandPaymentRequest, AlgorandPaymentDependencies, AlgorandWalletConnection, AlgorandNodeGateway } from './core/payments/AlgorandPaymentService';
export { SolanaPaymentService } from './core/payments/SolanaPaymentService';
export type { SolanaPaymentRequest, SolanaPaymentDependencies, SolanaNodeGateway } from './core/payments/SolanaPaymentService';
export { EvmPaymentService } from './core/payments/EvmPaymentService';
export type { EvmPaymentRequest, EvmPaymentDependencies } from './core/payments/EvmPaymentService';
export type { AlgorandWalletPreferences } from './core/payments/AlgorandWalletPreferences';
export type { CheckoutPaymentConfiguration, CheckoutAppearanceOptions, CheckoutWalletPreferenceOptions, CheckoutCompletionCallbacks } from './core/CheckoutConfiguration';
