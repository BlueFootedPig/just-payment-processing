import { expect, test, vi, afterEach } from 'vitest';
import { PaymentLifecycle } from '../../core/payments/PaymentLifecycle';
import type { AlgorandPaymentResult } from '../../types/payment';
import type { AlgorandPaymentRequest } from './AlgorandPaymentService';
import { AlgorandWalletPreferenceDecorator } from './AlgorandWalletPreferenceDecorator';
import { getRememberedAlgorandWallet } from '../../utils/walletMemory';

class FixturePayment extends PaymentLifecycle<AlgorandPaymentRequest, AlgorandPaymentResult> {
    protected async executePayment() {
        this.updatePaymentState({ phase: 'preparing', payerAddress: 'PUBLIC-PAYER' });
        this.updatePaymentState({ phase: 'confirmed', success: true, busy: false });
    }
}
const input = { asset: { key: 'ALGO', assetId: 0, symbol: 'ALGO', name: 'Algorand', amount: '1', decimals: 6 } };
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });
test('wallet preferences wrap settlement and honor runtime opt-out', async () => {
    localStorage.clear();
    const enabled = new AlgorandWalletPreferenceDecorator(new FixturePayment(), 'testnet', 'pera', () => true);
    await enabled.startPayment(input);
    expect(getRememberedAlgorandWallet('testnet', 'pera')).toMatchObject({ address: 'PUBLIC-PAYER', lastAssetKey: 'ALGO', lastSuccessfulPaymentAt: expect.any(String) });
    localStorage.clear();
    const disabled = new AlgorandWalletPreferenceDecorator(new FixturePayment(), 'testnet', 'pera', () => false);
    await disabled.startPayment(input);
    expect(getRememberedAlgorandWallet('testnet', 'pera')).toBeUndefined();
    expect(disabled.getPaymentState().success).toBe(true);
    enabled.dispose(); disabled.dispose();
});
test('unavailable preference storage does not interrupt a confirmed payment', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage disabled'); });
    const inner = new FixturePayment();
    const wrapped = new AlgorandWalletPreferenceDecorator(inner, 'testnet', 'pera', () => true);
    await wrapped.startPayment(input);
    expect(wrapped.getPaymentState().success).toBe(true);
    wrapped.dispose(); expect(inner.isMonitoringStopped()).toBe(true);
});
