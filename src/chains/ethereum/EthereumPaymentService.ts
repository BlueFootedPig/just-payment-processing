import { EvmPaymentService } from '../evm/EvmPaymentService';
import type { EthereumCheckoutConfig, EthereumPaymentAsset, EthereumNetwork, EthereumPaymentResult, EvmWalletType } from '../../types/payment';
import type { PendingEvmPayment } from '../../adapters/evmTransfer';
import { submitEthereumPayment } from '../../adapters/ethereumPayment';
import { createEthereumPaymentResult } from '../../utils/ethereumPayment';
import { ETHEREUM_NETWORKS } from '../../config/ethereum';

export class EthereumPaymentService extends EvmPaymentService<EthereumPaymentAsset, EthereumNetwork, EthereumPaymentResult> {
    private readonly configuration: EthereumCheckoutConfig;
    protected readonly networkLabel: string;
    constructor(configuration: EthereumCheckoutConfig, private readonly wallet: EvmWalletType = 'metamask') {
        super();
        this.configuration = { ...configuration, assets: configuration.assets.map(asset => ({ ...asset })),
            wallets: configuration.wallets && [...configuration.wallets] };
        this.networkLabel = ETHEREUM_NETWORKS[configuration.network || 'mainnet'].label;
    }
    protected submitTokenTransfer(asset: EthereumPaymentAsset, receipt: string, cancelled: () => boolean) {
        return submitEthereumPayment(this.configuration, asset, receipt, cancelled, this.wallet);
    }
    protected createPaymentResult(payment: PendingEvmPayment<EthereumPaymentAsset, EthereumNetwork>, index: number) {
        return createEthereumPaymentResult(payment.hash, payment.network, payment.asset, payment.receipt, index);
    }
}
