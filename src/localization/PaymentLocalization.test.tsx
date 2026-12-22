import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { messages } from './messages';
import { PAYMENT_LANGUAGES, resolvePaymentLocale } from './locales';
import { displayPaymentAmountInput, normalizePaymentAmountInput, formatPaymentAmount, localizePaymentMessage, PaymentLanguageSelector, PaymentLocalizationProvider, usePaymentLocalization } from './PaymentLocalization';
import PaymentForm, { PaymentFormProps } from '../Components/PaymentPopup/PaymentForm';

describe('payment localization', () => {
    it('resolves ordered preferences and language variants with English fallback', () => {
        expect(resolvePaymentLocale(['fr-FR', 'ja-JP', 'en-US'])).toBe('ja');
        expect(resolvePaymentLocale(['en-NG'])).toBe('en');
        expect(resolvePaymentLocale(['pt-PT'])).toBe('pt-BR');
        expect(resolvePaymentLocale(['zh-CN'])).toBe('zh-Hans');
        expect(resolvePaymentLocale(['zh-Hant', 'ko-KR'])).toBe('ko');
        expect(resolvePaymentLocale(['fr-FR'])).toBe('en');
    });
    it('has complete nonempty translations with identical placeholders in every language', () => {
        const parameters = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(match => match[0]).sort();
        for (const [key, translations] of Object.entries(messages)) {
            expect(translations).toHaveLength(PAYMENT_LANGUAGES.length - 1);
            for (const translation of translations) {
                expect(translation.trim()).not.toBe('');
                expect(parameters(translation), key).toEqual(parameters(key));
            }
        }
    });
    it('preserves exact large decimal amounts and trailing precision for display', () => {
        expect(formatPaymentAmount('9007199254740993.000001', 'de')).toBe('9.007.199.254.740.993,000001');
        expect(formatPaymentAmount('50.00', 'pt-BR')).toBe('50,00');
        expect(formatPaymentAmount('1.000001', 'ja')).toBe('1.000001');
        expect(formatPaymentAmount('not an amount', 'de')).toBe('not an amount');
        expect(displayPaymentAmountInput('50.000001', 'de')).toBe('50,000001');
        expect(normalizePaymentAmountInput('50,000001', 'de')).toBe('50.000001');
        // Ambiguous grouping stays invalid; it cannot be silently turned into another amount.
        expect(normalizePaymentAmountInput('1.234,50', 'de')).toBe('1.234.50');
        expect(normalizePaymentAmountInput('1,234.50', 'en')).toBe('1,234.50');
    });
    it('translates status templates while preserving transaction identifiers and retry warnings', () => {
        const hash = '0x123456789abcdef';
        const text = localizePaymentMessage('de', `Waiting for Polygon PoS Mainnet finality. Transaction: ${hash}`);
        expect(text).toContain('Warte auf'); expect(text).toContain(hash);
        expect(localizePaymentMessage('ja', 'Connected wallet: <address>')).toContain('<address>');
        const failure = localizePaymentMessage('es', `The finalized transaction failed. No payment was accepted. Transaction: ${hash}. Do not pay again.`);
        expect(failure).toContain('No se aceptó'); expect(failure).toContain('No vuelvas a pagar');
        expect(failure).toContain(hash);
        expect(localizePaymentMessage('ko', 'External wallet error 123')).toContain('External wallet error 123');
    });
    it('detects browser preferences, allows an explicit switch, and isolates simultaneous checkouts', async () => {
        vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['ko-KR']);
        const Probe = () => { const { t, locale } = usePaymentLocalization(); return <div lang={locale}><PaymentLanguageSelector /><span>{t('Continue to wallet')}</span></div>; };
        const view = render(<><PaymentLocalizationProvider><Probe /></PaymentLocalizationProvider><PaymentLocalizationProvider locale="de"><Probe /></PaymentLocalizationProvider></>);
        await waitFor(() => expect(screen.getByText('지갑으로 계속')).toBeInTheDocument());
        expect(screen.getByText('Weiter zur Wallet')).toBeInTheDocument();
        fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'ja' } });
        expect(screen.getByText('ウォレットに進む')).toBeInTheDocument();
        expect(screen.getByText('Weiter zur Wallet')).toBeInTheDocument();
        view.unmount(); vi.restoreAllMocks();
    });
    it('switches language during approval without modifying the request or triggering payment', () => {
        const onPay = vi.fn();
        const request = Object.freeze({ amount: '50.000001', symbol: 'USDC', decimals: 6 });
        const model: PaymentFormProps = { networks: [], network: 'amoy', onNetworkChange: vi.fn(), wallets: [], wallet: 'rabby', onWalletChange: vi.fn(), assets: [], assetKey: 'usdc', onAssetChange: vi.fn(), recipient: '0xABC123', asset: request, isDonation: false, donationAmount: '', onAmountChange: vi.fn(), amountIsValid: true, acknowledged: false, onAcknowledgedChange: vi.fn(), busy: true, success: false, error: false, status: 'Approve the token transfer in your wallet...', onPay };
        render(<PaymentLocalizationProvider locale="en"><PaymentLanguageSelector /><PaymentForm {...model} /></PaymentLocalizationProvider>);
        fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), { target: { value: 'de' } });
        expect(screen.getByText('50,000001 USDC')).toBeInTheDocument();
        expect(screen.getByText('Genehmigen Sie den Token-Transfer in Ihrer Wallet...')).toBeInTheDocument();
        expect(screen.getByText('0xABC123')).toBeInTheDocument();
        expect(request.amount).toBe('50.000001'); expect(onPay).not.toHaveBeenCalled();
        expect(screen.getByRole('button', { name: 'Wird verarbeitet...' })).toBeDisabled();
    });
});
