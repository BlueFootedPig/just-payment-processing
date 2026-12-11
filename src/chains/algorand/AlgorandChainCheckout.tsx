import React from 'react';
import type { PaymentChainCheckoutAdapterProps } from '../../Components/PaymentPopup/PaymentChainCheckoutAdapter';
import AlgorandPaymentAdapter from '../../Components/PaymentPopup/AlgorandPaymentAdapter';
import type { AlgorandWalletType } from '../../types/payment';
import type { AlgorandCheckoutConfiguration } from './AlgorandPaymentChain';

export default function AlgorandChainCheckout({ configuration, checkout, selection, isOpen, children }:
    PaymentChainCheckoutAdapterProps<AlgorandCheckoutConfiguration>) {
    return <AlgorandPaymentAdapter {...checkout} {...configuration} isOpen={isOpen}
        walletType={selection.wallet as AlgorandWalletType}>{children}</AlgorandPaymentAdapter>;
}
