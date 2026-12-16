import { SolanaPaymentService } from './SolanaPaymentService';
import type { SolanaPaymentRequest, SolanaPaymentRuntime } from './SolanaPaymentService';
import type { InitOptions } from '../../core/JustPaymentClient';
import type { PaymentChainDefinition, PaymentRoute, PaymentSelection } from '../../core/PaymentChainDefinition';
import type { SolanaCheckoutConfig } from '../../types/payment';
import { resolveSolanaAsset, isValidSolanaAddress } from '../../utils/solanaAssets';
import { createSolanaStablecoinPayment } from '../../config/stablecoins';

export class SolanaPaymentChain implements PaymentChainDefinition<SolanaCheckoutConfig, SolanaPaymentRequest, SolanaPaymentRuntime> {
    createPaymentLifecycle(configuration: SolanaCheckoutConfig, runtime: SolanaPaymentRuntime = {}) {
        return new SolanaPaymentService(configuration, runtime);
    }
    readonly chainId = 'solana' as const;
    readonly displayName = 'Solana';

    createTestCheckoutConfiguration(receiverAddress: string): InitOptions {
        if (!isValidSolanaAddress(receiverAddress)) throw new Error('Enter a valid Solana receiving address.');
        return { merchantWalletAddress: '', solana: { merchantWalletAddress: receiverAddress, network: 'devnet',
            assets: [createSolanaStablecoinPayment('USDC', '1.00', 'devnet')] } };
    }

    getTransactionExplorerUrl(network: string, transactionId: string): string | undefined {
        if (network !== 'mainnet-beta' && network !== 'devnet') return undefined;
        return `https://explorer.solana.com/tx/${encodeURIComponent(transactionId)}${network === 'devnet' ? '?cluster=devnet' : ''}`;
    }

    getConfiguredPaymentRoutes(checkout: InitOptions): PaymentRoute[] {
        if (!checkout.solana?.merchantWalletAddress?.trim()) return [];
        const configuration = checkout.solana;
        const network = configuration.network || 'mainnet-beta';
        const seenMints = new Set<string>();
        const assets = (configuration.assets || []).flatMap(original => {
            const asset = resolveSolanaAsset(original, network);
            if (!asset || seenMints.has(asset.mint)) return [];
            seenMints.add(asset.mint);
            return [{ id: asset.mint, label: asset.name || asset.symbol, symbol: asset.symbol, amount: asset.amount }];
        });
        return assets.length ? [{ id: `${this.chainId}:${network}`, chain: this.chainId, chainLabel: this.displayName,
            network, label: `Solana ${network === 'devnet' ? 'Devnet' : 'Mainnet'}`, assets,
            wallets: [{ id: 'solana-pay', label: 'Solana Pay wallet' }], recipient: configuration.merchantWalletAddress }] : [];
    }

    createPaymentConfiguration(checkout: InitOptions, route: PaymentRoute, selection: PaymentSelection): SolanaCheckoutConfig {
        const configuredRoute = this.getConfiguredPaymentRoutes(checkout).find(candidate => candidate.id === route.id);
        const asset = configuredRoute?.assets.find(candidate => candidate.id === selection.asset);
        if (route.chain !== this.chainId || selection.route !== route.id || !configuredRoute || !asset ||
            !configuredRoute.wallets.some(wallet => wallet.id === selection.wallet)) {
            throw new Error('Selected Solana payment route, wallet or token mint is not configured.');
        }
        const configuration = checkout.solana!;
        const selectedMint = configuration.assets.map(original => resolveSolanaAsset(original, configuration.network || 'mainnet-beta'))
            .find(candidate => candidate?.mint === selection.asset)!;
        return { ...configuration, assets: [{ ...selectedMint }] };
    }

    captureChainConfiguration(checkout: InitOptions): Partial<InitOptions> {
        return { solana: checkout.solana && { ...checkout.solana, assets: (checkout.solana.assets || []).map(asset => ({ ...asset })) } };
    }

    getPreferredPaymentSelection(_checkout: InitOptions, _routes: PaymentRoute[]): undefined { return undefined; }
}
