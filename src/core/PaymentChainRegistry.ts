import type { InitOptions } from './JustPaymentClient';
import type { PaymentChain } from '../types/payment';
import type { PaymentChainDefinition, PaymentRoute, PaymentSelection } from './PaymentChainDefinition';
import { assertAcceptedPayment } from './AcceptedPayments';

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
        checkout = this.resolveCheckoutConfiguration(checkout);
        const routeIds = new Set<string>();
        return [...this.paymentChains.values()].flatMap(paymentChain =>
            paymentChain.getConfiguredPaymentRoutes(checkout).map(route => {
                if (route.chain !== paymentChain.chainId) throw new Error('Payment route belongs to a different blockchain.');
                if (routeIds.has(route.id)) throw new Error(`Duplicate payment route: ${route.id}.`);
                routeIds.add(route.id);
                return { ...route, chainLabel: paymentChain.displayName };
            }).filter(route => route.assets.length > 0 && route.wallets.length > 0));
    }

    /** Only the chain interprets its protocols and asset identifiers. Advanced sections stay available. */
    resolveCheckoutConfiguration(checkout: InitOptions): InitOptions {
        if (checkout.payments === undefined && checkout.wallets === undefined) return checkout;
        const { payments = [], wallets = [], environment = 'mainnet', ...shared } = checkout;
        if (!Array.isArray(payments) || !Array.isArray(wallets)) throw new Error('Payments and receiving wallets must be arrays.');
        if (environment !== 'mainnet' && environment !== 'testnet') throw new Error('Unsupported payment environment.');
        payments.forEach(assertAcceptedPayment);
        const seen = new Set<string>();
        const result = { ...shared };
        const matched = new Set<number>();
        for (const wallet of wallets) {
            if (!wallet || typeof wallet.address !== 'string' || !wallet.address.trim()) throw new Error('Each receiving wallet needs a chain and address.');
            if (seen.has(wallet.chain)) throw new Error(`Duplicate receiving wallet for ${wallet.chain}.`);
            seen.add(wallet.chain);
            const chain = this.paymentChains.get(wallet.chain);
            if (!chain?.configureAcceptedPayments) throw new Error(`No simple payment configuration for blockchain: ${wallet.chain}.`);
            const receivingWallet = { ...wallet, address: wallet.address.trim() };
            const configuration = chain.configureAcceptedPayments(payments, receivingWallet, environment);
            for (const [key, value] of Object.entries(configuration)) {
                const original = (shared as unknown as Record<string, unknown>)[key];
                if (original !== undefined && !(key === 'merchantWalletAddress' && original === '')) {
                    throw new Error(`Do not combine simple receiving wallets with the advanced ${key} field for the same chain.`);
                }
                (result as unknown as Record<string, unknown>)[key] = value;
            }
            payments.forEach((payment, index) => {
                const singlePayment = chain.configureAcceptedPayments!([payment], receivingWallet, environment);
                if (chain.getConfiguredPaymentRoutes({ merchantWalletAddress: '', ...singlePayment }).some(route => route.assets.length > 0)) matched.add(index);
            });
        }
        if (wallets.length) payments.forEach((payment, index) => {
            if (!matched.has(index)) throw new Error(`No issuer-supported payment route for ${payment.peg ?? payment.asset} at amount ${payment.amount}.`);
        });
        return result;
    }

    getPreferredPaymentSelection(checkout: InitOptions, routes: PaymentRoute[]): PaymentSelection | undefined {
        checkout = this.resolveCheckoutConfiguration(checkout);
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
        checkout = this.resolveCheckoutConfiguration(checkout);
        const chainConfiguration = Object.assign({}, ...[...this.paymentChains.values()]
            .map(paymentChain => paymentChain.captureChainConfiguration(checkout)));
        // Ignore unregistered chain configuration (including live providers). Only the
        // owning chain may interpret/copy it; core owns these common checkout fields.
        const sharedConfiguration = { branding: checkout.branding, theme: checkout.theme, receipt: checkout.receipt,
            rememberWallet: checkout.rememberWallet, mode: checkout.mode, donationDefaultAmount: checkout.donationDefaultAmount, locale: checkout.locale };
        return { merchantWalletAddress: checkout.merchantWalletAddress, ...JSON.parse(JSON.stringify(sharedConfiguration)), ...chainConfiguration,
            onPaymentComplete: checkout.onPaymentComplete };
    }
}
