import { PaymentLifecycle, PaymentClock } from './PaymentLifecycle';
import type { PaymentResult } from '../../types/payment';
import type { PendingEvmPayment } from '../../adapters/evmTransfer';
import type { EvmPaymentAsset } from '../../utils/evmPayment';
import { evmAtomicAmount } from '../../utils/evmPayment';

export interface EvmPaymentRequest<A extends EvmPaymentAsset> { asset: A; receipt: string; donation?: boolean; donationAcknowledged?: boolean }
export interface EvmPaymentDependencies<A extends EvmPaymentAsset, N extends string> {
    submitTokenTransfer(asset: A, receipt: string, isCancelled: () => boolean): Promise<PendingEvmPayment<A, N>>;
    verifyFinalizedTransfer(payment: PendingEvmPayment<A, N>): Promise<number | null>;
    createPaymentResult(payment: PendingEvmPayment<A, N>, logIndex: number): PaymentResult;
    clock: PaymentClock;
    networkLabel: string;
}

export class EvmPaymentService<A extends EvmPaymentAsset, N extends string> extends PaymentLifecycle<EvmPaymentRequest<A>, PaymentResult> {
    constructor(private readonly dependencies: EvmPaymentDependencies<A, N>) { super(); }
    protected async executePayment(request: EvmPaymentRequest<A>): Promise<void> {
        let submitted = false;
        try {
            const asset = { ...request.asset };
            evmAtomicAmount(asset.amount, asset.decimals);
            if (request.donation && !request.donationAcknowledged) throw new Error('Acknowledge the donation terms before approving payment.');
            this.updatePaymentState({ phase: 'awaiting-approval', status: 'Approve the token transfer in your wallet...' });
            const response = await this.dependencies.submitTokenTransfer(asset, request.receipt, this.isMonitoringStopped);
            const payment = { ...response, asset: { ...response.asset } };
            submitted = true;
            if (this.isMonitoringStopped()) return;
            this.updatePaymentState({ phase: 'confirming', transactionId: payment.hash, payerAddress: payment.from,
                status: `Waiting for ${this.dependencies.networkLabel} finality. Transaction: ${payment.hash}` });
            while (!this.isMonitoringStopped()) {
                try {
                    const index = await this.dependencies.verifyFinalizedTransfer(payment);
                    if (this.isMonitoringStopped()) return;
                    if (index !== null) {
                        const result = this.dependencies.createPaymentResult(payment, index);
                        this.updatePaymentState({ phase: 'confirmed', success: true, busy: false, error: false,
                            status: `Payment finalized. Transaction: ${payment.hash}`, result });
                        return;
                    }
                } catch (cause) {
                    const message = cause instanceof Error ? cause.message : 'Network lookup unavailable.';
                    const terminal = message.startsWith('The finalized transaction');
                    this.updatePaymentState({ phase: terminal ? 'unresolved' : 'confirming', terminal,
                        error: true, status: `${message} Transaction: ${payment.hash}. Do not pay again.` });
                    if (terminal) return;
                }
                await this.dependencies.clock.wait(4000);
            }
        } catch (cause) {
            const message = cause instanceof Error ? cause.message : 'Wallet payment was not completed.';
            const uncertain = submitted || message.startsWith('Submission status unknown.');
            this.updatePaymentState({ phase: uncertain ? 'unresolved' : 'rejected', error: true, status: message,
                terminal: uncertain, busy: uncertain });
        }
    }
}
