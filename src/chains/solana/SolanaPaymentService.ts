import { PaymentLifecycle } from '../../core/payments/PaymentLifecycle';
import { createSolanaNodeGateway } from '../../adapters/solanaNodeGateway';
import { createSolanaPaymentReference } from '../../adapters/solanaPayment';
import { systemPaymentClock } from '../../adapters/paymentClock';
import type { SolanaCheckoutConfig, SolanaNetwork, SolanaPaymentAsset, SolanaPaymentResult, PaymentReceipt } from '../../types/payment';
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
    asset: SolanaPaymentAsset; receipt?: PaymentReceipt;
    delivery?: 'wallet' | 'qr';
    donation?: boolean; donationAcknowledged?: boolean;
}
export interface SolanaPaymentRuntime {
    /** Optional host navigation bridge, for example in an embedded webview. */
    openWalletTransferRequest?(uri: string): void;
}

export class SolanaPaymentService extends PaymentLifecycle<SolanaPaymentRequest, SolanaPaymentResult> {
    readonly paymentReference: string;
    protected readonly node: SolanaNodeGateway;
    protected readonly clock = systemPaymentClock;
    private readonly recipient: string;
    private readonly network: SolanaNetwork;
    constructor(configuration: SolanaCheckoutConfig, private readonly runtime: SolanaPaymentRuntime = {}) {
        super();
        this.recipient = configuration.merchantWalletAddress;
        this.network = configuration.network || 'mainnet-beta';
        this.node = createSolanaNodeGateway(configuration.rpcUrl || (this.network === 'devnet'
            ? 'https://api.devnet.solana.com' : 'https://api.mainnet-beta.solana.com'));
        this.paymentReference = this.createPaymentReference();
    }
    protected createPaymentReference(): string { return createSolanaPaymentReference(); }
    protected openWalletTransferRequest(uri: string): void {
        if (this.runtime.openWalletTransferRequest) this.runtime.openWalletTransferRequest(uri);
        else window.location.href = uri;
    }
    protected async executePayment(request: SolanaPaymentRequest): Promise<void> {
        let walletOpened = false;
        try {
            const recipient = this.recipient;
            const network = this.network;
            const asset = resolveSolanaAsset({ ...request.asset }, network);
            if (!asset || !isValidSolanaAddress(recipient)) throw new Error('Select a supported Solana stablecoin and enter a valid merchant wallet address.');
            if (request.donation && !request.donationAcknowledged) throw new Error('Acknowledge the donation terms before approving payment.');
            const serializedReceipt = serializeReceipt(request.receipt || '');
            const memo = getSolanaReceiptMemo(request.receipt, recipient);
            if (new TextEncoder().encode(memo).length > 500) throw new Error('Use a shorter invoice or receipt reference for the on-chain memo.');
            const uri = buildSolanaTransferRequest(recipient, asset, this.paymentReference, memo);
            if (request.delivery !== 'qr') this.openWalletTransferRequest(uri);
            walletOpened = true;
            this.updatePaymentState({ phase: 'confirming', paymentRequestUri: request.delivery === 'qr' ? uri : undefined, status: request.delivery === 'qr' ? 'Scan with a Solana Pay-compatible wallet, check its network and approve. This page will verify final settlement automatically.' : 'Open the wallet and approve this payment. This page will verify final settlement automatically.' });
            const startedAt = this.clock.now();
            while (!this.isMonitoringStopped()) {
                if (this.clock.now() - startedAt > 15 * 60 * 1000) {
                    this.updatePaymentState({ phase: 'unresolved', terminal: true, status: 'Verification is taking longer than expected. Do not pay again; check the wallet transaction before retrying.' });
                    return;
                }
                try {
                    const signatures = await this.node.findFinalizedSignatures(this.paymentReference);
                    if (this.isMonitoringStopped()) return;
                    for (const signature of signatures) {
                        if (signature.err) continue;
                        const transaction = await this.node.getFinalizedTransaction(signature.signature);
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
                await this.clock.wait(3500);
            }
        } catch (cause) {
            this.updatePaymentState({ phase: walletOpened ? 'unresolved' : 'rejected', busy: walletOpened, terminal: walletOpened,
                error: true, status: cause instanceof Error ? cause.message : 'Solana payment could not be started.' });
        }
    }
}
