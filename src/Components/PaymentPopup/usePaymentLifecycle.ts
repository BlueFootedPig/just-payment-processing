import * as React from 'react';
import type { PaymentLifecycleContract } from '../../core/payments/PaymentLifecycle';

/** React observes the application service; it does not submit or poll payments. */
export function usePaymentLifecycle<TRequest, TResult>(service: PaymentLifecycleContract<TRequest, TResult>, onComplete?: (result: TResult) => void) {
    const state = React.useSyncExternalStore(service.subscribeToPaymentState, service.getPaymentState, service.getPaymentState);
    const mounted = React.useRef(false);
    const activeService = React.useRef(service);
    const notifiedService = React.useRef<PaymentLifecycleContract<TRequest, TResult>>();
    const [notificationError, setNotificationError] = React.useState('');
    React.useEffect(() => {
        mounted.current = true;
        activeService.current = service;
        setNotificationError('');
        return () => {
            mounted.current = false;
            // StrictMode immediately reattaches effects; a true unmount disposes monitoring.
            queueMicrotask(() => { if (!mounted.current || activeService.current !== service) service.dispose(); });
        };
    }, [service]);
    React.useEffect(() => {
        if (!state.result || notifiedService.current === service) return;
        notifiedService.current = service;
        try { onComplete?.(state.result); }
        catch { setNotificationError(`Payment confirmed. Merchant notification failed. Keep transaction ${state.transactionId || ''}.`); }
    }, [service, state.result, state.transactionId, onComplete]);
    return notificationError ? { ...state, status: notificationError } : state;
}
