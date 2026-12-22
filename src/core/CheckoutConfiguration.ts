import type { InitOptions } from './JustPaymentClient';
import type { AlgorandNetwork, PaymentAsset, PaymentMode, PaymentReceipt, PaymentResult,
    SolanaCheckoutConfig, PolygonCheckoutConfig, EthereumCheckoutConfig } from '../types/payment';
import type { CheckoutBranding, CheckoutTheme } from './checkoutTheme';
import type { AcceptedPayment, ReceivingWallet, PaymentEnvironment } from './AcceptedPayments';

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
    payments?: AcceptedPayment[];
    wallets?: ReceivingWallet[];
    /** Simple configuration defaults to mainnet. Modules map testnet to their own network. */
    environment?: PaymentEnvironment;
}
export interface CheckoutAppearanceOptions { branding?: CheckoutBranding; theme?: CheckoutTheme; /** Omit to detect browser language. */ locale?: string }
export interface CheckoutWalletPreferenceOptions { rememberWallet?: boolean }
export interface CheckoutCompletionCallbacks { onPaymentComplete?: (result: PaymentResult) => void }

/** Whole configuration input; non-Algorand integrations need no placeholder Algorand address. */
export type CheckoutConfigurationInput = Omit<InitOptions, 'merchantWalletAddress'> & { merchantWalletAddress?: string };

/** Object-valued sections, including sections supplied by extension modules. Arrays/callbacks/receipt strings are fields. */
export type CheckoutConfigurationSection = {
    [Key in keyof InitOptions]-?: NonNullable<InitOptions[Key]> extends readonly unknown[] ? never
        : NonNullable<InitOptions[Key]> extends (...args: never[]) => unknown ? never
        : NonNullable<InitOptions[Key]> extends object ? Key : never;
}[keyof InitOptions];
export type CheckoutConfigurationSectionValues<Section extends CheckoutConfigurationSection> = NonNullable<InitOptions[Section]>;

function assertConfigurationKeys(values: object): void {
    for (const key of Object.keys(values)) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
            throw new Error('Unsafe configuration field.');
        }
    }
}
function assertConfigurationField(field: PropertyKey): void {
    if (typeof field !== 'string' || field === '__proto__' || field === 'constructor' || field === 'prototype') {
        throw new Error('Unsafe configuration field.');
    }
}

/** Shallow copies preserve live wallet provider identity; no arbitrary recursive merge. */
export function replaceCheckoutConfiguration(input: CheckoutConfigurationInput): InitOptions {
    assertConfigurationKeys(input);
    return { ...input, merchantWalletAddress: input.merchantWalletAddress ?? '' };
}
export function setCheckoutConfigurationField<Key extends keyof InitOptions>(configuration: InitOptions, field: Key, value: InitOptions[Key]): InitOptions {
    assertConfigurationField(field);
    return { ...configuration, [field]: value };
}
export function mergeCheckoutConfigurationSection(configuration: InitOptions, section: CheckoutConfigurationSection, values: object): InitOptions {
    assertConfigurationField(section);
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('Configuration section must be an object.');
    assertConfigurationKeys(values);
    const current = Object.prototype.hasOwnProperty.call(configuration, section) ? configuration[section] : undefined;
    if (current !== undefined && (current === null || typeof current !== 'object' || Array.isArray(current))) {
        throw new Error('Configuration section must be an object.');
    }
    return { ...configuration, [section]: { ...current, ...values } };
}
