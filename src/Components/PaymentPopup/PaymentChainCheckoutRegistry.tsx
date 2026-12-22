import * as React from 'react';
import type { InitOptions } from '../../core/JustPaymentClient';
import type { PaymentChain } from '../../types/payment';
import type { PaymentChainDefinition, PaymentRoute } from '../../core/PaymentChainDefinition';
import { PaymentChainRegistry } from '../../core/PaymentChainRegistry';
import type { PaymentChainCheckoutAdapterProps, RegisteredPaymentChainCheckoutProps } from './PaymentChainCheckoutAdapter';

/** Composes domain definitions and React adapters without putting React in the domain. */
export class PaymentChainCheckoutRegistry {
    private readonly paymentChainRegistry = new PaymentChainRegistry();
    private readonly checkoutAdapters = new Map<PaymentChain, React.ComponentType<RegisteredPaymentChainCheckoutProps>>();

    registerPaymentChain<TConfiguration>(paymentChain: PaymentChainDefinition<TConfiguration>,
        CheckoutAdapter: React.ComponentType<PaymentChainCheckoutAdapterProps<TConfiguration>>): this {
        this.paymentChainRegistry.registerPaymentChain(paymentChain);
        function RegisteredPaymentChainCheckout(props: RegisteredPaymentChainCheckoutProps) {
            const configuration = React.useMemo(() => paymentChain.createPaymentConfiguration(props.checkout, props.route, props.selection),
                [props.checkout, props.route.id, props.selection.wallet, props.selection.asset]);
            return <CheckoutAdapter configuration={configuration} checkout={props.checkout} selection={props.selection}
                isOpen={props.isOpen}>{props.children}</CheckoutAdapter>;
        }
        RegisteredPaymentChainCheckout.displayName = `${paymentChain.displayName}PaymentCheckout`;
        this.checkoutAdapters.set(paymentChain.chainId, RegisteredPaymentChainCheckout);
        return this;
    }

    getPaymentChainCheckoutAdapter(chainId: PaymentChain): React.ComponentType<RegisteredPaymentChainCheckoutProps> | undefined {
        return this.checkoutAdapters.get(chainId);
    }

    getConfiguredPaymentRoutes(checkout: InitOptions) {
        return this.paymentChainRegistry.getConfiguredPaymentRoutes(checkout);
    }

    resolveCheckoutConfiguration(checkout: InitOptions) {
        return this.paymentChainRegistry.resolveCheckoutConfiguration(checkout);
    }

    createTestCheckoutConfiguration(receiverAddress: string, chainId: PaymentChain) {
        return this.paymentChainRegistry.createTestCheckoutConfiguration(receiverAddress, chainId);
    }

    getPreferredPaymentSelection(checkout: InitOptions, routes: PaymentRoute[]) {
        return this.paymentChainRegistry.getPreferredPaymentSelection(checkout, routes);
    }

    captureCheckoutConfiguration(checkout: InitOptions) {
        return this.paymentChainRegistry.captureCheckoutConfiguration(checkout);
    }

    getTransactionExplorerUrl(chainId: PaymentChain, network: string, transactionId: string) {
        return this.paymentChainRegistry.getTransactionExplorerUrl(chainId, network, transactionId);
    }
}
