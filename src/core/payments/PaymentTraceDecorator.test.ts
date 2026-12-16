// @vitest-environment node
import { expect, test, vi } from 'vitest';
import { PaymentLifecycle } from './PaymentLifecycle';
import type { PaymentLifecycleContract } from './PaymentLifecycle';
import { PaymentTraceDecorator } from './PaymentTraceDecorator';
import type { PaymentTraceEvent } from './PaymentTraceDecorator';

type Request = { asset: { symbol: string; amount: string; decimals: number; contract: string }; receipt?: string; privateKey?: string };
class FixturePayment extends PaymentLifecycle<Request, string> {
    submissions = 0;
    protected async executePayment(_request: Request) {
        this.submissions++;
        this.updatePaymentState({ phase: 'confirming', transactionId: 'fixture-transaction' });
        this.updatePaymentState({ phase: 'confirmed', busy: false, success: true, result: 'fixture-result' });
    }
}
const input: Request = { asset: { symbol: 'USDC', amount: '1.25', decimals: 6, contract: 'public-contract' },
    receipt: 'private invoice', privateKey: 'never record this' };
const context = { chain: 'fixture', network: 'testnet', recipient: 'public-recipient' };

test('stacked decorators preserve the payment interface and capture safe inputs/transitions/output for fixture tests', async () => {
    const inner = new FixturePayment();
    const events: PaymentTraceEvent[] = [];
    const outerEvents: PaymentTraceEvent[] = [];
    const payment: PaymentLifecycleContract<Request, string> = new PaymentTraceDecorator(
        new PaymentTraceDecorator(inner, context, event => { events.push(event); }), context,
        event => { outerEvents.push(event); });
    const observed = vi.fn(); const unsubscribe = payment.subscribeToPaymentState(observed);
    await payment.startPayment(input);
    expect(inner.submissions).toBe(1);
    expect(payment.getPaymentState()).toBe(inner.getPaymentState());
    expect(events.map(event => event.operation)).toEqual(['start-payment', 'payment-state', 'payment-state', 'payment-state', 'payment-returned']);
    expect(events[0]).toMatchObject({ ...context, asset: { symbol: 'USDC', amount: '1.25', decimals: 6, id: 'public-contract' } });
    expect(events.at(-1)).toMatchObject({ phase: 'confirmed', success: true, transactionId: 'fixture-transaction' });
    expect(outerEvents).toEqual(events);
    expect(JSON.stringify(events)).not.toMatch(/private invoice|never record this|privateKey|receipt|fixture-result/);
    expect(observed).toHaveBeenCalledTimes(3);
    // Recorded public inputs can seed an isolated unit test, never a production resubmission.
    const fixture = new FixturePayment();
    const recorded = events[0].asset!;
    await fixture.startPayment({ asset: { symbol: recorded.symbol!, amount: recorded.amount!, decimals: recorded.decimals!, contract: recorded.id! } });
    expect(fixture.getPaymentState()).toEqual(payment.getPaymentState());
    unsubscribe(); payment.dispose(); payment.dispose();
    expect(inner.isMonitoringStopped()).toBe(true);
    expect(events.filter(event => event.operation === 'dispose')).toHaveLength(1);
    expect(Object.isFrozen(events[0].asset)).toBe(true);
});

test('throwing and rejected telemetry sinks cannot prevent settlement, duplicate locks or disposal', async () => {
    for (const sink of [() => { throw new Error('logger failed'); }, async () => { throw new Error('bus failed'); }]) {
        const inner = new FixturePayment();
        const payment = new PaymentTraceDecorator(inner, context, sink);
        await payment.startPayment(input); await payment.startPayment(input);
        expect(payment.getPaymentState().success).toBe(true);
        expect(inner.submissions).toBe(1);
        payment.dispose();
        expect(inner.isMonitoringStopped()).toBe(true);
        await Promise.resolve();
    }
});

test('unexpected inner failures are rethrown without logging raw exception text', async () => {
    class BrokenPayment extends PaymentLifecycle<Request, string> {
        protected async executePayment() { throw new Error('credential in provider error'); }
    }
    const events: PaymentTraceEvent[] = [];
    const payment = new PaymentTraceDecorator(new BrokenPayment(), context, event => { events.push(event); });
    await expect(payment.startPayment(input)).rejects.toThrow('credential in provider error');
    expect(events.at(-1)?.operation).toBe('payment-threw');
    expect(JSON.stringify(events)).not.toContain('credential');
    payment.dispose();
});
