import React from 'react';
import { CheckoutBranding, CheckoutTheme, checkoutThemeVariables, safeLogoUrl } from '../../core/checkoutTheme';
import './PaymentPopup.css';

export default function CheckoutFrame({ branding, theme, donation, onClose, children, preview = false }: {
    branding?: CheckoutBranding; theme?: CheckoutTheme; donation?: boolean; onClose?: () => void;
    children: React.ReactNode; preview?: boolean;
}) {
    const logo = safeLogoUrl(branding?.logoUrl);
    const name = branding?.merchantName?.trim().slice(0, 100);
    return <div className="payment-popup-container" style={checkoutThemeVariables(theme) as React.CSSProperties}
        role={preview ? undefined : 'dialog'} aria-modal={preview ? undefined : true} aria-label={preview ? undefined : 'Payment checkout'}>
        {onClose && <button type="button" className="payment-popup-close" aria-label="Close payment popup" onClick={onClose}>×</button>}
        <div className="payment-popup-header">
            {logo && <img key={logo} className="payment-popup-logo" src={logo} alt={name ? `${name} logo` : 'Merchant logo'}
                referrerPolicy="no-referrer" onError={event => { event.currentTarget.hidden = true; }} />}
            {donation && <span className="payment-donation-badge">Donation mode</span>}
            {name && <div className="payment-merchant-name">{name}</div>}
            <div className="payment-popup-title">{donation ? 'Make a donation' : name ? 'Pay with crypto' : 'Secure Checkout'}</div>
        </div>
        {children}
        <div className="payment-brand-signature">Powered by <strong>Just Payment</strong></div>
    </div>;
}
