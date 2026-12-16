import type { PaymentLifecycleContract, PaymentPhase } from './PaymentLifecycle';

export interface PaymentTraceContext { chain: string; network: string; recipient: string }
export interface PaymentTraceEvent {
    readonly sequence: number;
    readonly operation: 'start-payment' | 'payment-state' | 'payment-returned' | 'payment-threw' | 'dispose';
    readonly chain: string;
    readonly network: string;
    readonly recipient: string;
    readonly phase: PaymentPhase;
    readonly busy: boolean;
    readonly success: boolean;
    readonly error: boolean;
    readonly terminal: boolean;
    readonly transactionId?: string;
    readonly asset?: Readonly<{ symbol?: string; amount?: string; decimals?: number; id?: string }>;
}
export type PaymentTraceSink = (event: PaymentTraceEvent) => void | Promise<void>;

/** Opt-in decorator. No raw requests, receipts, wallet payloads or exception text are recorded. */
export class PaymentTraceDecorator<TRequest, TResult> implements PaymentLifecycleContract<TRequest, TResult> {
    private readonly context: PaymentTraceContext;
    private readonly unsubscribe: () => void;
    private sequence = 0;
    private disposed = false;
    constructor(private readonly inner: PaymentLifecycleContract<TRequest, TResult>,
        context: PaymentTraceContext, private readonly record: PaymentTraceSink) {
        this.context = { chain: context.chain, network: context.network, recipient: context.recipient };
        this.unsubscribe = inner.subscribeToPaymentState(() => this.trace('payment-state'));
    }
    readonly getPaymentState = () => this.inner.getPaymentState();
    readonly subscribeToPaymentState = (observer: () => void) => this.inner.subscribeToPaymentState(observer);
    async startPayment(request: TRequest): Promise<void> {
        this.trace('start-payment', request);
        try { await this.inner.startPayment(request); }
        catch (cause) { this.trace('payment-threw'); throw cause; }
        this.trace('payment-returned');
    }
    dispose(): void {
        if (this.disposed) return;
        this.disposed = true;
        this.trace('dispose');
        this.unsubscribe();
        this.inner.dispose();
    }
    private trace(operation: PaymentTraceEvent['operation'], request?: TRequest): void {
        try {
            const state = this.inner.getPaymentState();
            const candidate = request && typeof request === 'object' && 'asset' in request ? request.asset : undefined;
            const asset = candidate && typeof candidate === 'object' ? candidate as Record<string, unknown> : undefined;
            const text = (value: unknown): string | undefined => typeof value === 'string' ? value : typeof value === 'number' ? String(value) : undefined;
            const event: PaymentTraceEvent = Object.freeze({ sequence: ++this.sequence, operation,
                chain: this.context.chain, network: this.context.network, recipient: this.context.recipient,
                phase: state.phase, busy: state.busy, success: state.success, error: state.error, terminal: state.terminal,
                transactionId: state.transactionId,
                asset: asset ? Object.freeze({ symbol: text(asset.symbol), amount: text(asset.amount),
                    decimals: typeof asset.decimals === 'number' ? asset.decimals : undefined,
                    id: text(asset.contract ?? asset.mint ?? asset.assetId) }) : undefined });
            // Both synchronous failures and rejected asynchronous sinks are isolated from settlement.
            void Promise.resolve(this.record(event)).catch(() => {});
        } catch { /* Telemetry cannot change payment execution. */ }
    }
}
