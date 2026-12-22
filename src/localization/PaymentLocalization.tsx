import React from 'react';
import { messages, MessageKey } from './messages';
import { PAYMENT_LANGUAGES, PaymentLocale, resolvePaymentLocale } from './locales';

const columns: Record<Exclude<PaymentLocale, 'en'>, number> = { es: 0, 'pt-BR': 1, de: 2, 'zh-Hans': 3, ja: 4, ko: 5 };
type Values = Record<string, string | number>;
const decimalSeparator = (locale: PaymentLocale) => new Intl.NumberFormat(locale).formatToParts(1.1).find(part => part.type === 'decimal')?.value || '.';

/** Inputs never insert thousands separators. Parsing never changes magnitude or rounds. */
export const displayPaymentAmountInput = (value: string, locale: PaymentLocale) => value.replace('.', decimalSeparator(locale));
export const normalizePaymentAmountInput = (value: string, locale: PaymentLocale) => value.replace(decimalSeparator(locale), '.');
export function translatePaymentText(locale: PaymentLocale, key: MessageKey, values: Values = {}): string {
    const text = locale === 'en' ? key : messages[key]?.[columns[locale]] || key;
    // Replacement values are opaque text; never interpret addresses, merchant copy or HTML.
    return text.replace(/\{(\w+)\}/g, (placeholder, name) => String(values[name] ?? placeholder));
}

/** Format decimal strings without converting payment amounts to floating-point numbers. Display only. */
export function formatPaymentAmount(value: string | number, locale: PaymentLocale): string {
    const raw = String(value);
    if (!/^\d+(\.\d+)?$/.test(raw)) return raw;
    const [whole, fraction] = raw.split('.');
    const numberLocale = locale === 'zh-Hans' ? 'zh-CN' : locale;
    const integer = new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 0 }).format(BigInt(whole));
    const decimal = decimalSeparator(locale);
    return integer + (fraction === undefined ? '' : decimal + fraction);
}

/** Existing domain services expose English diagnostics. Localize owned templates at the UI boundary. */
export function localizePaymentMessage(locale: PaymentLocale, message: string): string {
    if (!message) return message;
    if (Object.prototype.hasOwnProperty.call(messages, message)) return translatePaymentText(locale, message as MessageKey);
    for (const key of Object.keys(messages) as MessageKey[]) {
        if (!key.includes('{')) continue;
        const names: string[] = [];
        const escaped = key.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, (_, name) => { names.push(name); return '(.+?)'; });
        const match = new RegExp(`^${escaped}$`, 's').exec(message);
        if (match) {
            const values = Object.fromEntries(names.map((name, index) => [name, name === 'message' ? localizePaymentMessage(locale, match[index + 1]) : match[index + 1]]));
            return translatePaymentText(locale, key, values);
        }
    }
    return locale === 'en' ? message : translatePaymentText(locale, 'Wallet or network details: {message}', { message });
}

interface Localization {
    locale: PaymentLocale;
    setLocale: (locale: PaymentLocale) => void;
    t: (key: MessageKey, values?: Values) => string;
    amount: (value: string | number) => string;
    message: (value: string) => string;
}
const defaultLocalization: Localization = { locale: 'en', setLocale: () => {}, t: (key, values) => translatePaymentText('en', key, values), amount: String, message: value => value };
const Context = React.createContext(defaultLocalization);
export const usePaymentLocalization = () => React.useContext(Context);

/** Per checkout, no global language mutation, storage access, or changes to the payment lifecycle. */
export function PaymentLocalizationProvider({ locale: requested, children }: { locale?: string; children: React.ReactNode }) {
    const parent = React.useContext(Context);
    const [selected, select] = React.useState<PaymentLocale>();
    const [detected, detect] = React.useState<PaymentLocale>('en');
    React.useEffect(() => {
        const update = () => detect(resolvePaymentLocale(typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language]));
        update();
        if (typeof window === 'undefined') return;
        window.addEventListener('languagechange', update);
        return () => window.removeEventListener('languagechange', update);
    }, []);
    React.useEffect(() => { select(undefined); }, [requested]);
    const locale = selected || (requested ? resolvePaymentLocale([requested]) : parent !== defaultLocalization ? parent.locale : detected);
    const value: Localization = { locale, setLocale: select, t: (key, values) => translatePaymentText(locale, key, values), amount: value => formatPaymentAmount(value, locale), message: value => localizePaymentMessage(locale, value) };
    return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function PaymentLanguageSelector() {
    const { locale, setLocale, t } = usePaymentLocalization();
    const id = React.useId();
    return <label className="payment-language-selector" htmlFor={id}><span>{t('Language')}</span>
        <select id={id} value={locale} onChange={event => setLocale(event.target.value as PaymentLocale)}>
            {PAYMENT_LANGUAGES.map(language => <option key={language.locale} value={language.locale} lang={language.locale}>{language.label}</option>)}
        </select>
    </label>;
}
