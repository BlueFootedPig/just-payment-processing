import React from 'react';
import type { PaymentChainCheckoutAdapterProps } from '../../Components/PaymentPopup/PaymentChainCheckoutAdapter';
import type { SolanaCheckoutConfig } from '../../types/payment';
import SolanaPaymentAdapter from '../../Components/PaymentPopup/SolanaPaymentAdapter';

export default function SolanaChainCheckout({ configuration, checkout, children }: PaymentChainCheckoutAdapterProps<SolanaCheckoutConfig>) {
    return <SolanaPaymentAdapter {...configuration} mode={checkout.mode} receipt={checkout.receipt}
        donationDefaultAmount={checkout.donationDefaultAmount} onPaymentComplete={checkout.onPaymentComplete}>{children}</SolanaPaymentAdapter>;
}
