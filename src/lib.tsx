import React from 'react';
import ReactDOM from 'react-dom/client';
import PaymentPopup from './Components/PaymentPopup/PaymentPopup';
import { InitOptions, JustPaymentClient, JustPaymentRenderer } from './core/JustPaymentClient';
import { createPaymentChainCheckoutRegistry } from './chains/createPaymentChainCheckoutRegistry';
import type { PaymentChainCheckoutRegistry } from './Components/PaymentPopup/PaymentChainCheckoutRegistry';

export type { InitOptions } from './core/JustPaymentClient';

class ReactPopupRenderer implements JustPaymentRenderer {
    private root: ReactDOM.Root | null = null;
    private container: HTMLElement | null = null;
    constructor(private readonly paymentChains: PaymentChainCheckoutRegistry) { }

    render(options: InitOptions, isOpen: boolean, onClose: () => void) {
        this.ensureRoot();

        if (!this.root) {
            return;
        }

        this.root.render(
            <PaymentPopup {...options} paymentChains={this.paymentChains} isOpen={isOpen} onClose={onClose} />
        );
    }

    destroy() {
        this.root?.unmount();
        this.container?.remove();
        this.root = null;
        this.container = null;
    }

    private ensureRoot() {
        if (this.container || typeof document === 'undefined') {
            return;
        }

        this.container = document.createElement('div');
        this.container.className = 'just-payment-root';
        document.body.appendChild(this.container);
        this.root = ReactDOM.createRoot(this.container);
    }
}

/** Separate renderer and chain registry for each merchant checkout client. */
export function createJustPaymentClient(paymentChains = createPaymentChainCheckoutRegistry()): JustPaymentClient {
    return new JustPaymentClient(new ReactPopupRenderer(paymentChains), paymentChains);
}

const justPayment = createJustPaymentClient();

if (typeof window !== 'undefined') {
    (window as any).JustPayment = justPayment;
}

export default justPayment;
