import { usePaymentLocalization, displayPaymentAmountInput, normalizePaymentAmountInput } from '../../localization/PaymentLocalization';
import PaymentQrCode from './PaymentQrCode';
import * as React from 'react';
import { PaymentReceipt } from '../../types/payment';
import { DONATION_ACKNOWLEDGMENT } from '../../utils/donation';
import ReceiptPreview from './ReceiptPreview';
import CheckoutSelect, { SelectOption } from './CheckoutSelect';
import { PaymentSelectionNotices } from '../../core/checkoutChoices';

type Option = SelectOption;
export interface PaymentFormProps {
    chains?: Option[];
    chain?: string;
    onChainChange?: (value: string) => void;
    highlights?: PaymentSelectionNotices;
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
    onPay: () => void | Promise<void>;
    walletHint?: string;
    onScanPay?: () => void | Promise<void>;
    paymentRequestUri?: string;
    actionLabel?: string;
}

// Chain adapters supply data and actions to the original checkout form.
// No chain owns a second payment screen.
export default function PaymentForm(p: PaymentFormProps) {
    const { t, locale, amount, message } = usePaymentLocalization();
    const checkoutId = React.useId();
    const locked = p.busy || p.success;
    return <>
        {p.chains && <CheckoutSelect id={`just-payment-blockchain-${checkoutId}`} label={t('Chain')} value={p.chain || ''}
            options={p.chains} onChange={p.onChainChange!} disabled={locked} changedTo={p.highlights?.chain} />}
        <div className="payment-popup-form-row">
            <CheckoutSelect id={`just-payment-chain-${checkoutId}`} label={t('Network')} value={p.network} options={p.networks}
                onChange={p.onNetworkChange} disabled={locked} changedTo={p.highlights?.network} />
            <CheckoutSelect id={`just-payment-wallet-${checkoutId}`} label={t('Wallet')} value={p.wallet} options={p.wallets}
                onChange={p.onWalletChange} disabled={locked} changedTo={p.highlights?.wallet} />
        </div>
        <div className="payment-popup-form-row">
            <CheckoutSelect id={`just-payment-asset-${checkoutId}`} label={t('Asset')} value={p.assetKey} options={p.assets}
                onChange={p.onAssetChange} disabled={locked} changedTo={p.highlights?.asset} />
        </div>
        {p.isDonation && p.asset && <div className="payment-popup-form-group">
            <label className="payment-popup-label" htmlFor={`donation-amount-${checkoutId}`}>{t('Donation amount ({symbol})', { symbol: p.asset.symbol })}</label>
            <input id={`donation-amount-${checkoutId}`} className="payment-popup-input" inputMode="decimal" value={displayPaymentAmountInput(p.donationAmount, locale)}
                disabled={locked} aria-invalid={!p.amountIsValid} aria-describedby={!p.amountIsValid ? `donation-validation-${checkoutId}` : undefined} onChange={e => p.onAmountChange(normalizePaymentAmountInput(e.target.value, locale))} />
            {!p.amountIsValid && <span id={`donation-validation-${checkoutId}`} className="payment-donation-validation">{t('Enter a positive amount with up to {decimals} decimal places.', { decimals: p.asset.decimals })}</span>}
        </div>}
        {!p.isDonation && <div className="payment-popup-amount-display">
            {p.asset ? `${amount(p.asset.amount)} ${p.asset.symbol}` : t('No supported assets configured')}
        </div>}
        <div className="payment-popup-form-group">
            <span id={`recipient-label-${checkoutId}`} className="payment-popup-label">{t(p.isDonation ? 'Donation recipient' : 'Destination wallet')}</span>
            <div role="group" aria-labelledby={`recipient-label-${checkoutId}`} className="payment-popup-address" dir="ltr">{p.recipient}</div>
        </div>
        {p.receipt && p.asset && <div className="payment-popup-form-group">
            <span className="payment-popup-label">{t('Receipt Note')}</span>
            <ReceiptPreview receipt={p.receipt} asset={p.asset} />
        </div>}
        <div role="status" aria-live="polite" aria-atomic="true" className={`payment-popup-status ${p.success ? 'success' : p.error ? 'error' : ''}`}>{message(p.status)}</div>
        {p.paymentRequestUri && !p.success && <PaymentQrCode uri={p.paymentRequestUri} network={p.networks.find(option => option.value === p.network)?.label || p.network} />}
        <div className="payment-popup-actions">
            {p.isDonation && <label className="payment-donation-acknowledgment">
                <input type="checkbox" checked={p.acknowledged} disabled={locked} onChange={e => p.onAcknowledgedChange(e.target.checked)} />
                <span>{t(DONATION_ACKNOWLEDGMENT)}</span>
            </label>}
            {p.onScanPay && <button type="button" className="payment-popup-button" onClick={p.onScanPay}
                disabled={!p.asset || locked || (p.isDonation && (!p.acknowledged || !p.amountIsValid))}>{t('Scan with phone wallet')}</button>}
            <button type="button" className="payment-popup-button" onClick={p.onPay}
                disabled={!p.asset || locked || (p.isDonation && (!p.acknowledged || !p.amountIsValid))}>
                {p.actionLabel ? message(p.actionLabel) : p.busy ? t('Processing...') : p.isDonation ? t('Donate {amount} {symbol}', { amount: amount(p.donationAmount), symbol: p.asset?.symbol || '' }) : t('Continue to wallet')}
            </button>
        </div>
        {p.walletHint && <div className="payment-popup-wallet-hint">{message(p.walletHint)}</div>}
    </>;
}
