import { PolygonPaymentService } from './PolygonPaymentService';
import type { EvmWalletType } from '../../types/payment';
import type { InitOptions } from '../../core/JustPaymentClient';
import type { PolygonCheckoutConfig, PolygonPaymentAsset } from '../../types/payment';
import { resolvePolygonAssets } from '../../utils/evmPayment';
import { EvmPaymentChain } from '../evm/EvmPaymentChain';
import { createPolygonStablecoinPayment } from '../../config/polygon';
import { isEvmAddress } from '../../utils/evmPayment';
import { POLYGON_STABLECOINS } from './polygonConfiguration';
import { selectAcceptedStablecoins, AcceptedPayment, ReceivingWallet, PaymentEnvironment } from '../../core/AcceptedPayments';

export class PolygonPaymentChain extends EvmPaymentChain<PolygonPaymentAsset, PolygonCheckoutConfig> {
    createPaymentLifecycle(configuration: PolygonCheckoutConfig, wallet: EvmWalletType = 'metamask') {
        return new PolygonPaymentService(configuration, wallet);
    }
    readonly chainId = 'polygon' as const;
    readonly displayName = 'Polygon PoS';

    configureAcceptedPayments(payments: readonly AcceptedPayment[], wallet: ReceivingWallet, environment: PaymentEnvironment): Partial<InitOptions> {
        if (!isEvmAddress(wallet.address)) throw new Error('Enter a valid Polygon receiving address.');
        const network = environment === 'testnet' ? 'amoy' : 'mainnet';
        // The existing USDT/USDT0 and PoS DAI helpers remain explicit opt-ins, not issuer-native defaults.
        const catalog = Object.entries(POLYGON_STABLECOINS).flatMap(([symbol, token]) => {
            const contract = token.contracts[network];
            return contract ? [{ ...token, symbol, contract, issuerSupported: token.classification === 'native', defaultForPeg: token.classification === 'native' }] : [];
        });
        return { polygon: { merchantWalletAddress: wallet.address, network,
            assets: selectAcceptedStablecoins(catalog, payments).map(({ token, amount }) => ({
                symbol: token.symbol, name: token.name, contract: token.contract, decimals: token.decimals, amount })) } };
    }

    createTestCheckoutConfiguration(receiverAddress: string): InitOptions {
        if (!isEvmAddress(receiverAddress)) throw new Error('Enter a valid Polygon receiving address.');
        return { merchantWalletAddress: '', polygon: { merchantWalletAddress: receiverAddress, network: 'amoy',
            assets: [createPolygonStablecoinPayment('USDC', '1.00', 'amoy')] } };
    }

    getTransactionExplorerUrl(network: string, transactionId: string): string | undefined {
        const origin = network === 'mainnet' ? 'https://polygonscan.com' : network === 'amoy' ? 'https://amoy.polygonscan.com' : undefined;
        return origin && `${origin}/tx/${encodeURIComponent(transactionId)}`;
    }

    protected getChainConfiguration(checkout: InitOptions): PolygonCheckoutConfig | undefined { return checkout.polygon; }
    protected resolveConfiguredContracts(configuration: PolygonCheckoutConfig): PolygonPaymentAsset[] {
        return resolvePolygonAssets(configuration.assets || [], configuration.network || 'mainnet');
    }
    protected getNetworkLabel(network: string): string { return network === 'mainnet' ? 'Mainnet' : 'Amoy'; }
    captureChainConfiguration(checkout: InitOptions): Partial<InitOptions> {
        return { polygon: checkout.polygon && this.copyEvmChainConfiguration(checkout.polygon) };
    }
}
