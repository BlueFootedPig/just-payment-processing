export interface CheckoutBranding {
    merchantName?: string;
    /** HTTPS image or a root-relative image hosted by the merchant. */
    logoUrl?: string;
}

export const CHECKOUT_THEME_PRESETS = [
    { value: 'leather', label: 'Warm leather' },
    { value: 'classic', label: 'Classic blue' },
    { value: 'light', label: 'Light blue' },
    { value: 'dark', label: 'Dark blue' }
] as const;
export type CheckoutThemePreset = typeof CHECKOUT_THEME_PRESETS[number]['value'];

export const DEFAULT_CHECKOUT_THEME_PRESET: CheckoutThemePreset = 'leather';

export interface CheckoutTheme {
    /** Base palette; omitted or invalid values use Warm leather. Custom fields override the preset. */
    preset?: CheckoutThemePreset;
    /** Opaque #RGB or #RRGGBB. Button text contrast is selected automatically. */
    primaryColor?: string;
    corners?: 'rounded' | 'square' | 'pill';
    font?: 'system' | 'sans' | 'serif';
}

const palettes = {
    classic: { surface: '#102541', field: '#183657', text: '#ffffff', muted: '#cbd5e1', border: '#7a96b8',
        primary: '#60a5fa', accent: '#c4b5fd', info: '#a6dfff', infoBorder: '#67c8ff', success: '#86efac', error: '#fca5a5' },
    light: { surface: '#ffffff', field: '#f8fafc', text: '#17202a', muted: '#475569', border: '#64748b',
        primary: '#1d4ed8', accent: '#6d28d9', info: '#075985', infoBorder: '#0369a1', success: '#166534', error: '#b91c1c' },
    leather: { surface: '#faf6ef', field: '#fffaf3', text: '#352820', muted: '#6b5746', border: '#9a7a5b',
        primary: '#795238', accent: '#795238', info: '#6b4933', infoBorder: '#946038', success: '#326344', error: '#9f3026' },
    dark: { surface: '#0b1729', field: '#142840', text: '#f9fafb', muted: '#cbd5e1', border: '#94a3b8',
        primary: '#60a5fa', accent: '#60a5fa', info: '#bae6fd', infoBorder: '#38bdf8', success: '#86efac', error: '#fca5a5' }
};

function normalizeColor(value: unknown): string | undefined {
    if (typeof value !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) return undefined;
    return value.length === 4 ? '#' + value.slice(1).split('').map(c => c + c).join('') : value;
}

/** Black or white guarantees at least 4.5:1 contrast against an opaque sRGB color. */
export function buttonTextColor(color: string): '#000000' | '#ffffff' {
    const hex = normalizeColor(color) || palettes[DEFAULT_CHECKOUT_THEME_PRESET].primary;
    const channels = [1, 3, 5].map(i => {
        const value = parseInt(hex.slice(i, i + 2), 16) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    return (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? '#000000' : '#ffffff';
}

/** Scoped tokens keep merchant appearance independent of payment/chain adapters. */
export function checkoutThemeVariables(theme: CheckoutTheme = {}): Record<string, string> {
    const preset = Object.prototype.hasOwnProperty.call(palettes, theme.preset || '') ? theme.preset! : DEFAULT_CHECKOUT_THEME_PRESET;
    const palette = palettes[preset];
    const primary = normalizeColor(theme.primaryColor) || palette.primary;
    return {
        ...Object.fromEntries(Object.entries(palette).map(([key, value]) => [`--jp-${key}`, value])),
        '--jp-primary': primary,
        '--jp-on-primary': buttonTextColor(primary),
        '--jp-radius': theme.corners === 'square' ? '4px' : '12px',
        '--jp-control-radius': theme.corners === 'square' ? '4px' : theme.corners === 'pill' ? '24px' : '8px',
        '--jp-font': theme.font === 'serif' ? "Georgia, 'Times New Roman', serif" : theme.font === 'sans'
            ? 'Arial, Helvetica, sans-serif' : "system-ui, -apple-system, 'Segoe UI', sans-serif",
        colorScheme: preset === 'light' || preset === 'leather' ? 'light' : 'dark'
    };
}

export function safeLogoUrl(value: unknown): string | undefined {
    if (typeof value !== 'string' || value.length > 2048 || /[\s\\]/.test(value)) return undefined;
    if (/^\/(?!\/)/.test(value)) return value;
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined;
    } catch { return undefined; }
}
