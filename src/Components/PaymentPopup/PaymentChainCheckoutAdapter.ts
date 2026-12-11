import type React from 'react';
import type { InitOptions } from '../../core/JustPaymentClient';
import type { PaymentRoute, PaymentSelection } from '../../core/PaymentChainDefinition';
import type { PaymentFormProps } from './PaymentForm';

/** Shared React port; blockchain transaction construction remains in the chain adapter. */
export interface PaymentChainCheckoutAdapterProps<TConfiguration> {
    configuration: TConfiguration;
    checkout: InitOptions;
    selection: PaymentSelection;
    isOpen: boolean;
    children: (model: PaymentFormProps) => React.ReactElement | null;
}

export interface RegisteredPaymentChainCheckoutProps {
    checkout: InitOptions;
    route: PaymentRoute;
    selection: PaymentSelection;
    isOpen: boolean;
    children: (model: PaymentFormProps) => React.ReactElement | null;
}
