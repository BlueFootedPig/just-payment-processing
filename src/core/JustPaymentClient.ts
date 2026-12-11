import { AlgorandNetwork, PaymentAsset, PaymentMode, PaymentReceipt, PaymentResult, SolanaCheckoutConfig, PolygonCheckoutConfig, EthereumCheckoutConfig } from '../types/payment';
import { CheckoutBranding, CheckoutTheme } from './checkoutTheme';
import type { PaymentChainRegistry } from './PaymentChainRegistry';
import type { PaymentChain } from '../types/payment';

export interface InitOptions {
    branding?: CheckoutBranding;
    theme?: CheckoutTheme;
    merchantWalletAddress: string;
    assets?: PaymentAsset[];
    network?: AlgorandNetwork;
    solana?: SolanaCheckoutConfig;
    polygon?: PolygonCheckoutConfig;
    ethereum?: EthereumCheckoutConfig;
    receipt?: PaymentReceipt;
    rememberWallet?: boolean;
    mode?: PaymentMode;
    donationDefaultAmount?: number | string;
    onPaymentComplete?: (result: PaymentResult) => void;
}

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
