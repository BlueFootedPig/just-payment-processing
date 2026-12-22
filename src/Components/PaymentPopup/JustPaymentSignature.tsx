import { usePaymentLocalization } from '../../localization/PaymentLocalization';
import React from 'react';

/** Provider identity stays separate from the merchant's checkout branding. */
export default function JustPaymentSignature() {
    const { t } = usePaymentLocalization();
    return <footer className="payment-brand-signature" aria-label={t('Checkout provider')}>
        <span>{t('Powered by ')}</span>
        <span className="payment-brand-wordmark">
            <svg className="payment-brand-mark" viewBox="0 0 68 46" aria-hidden="true" focusable="false">
                <path fill="currentColor" d="M20 2h12l-6 27c-2 10-7 15-15 15C4 44 0 40 0 33l10-2c0 3 1 5 3 5 2 0 3-2 4-6zM38 2h13c10 0 17 6 17 15S61 31 50 31h-6l-3 13H29z" />
                <rect x="43" y="10" width="18" height="14" rx="3" fill="var(--jp-surface, #ffffff)" />
                <path d="M53 15h9v6h-9a3 3 0 0 1 0-6Z" fill="currentColor" />
                <circle cx="55" cy="18" r="1" fill="var(--jp-surface, #ffffff)" />
                <path d="M10 19C0 30 26 33 44 23" fill="none" stroke="var(--jp-surface, #ffffff)" strokeWidth="5" />
                <path d="M10 19C0 30 26 33 44 23" fill="none" stroke="currentColor" strokeWidth="2.5" />
                <path d="m40 19 8 3-7 6z" fill="currentColor" />
            </svg>
            <strong>Just Payment</strong>
        </span>
    </footer>;
}
