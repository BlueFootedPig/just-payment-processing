/** Locale identifiers are UI settings, independent of accepted assets or payment chains. */
export const PAYMENT_LANGUAGES = [
    { locale: 'en', label: 'English' },
    { locale: 'es', label: 'Español' },
    { locale: 'pt-BR', label: 'Português (Brasil)' },
    { locale: 'de', label: 'Deutsch' },
    { locale: 'zh-Hans', label: '简体中文' },
    { locale: 'ja', label: '日本語' },
    { locale: 'ko', label: '한국어' }
] as const;
export type PaymentLocale = typeof PAYMENT_LANGUAGES[number]['locale'];

/** Respect ordered browser preferences. Do not infer language from a country, wallet or currency. */
export function resolvePaymentLocale(preferences: readonly string[] = []): PaymentLocale {
    for (const preference of preferences) {
        const language = preference.toLowerCase().replace(/_/g, '-');
        if (language === 'zh' || language === 'zh-hans' || /^zh-(cn|sg)(-|$)/.test(language) || language.startsWith('zh-hans-')) return 'zh-Hans';
        // Traditional Chinese is not presented as a Simplified Chinese translation.
        if (language.startsWith('zh-')) continue;
        const base = language.split('-')[0];
        if (base === 'pt') return 'pt-BR';
        if (base === 'en' || base === 'es' || base === 'de' || base === 'ja' || base === 'ko') return base;
    }
    return 'en';
}
