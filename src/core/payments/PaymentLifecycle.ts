export type PaymentPhase = 'idle' | 'connecting' | 'preparing' | 'awaiting-approval' | 'submitting' | 'confirming' | 'confirmed' | 'rejected' | 'unresolved';
export interface PaymentState<TResult> {
    phase: PaymentPhase;
    busy: boolean;
    success: boolean;
    error: boolean;
    status: string;
    terminal: boolean;
    transactionId?: string;
    payerAddress?: string;
    paymentRequestUri?: string;
    result?: TResult;
}
export interface PaymentClock { now(): number; wait(milliseconds: number): Promise<void> }

/** Public payment boundary shared by chain implementations and optional decorators. */
export interface PaymentLifecycleContract<TRequest, TResult> {
    getPaymentState(): PaymentState<TResult>;
    subscribeToPaymentState(observer: () => void): () => void;
    startPayment(request: TRequest): Promise<void>;
    dispose(): void;
}

/** One payment attempt at a time. Observers never own execution or authorization. */
export abstract class PaymentLifecycle<TRequest, TResult> implements PaymentLifecycleContract<TRequest, TResult> {
    private state: PaymentState<TResult> = Object.freeze({ phase: 'idle', busy: false, success: false, error: false, status: '', terminal: false });
    private readonly observers = new Set<() => void>();
    private disposed = false;
    readonly getPaymentState = () => this.state;
    readonly subscribeToPaymentState = (observer: () => void) => {
        this.observers.add(observer);
        return () => { this.observers.delete(observer); };
    };
    readonly isMonitoringStopped = () => this.disposed;

    async startPayment(request: TRequest): Promise<void> {
        if (this.disposed || this.state.busy || this.state.success || this.state.terminal) return;
        this.updatePaymentState({ busy: true, error: false, status: '' });
        await this.executePayment(request);
    }

    dispose(): void { this.disposed = true; this.observers.clear(); }

    protected updatePaymentState(change: Partial<PaymentState<TResult>>): void {
        if (this.disposed) return;
        this.state = Object.freeze({ ...this.state, ...change });
        for (const observer of this.observers) { try { observer(); } catch { /* Observers cannot change settlement. */ } }
    }
    protected abstract executePayment(request: TRequest): Promise<void>;
}
