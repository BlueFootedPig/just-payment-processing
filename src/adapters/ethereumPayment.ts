import { EthereumCheckoutConfig, EthereumNetwork, EthereumPaymentAsset, EvmWalletType } from '../types/payment';
import { ETHEREUM_NETWORKS } from '../config/ethereum';
import { resolveEthereumAssets } from '../utils/ethereumPayment';
import { PendingEvmPayment, submitEvmPayment, verifyEvmPayment } from './evmTransfer';
import { getEvmWalletProvider } from './evmWallets';

export type PendingEthereumPayment = PendingEvmPayment<EthereumPaymentAsset, EthereumNetwork>;
export const verifyEthereumPayment = verifyEvmPayment;

export async function submitEthereumPayment(config: EthereumCheckoutConfig, asset: EthereumPaymentAsset,
    receipt: string, isCancelled: () => boolean, wallet: EvmWalletType = 'metamask'): Promise<PendingEthereumPayment> {
    const network = config.network || 'mainnet';
    if (!resolveEthereumAssets([asset], network).length) throw new Error('Unsupported Ethereum asset configuration.');
    const provider = config.walletProvider || await getEvmWalletProvider(wallet);
    return submitEvmPayment(config, asset, network, ETHEREUM_NETWORKS[network], provider, receipt, isCancelled);
}
