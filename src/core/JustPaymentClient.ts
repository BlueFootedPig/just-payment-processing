import { replaceCheckoutConfiguration, mergeCheckoutConfigurationSection, setCheckoutConfigurationField } from './CheckoutConfiguration';
import type { CheckoutConfigurationInput, CheckoutConfigurationSection, CheckoutConfigurationSectionValues } from './CheckoutConfiguration';
import type { CheckoutPaymentConfiguration, CheckoutAppearanceOptions, CheckoutWalletPreferenceOptions, CheckoutCompletionCallbacks } from './CheckoutConfiguration';
import type { PaymentChainRegistry } from './PaymentChainRegistry';
import type { PaymentChain } from '../types/payment';

export interface InitOptions extends CheckoutPaymentConfiguration, CheckoutAppearanceOptions, CheckoutWalletPreferenceOptions, CheckoutCompletionCallbacks { }

export interface JustPaymentRenderer {
    render: (options: InitOptions, isOpen: boolean, onClose: () => void) => void;
    destroy?: () => void;
}

export class JustPaymentClient {
    private options: InitOptions = { merchantWalletAddress: '' };
    private isOpen = false;

    constructor(private readonly renderer: JustPaymentRenderer,
        private readonly paymentChains?: Pick<PaymentChainRegistry, 'createTestCheckoutConfiguration'> & Partial<Pick<PaymentChainRegistry, 'resolveCheckoutConfiguration'>>) { }

    openTestCheckout(receiverAddress: string, chain: PaymentChain) {
        if (!this.paymentChains) throw new Error('This client has no test checkout configuration provider.');
        return this.init(this.paymentChains.createTestCheckoutConfiguration(receiverAddress, chain));
    }

    init(options: CheckoutConfigurationInput = {}) {
        this.options = replaceCheckoutConfiguration(options);
        this.isOpen = true;
        this.render();
        return this;
    }

    configure(options: CheckoutConfigurationInput = {}) {
        this.options = replaceCheckoutConfiguration(options);
        this.render();
        return this;
    }

    /** Merge one object section; arrays and explicitly supplied fields replace their old values. */
    configureSection<Section extends CheckoutConfigurationSection>(section: Section,
        values: Partial<CheckoutConfigurationSectionValues<Section>>) {
        this.options = mergeCheckoutConfigurationSection(this.options, section, values);
        this.render();
        return this;
    }

    /** Set a root field, or one field in an object-valued configuration section. */
    setConfigurationField<Key extends keyof InitOptions>(field: Key, value: InitOptions[Key]): this;
    setConfigurationField<Section extends CheckoutConfigurationSection, Key extends keyof CheckoutConfigurationSectionValues<Section>>(
        section: Section, field: Key, value: CheckoutConfigurationSectionValues<Section>[Key]): this;
    setConfigurationField(field: keyof InitOptions, valueOrField: unknown, value?: unknown): this {
        if (arguments.length === 3) {
            if (typeof valueOrField !== 'string') throw new Error('Configuration field must be a string.');
            this.options = mergeCheckoutConfigurationSection(this.options, field as CheckoutConfigurationSection, { [valueOrField]: value });
        } else {
            this.options = setCheckoutConfigurationField(this.options, field, valueOrField as InitOptions[typeof field]);
        }
        this.render();
        return this;
    }

    open() {
        this.isOpen = true;
        this.render();
        return this;
    }

    close() {
        this.isOpen = false;
        this.render();
        return this;
    }

    destroy() {
        this.isOpen = false;
        this.renderer.destroy?.();
    }

    private render() {
        this.renderer.render(this.paymentChains?.resolveCheckoutConfiguration?.(this.options) ?? this.options, this.isOpen, () => this.close());
    }
}
