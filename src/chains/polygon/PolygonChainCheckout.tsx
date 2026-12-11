import React from 'react';
import type { PaymentChainCheckoutAdapterProps } from '../../Components/PaymentPopup/PaymentChainCheckoutAdapter';
import type { PolygonCheckoutConfig, EvmWalletType } from '../../types/payment';
import PolygonPaymentAdapter from '../../Components/PaymentPopup/PolygonPaymentAdapter';

export default function PolygonChainCheckout({ configuration, checkout, selection, children }: PaymentChainCheckoutAdapterProps<PolygonCheckoutConfig>) {
    return <PolygonPaymentAdapter config={configuration} wallet={selection.wallet as EvmWalletType}
        mode={checkout.mode} receipt={checkout.receipt} donationDefaultAmount={checkout.donationDefaultAmount}
        onBusyChange={() => {}}
        onPaymentComplete={checkout.onPaymentComplete}>{children}</PolygonPaymentAdapter>;
}
