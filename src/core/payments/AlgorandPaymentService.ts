import algosdk from 'algosdk';
import { PaymentLifecycle } from './PaymentLifecycle';
import type { AlgorandNetwork, AlgorandPaymentResult, PaymentReceipt, ResolvedPaymentAsset } from '../../types/payment';
import { createAlgorandTransferTransaction } from '../../chains/algorand/algorandTransactions';
import { toAtomicUnits } from '../../utils/paymentAssets';
import { createDefaultReceipt, encodeReceiptNote, serializeReceipt } from '../../utils/receipt';
import { createDonationReceipt } from '../../utils/donation';
import { createAlgorandPaymentResult } from '../../utils/paymentResult';

export interface AlgorandWalletConnection {
    restoreWalletConnection(): Promise<string | null>;
    connectWallet(): Promise<string | null>;
    activateWallet(): void;
    signTransactions(transactions: algosdk.Transaction[]): Promise<(Uint8Array | null)[]>;
}
export interface AlgorandNodeGateway {
    getSuggestedTransactionParameters(): Promise<algosdk.SuggestedParams>;
    submitSignedTransactions(transactions: Uint8Array[]): Promise<string>;
    waitForConfirmation(transactionId: string): Promise<void>;
}
export interface AlgorandPaymentRequest {
    recipient: string; network: AlgorandNetwork; asset: ResolvedPaymentAsset; receipt?: PaymentReceipt;
    donation?: boolean; donationAcknowledged?: boolean;
}
export interface AlgorandPaymentDependencies {
    wallet: AlgorandWalletConnection;
    node: AlgorandNodeGateway;
    walletLabel: string;
    networkLabel: string;
    recordWalletConnection?: (address: string, assetKey?: string, confirmed?: boolean) => void;
}

export class AlgorandPaymentService extends PaymentLifecycle<AlgorandPaymentRequest, AlgorandPaymentResult> {
    constructor(private readonly dependencies: AlgorandPaymentDependencies) { super(); }
    private recordWalletConnection(address: string, assetKey?: string, confirmed?: boolean) {
        try { this.dependencies.recordWalletConnection?.(address, assetKey, confirmed); }
        catch { /* Public preferences cannot affect payment settlement. */ }
    }
    protected async executePayment(request: AlgorandPaymentRequest): Promise<void> {
        let phase: 'connecting' | 'preparing' | 'awaiting-approval' | 'submitting' | 'confirming' = 'preparing';
        try {
            const asset = { ...request.asset };
            const recipient = request.recipient;
            const network = request.network;
            if (!algosdk.isValidAddress(recipient)) throw new Error('Merchant wallet address is invalid.');
            const amount = toAtomicUnits(asset.amount, asset.decimals);
            if (request.donation && !request.donationAcknowledged) throw new Error('Acknowledge the donation terms before approving payment.');
            const receipt = request.donation ? createDonationReceipt(request.receipt, asset, true)
                : request.receipt || createDefaultReceipt(recipient, asset);
            const note = encodeReceiptNote(receipt);
            const serializedReceipt = serializeReceipt(receipt);
            phase = 'connecting';
            this.updatePaymentState({ phase, status: `Restoring ${this.dependencies.walletLabel} connection...` });
            let payer: string | null = null;
            try { payer = await this.dependencies.wallet.restoreWalletConnection(); } catch { /* Reconnect stale sessions. */ }
            if (this.isMonitoringStopped()) return;
            if (!payer) {
                this.updatePaymentState({ status: `Connect ${this.dependencies.walletLabel} to continue to payment approval...` });
                payer = await this.dependencies.wallet.connectWallet();
                if (payer) this.recordWalletConnection(payer);
            }
            if (this.isMonitoringStopped()) return;
            if (!payer || !algosdk.isValidAddress(payer)) throw new Error('No valid wallet account selected.');
            this.dependencies.wallet.activateWallet();
            phase = 'preparing';
            this.updatePaymentState({ phase, payerAddress: payer, status: 'Wallet connected. Preparing your payment...' });
            const parameters = await this.dependencies.node.getSuggestedTransactionParameters();
            if (parameters.genesisID !== `${network}-v1.0`) throw new Error('Algorand node is on the wrong network.');
            if (this.isMonitoringStopped()) return;
            const transaction = createAlgorandTransferTransaction({ merchantWalletAddress: recipient }, parameters, asset, payer, amount, note);
            const expectedId = transaction.txID();
            phase = 'awaiting-approval';
            this.updatePaymentState({ phase, status: 'Approve the payment in your wallet...' });
            const signatures = await this.dependencies.wallet.signTransactions([transaction]);
            if (this.isMonitoringStopped()) return;
            const signed = signatures.filter(Boolean) as Uint8Array[];
            if (signed.length !== 1 || algosdk.decodeSignedTransaction(signed[0]).txn.txID() !== expectedId) {
                throw new Error('Wallet signed a different transaction. No payment was submitted.');
            }
            phase = 'submitting';
            this.updatePaymentState({ phase, status: `Submitting to ${this.dependencies.networkLabel}...` });
            const transactionId = await this.dependencies.node.submitSignedTransactions(signed);
            if (transactionId !== expectedId) throw new Error('Submission returned an unexpected transaction ID.');
            phase = 'confirming';
            this.updatePaymentState({ phase, transactionId });
            await this.dependencies.node.waitForConfirmation(transactionId);
            if (this.isMonitoringStopped()) return;
            this.recordWalletConnection(payer, asset.key, true);
            this.updatePaymentState({ phase: 'confirmed', busy: false, success: true, error: false,
                status: `${request.donation ? 'Donation' : 'Payment'} successful. TxID: ${transactionId}`,
                result: createAlgorandPaymentResult(transactionId, network, asset, serializedReceipt) });
        } catch (cause) {
            const uncertain = phase === 'submitting' || phase === 'confirming';
            this.updatePaymentState({ phase: uncertain ? 'unresolved' : 'rejected', busy: uncertain, terminal: uncertain,
                error: phase !== 'connecting', status: uncertain
                    ? 'Submission or confirmation is unresolved. Check the wallet transaction before starting another payment.'
                    : phase === 'connecting' ? 'Wallet connection was not completed. Please connect your wallet to continue.'
                    : describeAlgorandPaymentFailure(cause) });
        }
    }
}

function describeAlgorandPaymentFailure(cause: unknown): string {
    const message = cause instanceof Error ? cause.message : String(cause);
    if (message.includes('Network request failed')) return 'Payment failed. Could not reach the Algorand node.';
    if (message.includes('overspend') || message.includes('balance')) return 'Payment failed. The connected wallet may not have enough balance or may not be opted in.';
    if (message.includes('Receipt note')) return message;
    return 'Payment failed or was cancelled.';
}
