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
