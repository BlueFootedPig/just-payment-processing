import React from 'react';
import type { PaymentChainCheckoutAdapterProps } from '../../Components/PaymentPopup/PaymentChainCheckoutAdapter';
import type { EthereumCheckoutConfig, EvmWalletType } from '../../types/payment';
import EthereumPaymentAdapter from '../../Components/PaymentPopup/EthereumPaymentAdapter';

export default function EthereumChainCheckout({ configuration, checkout, selection, children }: PaymentChainCheckoutAdapterProps<EthereumCheckoutConfig>) {
    return <EthereumPaymentAdapter config={configuration} wallet={selection.wallet as EvmWalletType}
        mode={checkout.mode} receipt={checkout.receipt} donationDefaultAmount={checkout.donationDefaultAmount}
        onBusyChange={() => {}}
        onPaymentComplete={checkout.onPaymentComplete}>{children}</EthereumPaymentAdapter>;
}
