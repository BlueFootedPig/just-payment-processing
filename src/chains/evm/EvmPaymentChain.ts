import type { EvmPaymentService, EvmPaymentRequest } from './EvmPaymentService';
import type { InitOptions } from '../../core/JustPaymentClient';
import type { PaymentChainDefinition, PaymentRoute, PaymentSelection, PaymentWalletOption } from '../../core/PaymentChainDefinition';
import type { EvmWalletProvider, EvmWalletType, PaymentChain } from '../../types/payment';
import { EVM_WALLETS } from '../../config/evmWallets';
import type { EvmPaymentAsset } from '../../utils/evmPayment';

interface EvmCheckoutConfiguration<TAsset extends EvmPaymentAsset> {
    merchantWalletAddress: string;
    assets: TAsset[];
    network?: string;
    walletProvider?: EvmWalletProvider;
    wallets?: EvmWalletType[];
}

/** EVM chains share contract/wallet semantics; their own classes supply network and token rules. */
export abstract class EvmPaymentChain<TAsset extends EvmPaymentAsset,
    TConfiguration extends EvmCheckoutConfiguration<TAsset>> implements PaymentChainDefinition<TConfiguration, EvmPaymentRequest<TAsset>, EvmWalletType | undefined> {
    abstract createPaymentLifecycle(configuration: TConfiguration, wallet?: EvmWalletType): EvmPaymentService<TAsset, string>;
    abstract readonly chainId: PaymentChain;
    abstract readonly displayName: string;
    protected abstract getChainConfiguration(checkout: InitOptions): TConfiguration | undefined;
    protected abstract resolveConfiguredContracts(configuration: TConfiguration): TAsset[];
    protected abstract getNetworkLabel(network: string): string;
    abstract captureChainConfiguration(checkout: InitOptions): Partial<InitOptions>;

    getConfiguredPaymentRoutes(checkout: InitOptions): PaymentRoute[] {
        const configuration = this.getChainConfiguration(checkout);
        if (!configuration?.merchantWalletAddress?.trim()) return [];
        const network = configuration.network || 'mainnet';
        const wallets = this.getCompatibleWallets(configuration);
        const assets = this.resolveConfiguredContracts(configuration).map(asset => ({
            id: asset.contract.toLowerCase(), label: asset.name || asset.symbol,
            symbol: asset.symbol, amount: asset.amount
        }));
        return assets.length && wallets.length ? [{ id: `${this.chainId}:${network}`, chain: this.chainId,
            chainLabel: this.displayName, network, label: `${this.displayName} ${this.getNetworkLabel(network)}`,
            assets, wallets, recipient: configuration.merchantWalletAddress }] : [];
    }

    createPaymentConfiguration(checkout: InitOptions, route: PaymentRoute, selection: PaymentSelection): TConfiguration {
        const configuredRoute = this.getConfiguredPaymentRoutes(checkout).find(candidate => candidate.id === route.id);
        const asset = configuredRoute?.assets.find(candidate => candidate.id === selection.asset);
        if (route.chain !== this.chainId || selection.route !== route.id || !configuredRoute || !asset ||
            !configuredRoute.wallets.some(wallet => wallet.id === selection.wallet)) {
            throw new Error(`Selected ${this.displayName} payment route, wallet or token contract is not configured.`);
        }
        const configuration = this.getChainConfiguration(checkout)!;
        const selectedContract = this.resolveConfiguredContracts(configuration).find(contract => contract.contract.toLowerCase() === selection.asset)!;
        return { ...configuration, wallets: configuration.wallets && [...configuration.wallets],
            assets: [{ ...selectedContract }] };
    }

    getPreferredPaymentSelection(_checkout: InitOptions, _routes: PaymentRoute[]): undefined { return undefined; }

    protected copyEvmChainConfiguration(configuration: TConfiguration): TConfiguration {
        return { ...configuration, assets: (configuration.assets || []).map(asset => ({ ...asset })),
            wallets: configuration.wallets && [...configuration.wallets] };
    }

    private getCompatibleWallets(configuration: TConfiguration): PaymentWalletOption[] {
        const allowedWallets = configuration.wallets ?? ['metamask', 'coinbase', 'rabby'];
        if (configuration.walletProvider && allowedWallets.length) return [{ id: 'custom', label: 'Connected wallet' }];
        return [...new Set(allowedWallets)]
            .filter(wallet => Object.prototype.hasOwnProperty.call(EVM_WALLETS, wallet))
            .map(wallet => ({ id: wallet, label: EVM_WALLETS[wallet as EvmWalletType].label }));
    }
}
