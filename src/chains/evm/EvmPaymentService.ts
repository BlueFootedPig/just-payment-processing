import { PaymentLifecycle } from '../../core/payments/PaymentLifecycle';
import { systemPaymentClock } from '../../adapters/paymentClock';
import { verifyEvmPayment } from '../../adapters/evmTransfer';
import type { PaymentResult } from '../../types/payment';
import type { PendingEvmPayment } from '../../adapters/evmTransfer';
import type { EvmPaymentAsset } from '../../utils/evmPayment';
import { evmAtomicAmount } from '../../utils/evmPayment';

export interface EvmPaymentRequest<A extends EvmPaymentAsset> { asset: A; receipt: string; donation?: boolean; donationAcknowledged?: boolean }
/** Shared EVM finality policy; concrete chains own submission and result formats. */
export abstract class EvmPaymentService<A extends EvmPaymentAsset, N extends string, TResult extends PaymentResult = PaymentResult> extends PaymentLifecycle<EvmPaymentRequest<A>, TResult> {
    protected readonly clock = systemPaymentClock;
    protected abstract readonly networkLabel: string;
    protected abstract submitTokenTransfer(asset: A, receipt: string, isCancelled: () => boolean): Promise<PendingEvmPayment<A, N>>;
    protected abstract createPaymentResult(payment: PendingEvmPayment<A, N>, logIndex: number): TResult;
    protected verifyFinalizedTransfer(payment: PendingEvmPayment<A, N>): Promise<number | null> {
        return verifyEvmPayment(payment);
    }
    protected async executePayment(request: EvmPaymentRequest<A>): Promise<void> {
        let submitted = false;
        try {
            const asset = { ...request.asset };
            evmAtomicAmount(asset.amount, asset.decimals);
            if (request.donation && !request.donationAcknowledged) throw new Error('Acknowledge the donation terms before approving payment.');
            this.updatePaymentState({ phase: 'awaiting-approval', status: 'Approve the token transfer in your wallet...' });
            const response = await this.submitTokenTransfer(asset, request.receipt, this.isMonitoringStopped);
            const payment = { ...response, asset: { ...response.asset } };
            submitted = true;
            if (this.isMonitoringStopped()) return;
            this.updatePaymentState({ phase: 'confirming', transactionId: payment.hash, payerAddress: payment.from,
                status: `Waiting for ${this.networkLabel} finality. Transaction: ${payment.hash}` });
            while (!this.isMonitoringStopped()) {
                try {
                    const index = await this.verifyFinalizedTransfer(payment);
                    if (this.isMonitoringStopped()) return;
                    if (index !== null) {
                        const result = this.createPaymentResult(payment, index);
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
                await this.clock.wait(4000);
            }
        } catch (cause) {
            const message = cause instanceof Error ? cause.message : 'Wallet payment was not completed.';
            const uncertain = submitted || message.startsWith('Submission status unknown.');
            this.updatePaymentState({ phase: uncertain ? 'unresolved' : 'rejected', error: true, status: message,
                terminal: uncertain, busy: uncertain });
        }
    }
}
