import type { InitOptions } from './JustPaymentClient';
import type { PaymentChain } from '../types/payment';
import type { PaymentChainDefinition, PaymentRoute, PaymentSelection } from './PaymentChainDefinition';

/** A registry belongs to its checkout/client; registration never enables a merchant payment method. */
export class PaymentChainRegistry {
    private readonly paymentChains = new Map<PaymentChain, PaymentChainDefinition>();

    registerPaymentChain<TConfiguration>(paymentChain: PaymentChainDefinition<TConfiguration>): this {
        if (this.paymentChains.has(paymentChain.chainId)) {
            throw new Error(`Payment chain already registered: ${paymentChain.chainId}.`);
        }
        this.paymentChains.set(paymentChain.chainId, paymentChain);
        return this;
    }

    getPaymentChain(chainId: PaymentChain): PaymentChainDefinition | undefined {
        return this.paymentChains.get(chainId);
    }

    createTestCheckoutConfiguration(receiverAddress: string, chainId: PaymentChain): InitOptions {
        const chain = this.getPaymentChain(chainId);
        if (!chain?.createTestCheckoutConfiguration) throw new Error(`No test checkout defaults for blockchain: ${chainId}.`);
        return { ...chain.createTestCheckoutConfiguration(receiverAddress),
            receipt: { invoiceNumber: `TEST-${crypto.randomUUID()}`, memo: 'Test payment only. Test tokens have no monetary value.' } };
    }

    getTransactionExplorerUrl(chainId: PaymentChain, network: string, transactionId: string): string | undefined {
        return this.paymentChains.get(chainId)?.getTransactionExplorerUrl?.(network, transactionId);
    }

    getConfiguredPaymentRoutes(checkout: InitOptions): PaymentRoute[] {
        const routeIds = new Set<string>();
        return [...this.paymentChains.values()].flatMap(paymentChain =>
            paymentChain.getConfiguredPaymentRoutes(checkout).map(route => {
                if (route.chain !== paymentChain.chainId) throw new Error('Payment route belongs to a different blockchain.');
                if (routeIds.has(route.id)) throw new Error(`Duplicate payment route: ${route.id}.`);
                routeIds.add(route.id);
                return { ...route, chainLabel: paymentChain.displayName };
            }).filter(route => route.assets.length > 0 && route.wallets.length > 0));
    }

    getPreferredPaymentSelection(checkout: InitOptions, routes: PaymentRoute[]): PaymentSelection | undefined {
        for (const paymentChain of this.paymentChains.values()) {
            const chainRoutes = routes.filter(route => route.chain === paymentChain.chainId);
            const selection = paymentChain.getPreferredPaymentSelection(checkout, chainRoutes);
            const route = chainRoutes.find(candidate => candidate.id === selection?.route);
            if (selection && route?.assets.some(asset => asset.id === selection.asset) &&
                route.wallets.some(wallet => wallet.id === selection.wallet)) return selection;
        }
        return undefined;
    }

    captureCheckoutConfiguration(checkout: InitOptions): InitOptions {
        const chainConfiguration = Object.assign({}, ...[...this.paymentChains.values()]
            .map(paymentChain => paymentChain.captureChainConfiguration(checkout)));
        // Ignore unregistered chain configuration (including live providers). Only the
        // owning chain may interpret/copy it; core owns these common checkout fields.
        const sharedConfiguration = { branding: checkout.branding, theme: checkout.theme, receipt: checkout.receipt,
            rememberWallet: checkout.rememberWallet, mode: checkout.mode, donationDefaultAmount: checkout.donationDefaultAmount };
        return { merchantWalletAddress: checkout.merchantWalletAddress, ...JSON.parse(JSON.stringify(sharedConfiguration)), ...chainConfiguration,
            onPaymentComplete: checkout.onPaymentComplete };
    }
}
