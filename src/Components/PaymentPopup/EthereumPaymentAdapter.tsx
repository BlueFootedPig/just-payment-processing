import { EvmWalletType } from '../../types/payment';
import { EVM_WALLETS } from '../../adapters/evmWallets';
import * as React from 'react';
import { EthereumCheckoutConfig, EthereumPaymentAsset, EthereumNetwork } from '../../types/payment';
import { ETHEREUM_NETWORKS } from '../../config/ethereum';
import { resolveEthereumAssets } from '../../utils/ethereumPayment';
import { EthereumPaymentChain } from '../../chains/ethereum/EthereumPaymentChain';
import EvmPaymentAdapter, { EvmPaymentAdapterProps } from './EvmPaymentAdapter';

type Props = Pick<EvmPaymentAdapterProps<EthereumPaymentAsset, EthereumNetwork>,
    'mode' | 'donationDefaultAmount' | 'receipt' | 'onPaymentComplete' | 'onBusyChange' | 'children'> & { config: EthereumCheckoutConfig; wallet?: EvmWalletType };

export default function EthereumPaymentAdapter({ config, wallet = 'metamask', ...props }: Props) {
    const network = config.network || 'mainnet';
    const assets = React.useMemo(() => resolveEthereumAssets(config.assets, network), [config.assets, network]);
    const paymentService = React.useMemo(() => new EthereumPaymentChain().createPaymentLifecycle(config, wallet), [config.merchantWalletAddress, config.network, config.rpcUrl, config.walletProvider, wallet]);
    return <EvmPaymentAdapter {...props} assets={assets} network={network}
        networkLabel={ETHEREUM_NETWORKS[network].label} walletLabel={config.walletProvider ? "Connected wallet" : EVM_WALLETS[wallet].label} recipient={config.merchantWalletAddress}
        paymentService={paymentService} />;
}
