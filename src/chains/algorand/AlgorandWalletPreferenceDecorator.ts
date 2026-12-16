import type { PaymentLifecycleContract } from '../../core/payments/PaymentLifecycle';
import type { AlgorandNetwork, AlgorandPaymentResult, AlgorandWalletType } from '../../types/payment';
import type { AlgorandPaymentRequest } from './AlgorandPaymentService';
import { rememberWallet } from '../../utils/walletMemory';

/** Browser preference persistence surrounds settlement; storage never enters the protocol. */
export class AlgorandWalletPreferenceDecorator implements PaymentLifecycleContract<AlgorandPaymentRequest, AlgorandPaymentResult> {
    private readonly unsubscribe: () => void;
    private lastRecorded = '';
    private assetKey?: string;
    constructor(private readonly inner: PaymentLifecycleContract<AlgorandPaymentRequest, AlgorandPaymentResult>,
        private readonly network: AlgorandNetwork, private readonly walletType: AlgorandWalletType,
        private readonly isEnabled: () => boolean) {
        this.unsubscribe = inner.subscribeToPaymentState(() => {
            try {
                const state = inner.getPaymentState();
                if (!this.isEnabled() || !state.payerAddress) return;
                const key = JSON.stringify([state.payerAddress, state.success]);
                if (key === this.lastRecorded) return;
                const timestamp = new Date().toISOString();
                rememberWallet({ chain: 'algorand', network: this.network, walletType: this.walletType,
                    address: state.payerAddress, lastConnectedAt: timestamp, lastAssetKey: this.assetKey,
                    lastSuccessfulPaymentAt: state.success ? timestamp : undefined });
                this.lastRecorded = key;
            } catch { /* Unavailable storage cannot change settlement. */ }
        });
    }
    readonly getPaymentState = () => this.inner.getPaymentState();
    readonly subscribeToPaymentState = (observer: () => void) => this.inner.subscribeToPaymentState(observer);
    startPayment(request: AlgorandPaymentRequest): Promise<void> {
        const state = this.inner.getPaymentState();
        if (!state.busy && !state.success && !state.terminal) {
            this.assetKey = request.asset.key;
            this.lastRecorded = '';
        }
        return this.inner.startPayment(request);
    }
    dispose(): void { this.unsubscribe(); this.inner.dispose(); }
}
