import { JustPaymentClient } from './core/JustPaymentClient';

export { default as PaymentPopup } from './Components/PaymentPopup/PaymentPopup';
export type { PaymentPopupProps } from './Components/PaymentPopup/PaymentPopup';
export { default as JustPayment } from './lib';
export { JustPaymentClient };
export { createJustPaymentClient } from './lib';
export { PaymentChainRegistry } from './core/PaymentChainRegistry';
export type { PaymentChainDefinition, PaymentRoute, PaymentSelection, PaymentWalletOption, PaymentAssetOption } from './core/PaymentChainDefinition';
export { PaymentChainCheckoutRegistry } from './Components/PaymentPopup/PaymentChainCheckoutRegistry';
export type { PaymentChainCheckoutAdapterProps } from './Components/PaymentPopup/PaymentChainCheckoutAdapter';
export { createPaymentChainCheckoutRegistry, createTestCheckoutConfiguration } from './chains/createPaymentChainCheckoutRegistry';
export { AlgorandPaymentChain } from './chains/algorand/AlgorandPaymentChain';
export type { AlgorandCheckoutConfiguration } from './chains/algorand/AlgorandPaymentChain';
export { SolanaPaymentChain } from './chains/solana/SolanaPaymentChain';
export { PolygonPaymentChain } from './chains/polygon/PolygonPaymentChain';
export { EthereumPaymentChain } from './chains/ethereum/EthereumPaymentChain';
export { default as AlgorandChainCheckout } from './chains/algorand/AlgorandChainCheckout';
export { default as SolanaChainCheckout } from './chains/solana/SolanaChainCheckout';
export { default as PolygonChainCheckout } from './chains/polygon/PolygonChainCheckout';
export { default as EthereumChainCheckout } from './chains/ethereum/EthereumChainCheckout';
export type { CheckoutBranding, CheckoutTheme } from './core/checkoutTheme';
export { checkoutThemeVariables } from './core/checkoutTheme';
export type { InitOptions, JustPaymentRenderer } from './core/JustPaymentClient';
export { getAlgorandConfig, getDefaultAlgorandNetwork, ALGORAND_NETWORKS } from './config/algorand';
export { ALGORAND_STABLECOINS, SOLANA_STABLECOINS, createAlgorandStablecoinPayment, createSolanaStablecoinPayment } from './config/stablecoins';
export { resolvePaymentAssets, toAtomicUnits } from './utils/paymentAssets';
export { createAlgorandPaymentResult } from './utils/paymentResult';
export { createSolanaPaymentResult } from './utils/solanaPaymentResult';
export { createDefaultReceipt, encodeReceiptNote, serializeReceipt } from './utils/receipt';
export { getPreferredAlgorandNetwork, getRememberedAlgorandWallet, getRememberedWallets, rememberWallet } from './utils/walletMemory';
export type { RememberedWallet } from './utils/walletMemory';
export type {
    EthereumNetwork,
    EthereumStablecoin,
    EthereumPaymentAsset,
    EthereumCheckoutConfig,
    EthereumPaymentResult,
    PolygonNetwork,
    PolygonStablecoin,
    PolygonPaymentAsset,
    PolygonCheckoutConfig,
    PolygonPaymentResult,
    EvmWalletProvider,
    EvmWalletType,
    PaymentChain,
    PaymentChainResultMap,
    AcceptedAlgorandAsset,
    AlgorandNetwork,
    SolanaNetwork,
    SolanaPaymentAsset,
    SolanaCheckoutConfig,
    SolanaPaymentResult,
    SolanaPaymentAssetResult,
    SolanaPaymentTransaction,
    LegacyAcceptedAsset,
    PaymentAsset,
    PaymentMode,
    PaymentAssetResult,
    PaymentReceipt,
    PaymentReceiptValue,
    PaymentTransaction,
    PaymentResult,
    ResolvedPaymentAsset
} from './types/payment';

export { POLYGON_NETWORKS, POLYGON_STABLECOINS, createPolygonStablecoinPayment } from './config/polygon';
export { createPolygonPaymentResult } from './utils/evmPayment';

export { ETHEREUM_NETWORKS, ETHEREUM_STABLECOINS, createEthereumStablecoinPayment } from './config/ethereum';
export { createEthereumPaymentResult } from './utils/ethereumPayment';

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

export { PaymentLocalizationProvider, PaymentLanguageSelector, usePaymentLocalization, translatePaymentText, formatPaymentAmount } from './localization/PaymentLocalization';
export { PAYMENT_LANGUAGES, resolvePaymentLocale } from './localization/locales';
export type { PaymentLocale } from './localization/locales';

export type { AcceptedPayment, ReceivingWallet, PaymentEnvironment, StablecoinDefinition } from './core/AcceptedPayments';
