import { PaymentLanguageSelector, usePaymentLocalization } from '../../localization/PaymentLocalization';
import JustPaymentSignature from './JustPaymentSignature';
import React from 'react';
import { CheckoutBranding, CheckoutTheme, checkoutThemeVariables, safeLogoUrl } from '../../core/checkoutTheme';
import './PaymentPopup.css';
import { useCheckoutDialog } from './useCheckoutDialog';

export default function CheckoutFrame({ branding, theme, donation, onClose, children, preview = false }: {
    branding?: CheckoutBranding; theme?: CheckoutTheme; donation?: boolean; onClose?: () => void;
    children: React.ReactNode; preview?: boolean;
}) {
    const { t, locale } = usePaymentLocalization();
    const dialogRef = useCheckoutDialog(!preview, onClose);
    const titleId = React.useId();
    const logo = safeLogoUrl(branding?.logoUrl);
    const name = branding?.merchantName?.trim().slice(0, 100);
    return <div lang={locale} ref={dialogRef} tabIndex={preview ? undefined : -1} className="payment-popup-container" style={checkoutThemeVariables(theme) as React.CSSProperties}
        role={preview ? undefined : 'dialog'} aria-modal={preview ? undefined : true} aria-labelledby={preview ? undefined : titleId}>
        {onClose && <button type="button" className="payment-popup-close" aria-label={t('Close payment popup')} onClick={onClose}>×</button>}
        <div className="payment-popup-header">
            {logo && <img key={logo} className="payment-popup-logo" src={logo} alt={name ? t('{name} logo', { name }) : t('Merchant logo')}
                referrerPolicy="no-referrer" onError={event => { event.currentTarget.hidden = true; }} />}
            {donation && <span className="payment-donation-badge">{t('Donation mode')}</span>}
            {name && <div className="payment-merchant-name">{name}</div>}
            <h2 id={titleId} className="payment-popup-title">{t(donation ? 'Make a donation' : 'Pay with crypto')}</h2>
        </div>
        <PaymentLanguageSelector />
        {children}
        <JustPaymentSignature />
    </div>;
}
