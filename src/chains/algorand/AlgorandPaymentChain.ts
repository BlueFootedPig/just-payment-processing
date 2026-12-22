import { AlgorandPaymentService } from './AlgorandPaymentService';
import type { AlgorandPaymentRequest, AlgorandPaymentRuntime } from './AlgorandPaymentService';
import type { InitOptions } from '../../core/JustPaymentClient';
import type { PaymentChainDefinition, PaymentRoute, PaymentSelection } from '../../core/PaymentChainDefinition';
import type { AlgorandNetwork, PaymentAsset } from '../../types/payment';
import { resolvePaymentAssets, toAtomicUnits } from '../../utils/paymentAssets';
import { AlgorandWalletPreferences, emptyAlgorandWalletPreferences } from '../../core/payments/AlgorandWalletPreferences';
import { isValidAddress } from 'algosdk';
import { createAlgorandStablecoinPayment } from '../../config/stablecoins';
import { ALGORAND_STABLECOINS } from './algorandStablecoins';
import { selectAcceptedStablecoins, AcceptedPayment, ReceivingWallet, PaymentEnvironment } from '../../core/AcceptedPayments';

export interface AlgorandCheckoutConfiguration {
    merchantWalletAddress: string;
    assets: PaymentAsset[];
    network: AlgorandNetwork;
}

export class AlgorandPaymentChain implements PaymentChainDefinition<AlgorandCheckoutConfiguration, AlgorandPaymentRequest, AlgorandPaymentRuntime> {
    constructor(private readonly walletPreferences: AlgorandWalletPreferences = emptyAlgorandWalletPreferences) { }
    createPaymentLifecycle(configuration: AlgorandCheckoutConfiguration, runtime: AlgorandPaymentRuntime) {
        return new AlgorandPaymentService(configuration, runtime);
    }
    readonly chainId = 'algorand' as const;
    readonly displayName = 'Algorand';

    configureAcceptedPayments(payments: readonly AcceptedPayment[], wallet: ReceivingWallet, environment: PaymentEnvironment): Partial<InitOptions> {
        if (!isValidAddress(wallet.address)) throw new Error('Enter a valid Algorand receiving address.');
        const network = environment === 'testnet' ? 'testnet' : 'mainnet';
        const catalog = Object.values(ALGORAND_STABLECOINS).filter(token => token.assetIds[network] !== undefined)
            .map(token => ({ ...token.metadata, decimals: token.decimals, issuerSupported: true, defaultForPeg: true,
                assetId: token.assetIds[network]! }));
        return { merchantWalletAddress: wallet.address, network, assets: selectAcceptedStablecoins(catalog, payments)
            .map(({ token, amount }) => ({ symbol: token.symbol, name: token.name, decimals: token.decimals, amount, assetIds: { [network]: token.assetId } })) };
    }

    createTestCheckoutConfiguration(receiverAddress: string): InitOptions {
        if (!isValidAddress(receiverAddress)) throw new Error('Enter a valid Algorand receiving address.');
        return { merchantWalletAddress: receiverAddress, network: 'testnet',
            assets: [createAlgorandStablecoinPayment('USDC', '1.00')] };
    }

    getTransactionExplorerUrl(network: string, transactionId: string): string | undefined {
        return network === 'mainnet' || network === 'testnet'
            ? `https://lora.algokit.io/${network}/transaction/${encodeURIComponent(transactionId)}` : undefined;
    }

    getConfiguredPaymentRoutes(checkout: InitOptions): PaymentRoute[] {
        if (!checkout.merchantWalletAddress?.trim()) return [];
        const networks = checkout.network ? [checkout.network] : ['testnet', 'mainnet'] as const;
        return networks.flatMap(network => {
            if (network !== 'testnet' && network !== 'mainnet') return [];
            const seenAssetIds = new Set<number>();
            const assets = resolvePaymentAssets(checkout.assets, network).flatMap(asset => {
                if (!Number.isSafeInteger(asset.assetId) || asset.assetId < 0 ||
                    !Number.isInteger(asset.decimals) || asset.decimals < 0 || asset.decimals > 19) return [];
                try { toAtomicUnits(asset.amount, asset.decimals); } catch { return []; }
                if (seenAssetIds.has(asset.assetId)) return [];
                seenAssetIds.add(asset.assetId);
                return [{ id: asset.key, label: asset.name, symbol: asset.symbol, amount: asset.amount }];
            });
            return assets.length ? [{ id: `${this.chainId}:${network}`, chain: this.chainId, chainLabel: this.displayName,
                network, label: `Algorand ${network === 'testnet' ? 'TestNet' : 'MainNet'}`, assets,
                wallets: [{ id: 'pera', label: 'Pera Wallet' }, { id: 'exodus', label: 'Exodus' }],
                recipient: checkout.merchantWalletAddress }] : [];
        });
    }

    createPaymentConfiguration(checkout: InitOptions, route: PaymentRoute, selection: PaymentSelection): AlgorandCheckoutConfiguration {
        const configuredRoute = this.getConfiguredPaymentRoutes(checkout).find(candidate => candidate.id === route.id);
        if (route.chain !== this.chainId || selection.route !== route.id || !configuredRoute ||
            !configuredRoute.wallets.some(wallet => wallet.id === selection.wallet) ||
            !configuredRoute.assets.some(asset => asset.id === selection.asset)) {
            throw new Error('Selected Algorand payment route, wallet or ASA is not configured.');
        }
        const network = configuredRoute.network as AlgorandNetwork;
        const asset = resolvePaymentAssets(checkout.assets, network).find(candidate => candidate.key === selection.asset)!;
        return { merchantWalletAddress: checkout.merchantWalletAddress, network,
            assets: [{ symbol: asset.symbol, amount: asset.amount, decimals: asset.decimals,
                name: asset.name, assetIds: { [network]: asset.assetId } }] };
    }

    captureChainConfiguration(checkout: InitOptions): Partial<InitOptions> {
        return { merchantWalletAddress: checkout.merchantWalletAddress, network: checkout.network,
            assets: checkout.assets?.map(asset => 'assetIds' in asset
                ? { ...asset, assetIds: { ...asset.assetIds } } : { ...asset }) };
    }

    getPreferredPaymentSelection(checkout: InitOptions, routes: PaymentRoute[]): PaymentSelection | undefined {
        if (checkout.rememberWallet === false) return undefined;
        const preferredNetwork = this.walletPreferences.getPreferredNetwork('testnet');
        const route = routes.find(candidate => candidate.chain === this.chainId && candidate.network === preferredNetwork)
            || (routes[0]?.chain === this.chainId ? routes[0] : undefined);
        if (!route) return undefined;
        const wallet = this.walletPreferences.findRememberedWallet(route.network as AlgorandNetwork)?.walletType;
        return { route: route.id, asset: route.assets[0].id,
            wallet: route.wallets.find(candidate => candidate.id === wallet)?.id || route.wallets[0].id };
    }
}
