import { PaymentLocalizationProvider, PaymentLanguageSelector, usePaymentLocalization } from './localization/PaymentLocalization';
import type { MessageKey } from './localization/messages';
import { getDemoAppearance } from './demo/demoAppearance';
import React from 'react';
import CheckoutFrame from './Components/PaymentPopup/CheckoutFrame';
import { CheckoutBranding, CheckoutTheme, CHECKOUT_THEME_PRESETS, checkoutThemeVariables } from './core/checkoutTheme';
import './BrandingPage.css';

/** Appearance-only preview: no wallet providers, receiving addresses, or payment action. */
export default function BrandingPage() {
    return <PaymentLocalizationProvider><LocalizedBrandingPage /></PaymentLocalizationProvider>;
}

function LocalizedBrandingPage() {
    const { t, locale, amount: displayAmount } = usePaymentLocalization();
    const [branding, setBranding] = React.useState<CheckoutBranding>({ merchantName: 'Your shop' });
    const [theme, setTheme] = React.useState<CheckoutTheme>(() => ({ preset: getDemoAppearance(), corners: 'rounded', font: 'system' }));
    const previewBranding = theme.preset === 'leather' && !branding.logoUrl ? { ...branding, logoUrl: 'https://just-payment-processing.pages.dev/jp-wallet-leather.png' } : branding;
    const config = JSON.stringify({ branding: previewBranding, theme }, null, 2);
    return <main lang={locale} className="branding-page"><PaymentLanguageSelector />
        <header><h1>{t("Make checkout feel like your shop")}</h1><p>{t("Choose your look, then paste the settings into your checkout configuration.")}</p></header>
        <div className="branding-layout">
            <section className="branding-settings" aria-label={t("Checkout appearance")}>
                <label>{t("Shop name")}<input maxLength={100} value={branding.merchantName || ''} onChange={e => setBranding({ ...branding, merchantName: e.target.value })} /></label>
                <label>{t("Logo URL (optional)")}<input type="url" placeholder="https://your-shop.com/logo.png" value={branding.logoUrl || ''} onChange={e => setBranding({ ...branding, logoUrl: e.target.value })} /></label>
                <label>{t("Theme")}<select value={theme.preset} onChange={e => setTheme({ ...theme, preset: e.target.value as CheckoutTheme['preset'] })}>
                    {CHECKOUT_THEME_PRESETS.map(preset => <option key={preset.value} value={preset.value}>{t(preset.label as MessageKey)}</option>)}
                </select></label>
                <label>{t("Brand color")}<input type="color" value={theme.primaryColor || checkoutThemeVariables(theme)['--jp-primary']} onChange={e => setTheme({ ...theme, primaryColor: e.target.value })} /></label>
                <button type="button" onClick={() => setTheme({ ...theme, primaryColor: undefined })}>{t("Use preset color")}</button>
                <label>{t("Corners")}<select value={theme.corners} onChange={e => setTheme({ ...theme, corners: e.target.value as CheckoutTheme['corners'] })}>
                    <option value="rounded">{t("Rounded")}</option><option value="square">{t("Square")}</option><option value="pill">{t("Pill")}</option>
                </select></label>
                <label>{t("Font")}<select value={theme.font} onChange={e => setTheme({ ...theme, font: e.target.value as CheckoutTheme['font'] })}>
                    <option value="system">{t("System")}</option><option value="sans">{t("Sans serif")}</option><option value="serif">{t("Serif")}</option>
                </select></label>
                <h2>{t("Your settings")}</h2><p>{t("Add these two fields to PaymentPopup props or JustPayment.init options.")}</p>
                <textarea aria-label={t("Copy checkout branding settings")} readOnly value={config} rows={16} onFocus={e => e.currentTarget.select()} />
            </section>
            <section className="branding-preview" aria-label={t("Checkout preview")}>
                <p>{t("Appearance preview · no payment will be made")}</p>
                <CheckoutFrame branding={previewBranding} theme={theme} preview>
                    <div className="payment-popup-amount-display">{displayAmount('5.00')} USDC</div>
                    <div className="payment-popup-form-group"><span className="payment-popup-label">{t("Network")}</span><div className="payment-popup-value">Polygon Mainnet</div></div>
                    <div className="payment-popup-form-group"><span className="payment-popup-label">{t("Wallet")}</span><div className="payment-popup-value">Coinbase Wallet</div></div>
                    <div className="payment-popup-receipt"><div className="payment-receipt-total"><span>{t("Total to pay")}</span><strong>{displayAmount('5.00')} USDC</strong></div>{t('Order #{invoice}', { invoice: '1001' })}</div>
                    <button type="button" className="payment-popup-button" aria-disabled="true">{t('Pay {amount} {symbol} · Preview', { amount: displayAmount('5.00'), symbol: 'USDC' })}</button>
                    <p className="payment-selection-note">{t('Changed to {value}', { value: 'Polygon Mainnet' })}</p>
                </CheckoutFrame>
            </section>
        </div>
    </main>;
}
