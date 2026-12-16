import { PaymentLifecycle, PaymentClock } from './PaymentLifecycle';
import type { SolanaNetwork, SolanaPaymentAsset, SolanaPaymentResult, PaymentReceipt } from '../../types/payment';
import { buildSolanaTransferRequest, getSolanaReceiptMemo, isExpectedSolanaPayment } from '../../chains/solana/solanaTransfers';
import type { ParsedTransaction, SignatureInfo } from '../../adapters/solanaPayment';
import { isValidSolanaAddress, resolveSolanaAsset } from '../../utils/solanaAssets';
import { createSolanaPaymentResult } from '../../utils/solanaPaymentResult';
import { serializeReceipt } from '../../utils/receipt';

export interface SolanaNodeGateway {
    findFinalizedSignatures(reference: string): Promise<SignatureInfo[]>;
    getFinalizedTransaction(signature: string): Promise<ParsedTransaction | null>;
}
export interface SolanaPaymentRequest {
    recipient: string; network: SolanaNetwork; asset: SolanaPaymentAsset; receipt?: PaymentReceipt;
    donation?: boolean; donationAcknowledged?: boolean;
}
export interface SolanaPaymentDependencies {
    node: SolanaNodeGateway;
    clock: PaymentClock;
    createPaymentReference(): string;
    openWalletTransferRequest(uri: string): void;
}

export class SolanaPaymentService extends PaymentLifecycle<SolanaPaymentRequest, SolanaPaymentResult> {
    readonly paymentReference: string;
    constructor(private readonly dependencies: SolanaPaymentDependencies) {
        super(); this.paymentReference = dependencies.createPaymentReference();
    }
    protected async executePayment(request: SolanaPaymentRequest): Promise<void> {
        let walletOpened = false;
        try {
            const recipient = request.recipient;
            const network = request.network;
            const asset = resolveSolanaAsset({ ...request.asset }, network);
            if (!asset || !isValidSolanaAddress(recipient)) throw new Error('Select a supported Solana stablecoin and enter a valid merchant wallet address.');
            if (request.donation && !request.donationAcknowledged) throw new Error('Acknowledge the donation terms before approving payment.');
            const serializedReceipt = serializeReceipt(request.receipt || '');
            const memo = getSolanaReceiptMemo(request.receipt, recipient);
            if (new TextEncoder().encode(memo).length > 500) throw new Error('Use a shorter invoice or receipt reference for the on-chain memo.');
            const uri = buildSolanaTransferRequest(recipient, asset, this.paymentReference, memo);
            this.dependencies.openWalletTransferRequest(uri);
            walletOpened = true;
            this.updatePaymentState({ phase: 'confirming', status: 'Open the wallet and approve this payment. This page will verify final settlement automatically.' });
            const startedAt = this.dependencies.clock.now();
            while (!this.isMonitoringStopped()) {
                if (this.dependencies.clock.now() - startedAt > 15 * 60 * 1000) {
                    this.updatePaymentState({ phase: 'unresolved', terminal: true, status: 'Verification is taking longer than expected. Do not pay again; check the wallet transaction before retrying.' });
                    return;
                }
                try {
                    const signatures = await this.dependencies.node.findFinalizedSignatures(this.paymentReference);
                    if (this.isMonitoringStopped()) return;
                    for (const signature of signatures) {
                        if (signature.err) continue;
                        const transaction = await this.dependencies.node.getFinalizedTransaction(signature.signature);
                        if (this.isMonitoringStopped()) return;
                        if (!transaction || transaction.meta?.err || !isExpectedSolanaPayment(transaction, recipient, asset, this.paymentReference, memo)) continue;
                        this.updatePaymentState({ phase: 'confirmed', busy: false, success: true, error: false,
                            status: 'Payment finalized successfully.', transactionId: signature.signature,
                            result: createSolanaPaymentResult(signature.signature, network, asset, serializedReceipt || serializeReceipt(memo)) });
                        return;
                    }
                } catch {
                    this.updatePaymentState({ status: 'Waiting for finalized payment. The network lookup will retry automatically.' });
                }
                await this.dependencies.clock.wait(3500);
            }
        } catch (cause) {
            this.updatePaymentState({ phase: walletOpened ? 'unresolved' : 'rejected', busy: walletOpened, terminal: walletOpened,
                error: true, status: cause instanceof Error ? cause.message : 'Solana payment could not be started.' });
        }
    }
}
