import { CHECKOUT_THEME_PRESETS, DEFAULT_CHECKOUT_THEME_PRESET, type CheckoutThemePreset } from '../core/checkoutTheme';

/** A shareable appearance choice only; URL parameters never enable live transfers. */
export function getDemoAppearance(): CheckoutThemePreset {
    const value = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('theme');
    return CHECKOUT_THEME_PRESETS.find(preset => preset.value === value)?.value || DEFAULT_CHECKOUT_THEME_PRESET;
}
