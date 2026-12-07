import { EvmWalletType } from '../../types/payment';
import { EVM_WALLETS } from '../../adapters/evmWallets';
import * as React from 'react';
import { EthereumCheckoutConfig, EthereumPaymentAsset, EthereumNetwork } from '../../types/payment';
import { ETHEREUM_NETWORKS } from '../../config/ethereum';
import { resolveEthereumAssets, createEthereumPaymentResult } from '../../utils/ethereumPayment';
import { submitEthereumPayment } from '../../adapters/ethereumPayment';
import EvmPaymentAdapter, { EvmPaymentAdapterProps } from './EvmPaymentAdapter';

type Props = Pick<EvmPaymentAdapterProps<EthereumPaymentAsset, EthereumNetwork>,
    'mode' | 'donationDefaultAmount' | 'receipt' | 'onPaymentComplete' | 'onBusyChange' | 'children'> & { config: EthereumCheckoutConfig; wallet?: EvmWalletType };

export default function EthereumPaymentAdapter({ config, wallet = 'metamask', ...props }: Props) {
    const network = config.network || 'mainnet';
    const assets = React.useMemo(() => resolveEthereumAssets(config.assets, network), [config.assets, network]);
    return <EvmPaymentAdapter {...props} assets={assets} network={network}
        networkLabel={ETHEREUM_NETWORKS[network].label} walletLabel={config.walletProvider ? "Connected wallet" : EVM_WALLETS[wallet].label} recipient={config.merchantWalletAddress}
        submit={(asset, receipt, cancelled) => submitEthereumPayment({ ...config }, asset, receipt, cancelled, wallet)}
        createResult={(payment, index) => createEthereumPaymentResult(payment.hash, payment.network, payment.asset, payment.receipt, index)} />;
}
