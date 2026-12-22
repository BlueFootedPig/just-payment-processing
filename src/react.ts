/** Optional React UI adapters; importing this entry does not create a browser client. */
export { default as PaymentPopup } from './Components/PaymentPopup/PaymentPopup';
export type { PaymentPopupProps } from './Components/PaymentPopup/PaymentPopup';
export { default as PaymentForm } from './Components/PaymentPopup/PaymentForm';
export type { PaymentFormProps } from './Components/PaymentPopup/PaymentForm';
export { default as CheckoutFrame } from './Components/PaymentPopup/CheckoutFrame';
export { PaymentChainCheckoutRegistry } from './Components/PaymentPopup/PaymentChainCheckoutRegistry';
export type { PaymentChainCheckoutAdapterProps } from './Components/PaymentPopup/PaymentChainCheckoutAdapter';
export { createPaymentChainCheckoutRegistry, createTestCheckoutConfiguration } from './chains/createPaymentChainCheckoutRegistry';
export { default as AlgorandChainCheckout } from './chains/algorand/AlgorandChainCheckout';
export { default as SolanaChainCheckout } from './chains/solana/SolanaChainCheckout';
export { default as PolygonChainCheckout } from './chains/polygon/PolygonChainCheckout';
export { default as EthereumChainCheckout } from './chains/ethereum/EthereumChainCheckout';
export type { CheckoutBranding, CheckoutTheme } from './core/checkoutTheme';

export { usePaymentLifecycle } from './Components/PaymentPopup/usePaymentLifecycle';

export { CHECKOUT_THEME_PRESETS, DEFAULT_CHECKOUT_THEME_PRESET } from './core/checkoutTheme';
export type { CheckoutThemePreset } from './core/checkoutTheme';

export { PaymentLocalizationProvider, PaymentLanguageSelector, usePaymentLocalization, translatePaymentText, formatPaymentAmount } from './localization/PaymentLocalization';
export { PAYMENT_LANGUAGES, resolvePaymentLocale } from './localization/locales';
export type { PaymentLocale } from './localization/locales';

export type { AcceptedPayment, ReceivingWallet, PaymentEnvironment, StablecoinDefinition } from './core/AcceptedPayments';
