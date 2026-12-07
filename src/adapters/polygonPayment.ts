import { PolygonCheckoutConfig, PolygonNetwork, PolygonPaymentAsset, EvmWalletType } from '../types/payment';
import { getEvmWalletProvider } from './evmWallets';
import { POLYGON_NETWORKS } from '../config/polygon';
import { resolvePolygonAssets } from '../utils/evmPayment';
import { PendingEvmPayment, submitEvmPayment, verifyEvmPayment } from './evmTransfer';

export type PendingPolygonPayment = PendingEvmPayment<PolygonPaymentAsset, PolygonNetwork>;
export const verifyPolygonPayment = verifyEvmPayment;

export async function submitPolygonPayment(config: PolygonCheckoutConfig, asset: PolygonPaymentAsset,
    receipt: string, isCancelled: () => boolean, wallet: EvmWalletType = 'injected'): Promise<PendingPolygonPayment> {
    const network = config.network || 'mainnet';
    if (!resolvePolygonAssets([asset], network).length) throw new Error('Unsupported Polygon asset configuration.');
    const provider = config.walletProvider || await getEvmWalletProvider(wallet);
    return submitEvmPayment(config, asset, network, POLYGON_NETWORKS[network], provider, receipt, isCancelled);
}
