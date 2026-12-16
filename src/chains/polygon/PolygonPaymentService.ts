import { EvmPaymentService } from '../evm/EvmPaymentService';
import type { PolygonCheckoutConfig, PolygonPaymentAsset, PolygonNetwork, PolygonPaymentResult, EvmWalletType } from '../../types/payment';
import type { PendingEvmPayment } from '../../adapters/evmTransfer';
import { submitPolygonPayment } from '../../adapters/polygonPayment';
import { createPolygonPaymentResult } from '../../utils/evmPayment';
import { POLYGON_NETWORKS } from '../../config/polygon';

export class PolygonPaymentService extends EvmPaymentService<PolygonPaymentAsset, PolygonNetwork, PolygonPaymentResult> {
    private readonly configuration: PolygonCheckoutConfig;
    protected readonly networkLabel: string;
    constructor(configuration: PolygonCheckoutConfig, private readonly wallet: EvmWalletType = 'metamask') {
        super();
        this.configuration = { ...configuration, assets: configuration.assets.map(asset => ({ ...asset })),
            wallets: configuration.wallets && [...configuration.wallets] };
        this.networkLabel = POLYGON_NETWORKS[configuration.network || 'mainnet'].label;
    }
    protected submitTokenTransfer(asset: PolygonPaymentAsset, receipt: string, cancelled: () => boolean) {
        return submitPolygonPayment(this.configuration, asset, receipt, cancelled, this.wallet);
    }
    protected createPaymentResult(payment: PendingEvmPayment<PolygonPaymentAsset, PolygonNetwork>, index: number) {
        return createPolygonPaymentResult(payment.hash, payment.network, payment.asset, payment.receipt, index);
    }
}
