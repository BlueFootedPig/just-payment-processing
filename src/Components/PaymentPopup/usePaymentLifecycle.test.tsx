import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { PaymentLifecycle } from '../../core/payments/PaymentLifecycle';
import { usePaymentLifecycle } from './usePaymentLifecycle';

class TestPaymentService extends PaymentLifecycle<string, string> {
    protected async executePayment(id: string) {
        this.updatePaymentState({ phase: 'confirmed', busy: false, success: true, transactionId: id, result: id });
    }
}

test('StrictMode observers notify once per service and dispose a replaced service without stopping its replacement', async () => {
    const first = new TestPaymentService(); const second = new TestPaymentService(); const complete = vi.fn();
    function Observer({ service }: { service: TestPaymentService }) {
        const state = usePaymentLifecycle(service, complete);
        return <p>{state.phase}</p>;
    }
    const view = render(<React.StrictMode><Observer service={first} /></React.StrictMode>);
    await act(async () => { await first.startPayment('first'); });
    expect(complete).toHaveBeenCalledOnce();
    expect(screen.getByText('confirmed')).toBeInTheDocument();
    view.rerender(<React.StrictMode><Observer service={second} /></React.StrictMode>);
    await act(async () => { await second.startPayment('second'); });
    expect(complete).toHaveBeenCalledTimes(2);
    expect(first.isMonitoringStopped()).toBe(true);
    expect(second.isMonitoringStopped()).toBe(false);
    view.unmount(); await Promise.resolve();
    expect(second.isMonitoringStopped()).toBe(true);
});
