import type { PaymentClock } from '../core/payments/PaymentLifecycle';
export const systemPaymentClock: PaymentClock = {
    now: () => Date.now(),
    wait: milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
};
