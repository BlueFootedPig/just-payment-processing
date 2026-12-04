import * as React from 'react';
import { PaymentReceipt } from '../../types/payment';
import { DONATION_ACKNOWLEDGMENT } from '../../utils/donation';
import ReceiptPreview from './ReceiptPreview';

type Option = { value: string; label: string };
export interface PaymentFormProps {
    networks: Option[];
    network: string;
    onNetworkChange: (value: string) => void;
    wallets: Option[];
    wallet: string;
    onWalletChange: (value: string) => void;
    assets: Option[];
    assetKey: string;
    onAssetChange: (value: string) => void;
    asset?: { amount: number | string; symbol: string; decimals: number };
    recipient: string;
    receipt?: PaymentReceipt | null;
    isDonation: boolean;
    donationAmount: string;
    onAmountChange: (value: string) => void;
    amountIsValid: boolean;
    acknowledged: boolean;
    onAcknowledgedChange: (value: boolean) => void;
    busy: boolean;
    success: boolean;
    error: boolean;
    status: string;
    onPay: () => void;
    walletHint?: string;
    actionLabel?: string;
}

// Chain adapters supply data and actions to the original checkout form.
// No chain owns a second payment screen.
export default function PaymentForm(p: PaymentFormProps) {
    const locked = p.busy || p.success;
    return <>
        <div className="payment-popup-form-row">
            <div className="payment-popup-form-group">
                <label className="payment-popup-label" htmlFor="just-payment-chain">Network</label>
                <select id="just-payment-chain" className="payment-popup-select" value={p.network}
                    onChange={e => p.onNetworkChange(e.target.value)} disabled={locked || p.networks.length <= 1}>
                    {p.networks.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            </div>
            <div className="payment-popup-form-group">
                <label className="payment-popup-label" htmlFor="just-payment-wallet">Wallet</label>
                <select id="just-payment-wallet" className="payment-popup-select" value={p.wallet}
                    onChange={e => p.onWalletChange(e.target.value)} disabled={locked || p.wallets.length <= 1}>
                    {p.wallets.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            </div>
        </div>
        <div className="payment-popup-form-row">
            <div className="payment-popup-form-group">
                <label className="payment-popup-label" htmlFor="just-payment-asset">Asset</label>
                <select id="just-payment-asset" className="payment-popup-select" value={p.assetKey}
                    onChange={e => p.onAssetChange(e.target.value)} disabled={locked || !p.assets.length}>
                    {p.assets.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            </div>
        </div>
        {p.isDonation && p.asset && <div className="payment-popup-form-group">
            <label className="payment-popup-label" htmlFor="donation-amount">Donation amount ({p.asset.symbol})</label>
            <input id="donation-amount" className="payment-popup-input" inputMode="decimal" value={p.donationAmount}
                disabled={locked} aria-invalid={!p.amountIsValid} onChange={e => p.onAmountChange(e.target.value)} />
            {!p.amountIsValid && <span className="payment-donation-validation">Enter a positive amount with up to {p.asset.decimals} decimal places.</span>}
        </div>}
        {!p.isDonation && <div className="payment-popup-amount-display">
            {p.asset ? `${p.asset.amount} ${p.asset.symbol}` : 'No supported assets configured'}
        </div>}
        <div className="payment-popup-form-group">
            <label className="payment-popup-label">{p.isDonation ? 'Donation recipient' : 'Merchant Wallet'}</label>
            <div className="payment-popup-address">{p.recipient}</div>
        </div>
        {p.receipt && p.asset && <div className="payment-popup-form-group">
            <label className="payment-popup-label">Receipt Note</label>
            <ReceiptPreview receipt={p.receipt} asset={p.asset} />
        </div>}
        <div role="status" className={`payment-popup-status ${p.success ? 'success' : p.error ? 'error' : ''}`}>{p.status}</div>
        <div className="payment-popup-actions">
            {p.isDonation && <label className="payment-donation-acknowledgment">
                <input type="checkbox" checked={p.acknowledged} disabled={locked} onChange={e => p.onAcknowledgedChange(e.target.checked)} />
                <span>{DONATION_ACKNOWLEDGMENT}</span>
            </label>}
            <button type="button" className="payment-popup-button" onClick={p.onPay}
                disabled={!p.asset || locked || (p.isDonation && (!p.acknowledged || !p.amountIsValid))}>
                {p.actionLabel || (p.busy ? 'Processing...' : p.isDonation ? `Donate ${p.donationAmount} ${p.asset?.symbol || ''}` : 'Complete Pay')}
            </button>
        </div>
        {p.walletHint && <div className="payment-popup-wallet-hint">{p.walletHint}</div>}
    </>;
}
