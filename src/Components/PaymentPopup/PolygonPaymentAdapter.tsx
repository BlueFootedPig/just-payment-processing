import { EvmWalletType } from '../../types/payment';
import { EVM_WALLETS } from '../../adapters/evmWallets';
import * as React from 'react';
import { PolygonCheckoutConfig, PolygonPaymentAsset, PolygonNetwork } from '../../types/payment';
import { POLYGON_NETWORKS } from '../../config/polygon';
import { resolvePolygonAssets, createPolygonPaymentResult } from '../../utils/evmPayment';
import { submitPolygonPayment } from '../../adapters/polygonPayment';
import EvmPaymentAdapter, { EvmPaymentAdapterProps } from './EvmPaymentAdapter';

type Props = Pick<EvmPaymentAdapterProps<PolygonPaymentAsset, PolygonNetwork>,
    'mode' | 'donationDefaultAmount' | 'receipt' | 'onPaymentComplete' | 'onBusyChange' | 'children'> & { config: PolygonCheckoutConfig; wallet?: EvmWalletType };

export default function PolygonPaymentAdapter({ config, wallet = 'metamask', ...props }: Props) {
    const network = config.network || 'mainnet';
    const assets = React.useMemo(() => resolvePolygonAssets(config.assets, network), [config.assets, network]);
    return <EvmPaymentAdapter {...props} assets={assets} network={network}
        networkLabel={POLYGON_NETWORKS[network].label} walletLabel={config.walletProvider ? "Connected wallet" : EVM_WALLETS[wallet].label} recipient={config.merchantWalletAddress}
        submit={(asset, receipt, cancelled) => submitPolygonPayment({ ...config }, asset, receipt, cancelled, wallet)}
        createResult={(payment, index) => createPolygonPaymentResult(payment.hash, payment.network, payment.asset, payment.receipt, index)} />;
}
