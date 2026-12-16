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
        private readonly paymentChains?: Pick<PaymentChainRegistry, 'createTestCheckoutConfiguration'>) { }

    openTestCheckout(receiverAddress: string, chain: PaymentChain) {
        if (!this.paymentChains) throw new Error('This client has no test checkout configuration provider.');
        this.init(this.paymentChains.createTestCheckoutConfiguration(receiverAddress, chain));
    }

    init(options: InitOptions) {
        this.options = options;
        this.isOpen = true;
        this.render();
    }

    configure(options: InitOptions) {
        this.options = options;
        this.render();
    }

    open() {
        this.isOpen = true;
        this.render();
    }

    close() {
        this.isOpen = false;
        this.render();
    }

    destroy() {
        this.isOpen = false;
        this.renderer.destroy?.();
    }

    private render() {
        this.renderer.render(this.options, this.isOpen, () => this.close());
    }
}
