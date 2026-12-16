import { buttonTextColor, checkoutThemeVariables, safeLogoUrl } from './checkoutTheme';

test('uses compatible defaults and keeps independent merchant themes isolated', () => {
    expect(checkoutThemeVariables()['--jp-surface']).toBe('#102541');
    expect(checkoutThemeVariables({ preset: 'light', primaryColor: '#fff' })).toMatchObject({
        '--jp-surface': '#ffffff', '--jp-primary': '#ffffff', '--jp-on-primary': '#000000'
    });
    expect(checkoutThemeVariables({ preset: 'dark' })['--jp-surface']).toBe('#0b1729');
    expect(checkoutThemeVariables()['--jp-primary']).toBe('#60a5fa');
});

test('rejects CSS injection and invalid runtime preset values', () => {
    expect(checkoutThemeVariables({ primaryColor: 'red; background:url(https://example.com)' })['--jp-primary']).toBe('#60a5fa');
    expect(checkoutThemeVariables({ preset: '__proto__' as 'light' })['--jp-surface']).toBe('#102541');
});

test('chooses readable text at both extremes and the luminance crossover', () => {
    expect(buttonTextColor('#000')).toBe('#ffffff');
    expect(buttonTextColor('#fff')).toBe('#000000');
    for (let channel = 0; channel <= 255; channel++) {
        const value = channel / 255;
        const luminance = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
        const background = '#' + channel.toString(16).padStart(2, '0').repeat(3);
        const contrast = buttonTextColor(background) === '#000000' ? (luminance + 0.05) / 0.05 : 1.05 / (luminance + 0.05);
        expect(contrast).toBeGreaterThanOrEqual(4.5);
    }
});

test('accepts merchant images but rejects executable, mixed-content and credential URLs', () => {
    expect(safeLogoUrl('/images/logo.png')).toBe('/images/logo.png');
    expect(safeLogoUrl('https://shop.example/logo.svg')).toBe('https://shop.example/logo.svg');
    for (const value of ['javascript:alert(1)', 'data:image/svg+xml,<svg/>', '//other.example/logo', '/\\other.example/logo', 'http://shop.example/logo', 'https://user:pass@shop.example/logo']) {
        expect(safeLogoUrl(value)).toBeUndefined();
    }
});


test('warm leather is an optional light-color-scheme preset with isolated merchant overrides', () => {
    expect(checkoutThemeVariables({ preset: 'leather' })).toMatchObject({
        '--jp-surface': '#faf6ef', '--jp-primary': '#795238', '--jp-text': '#352820', colorScheme: 'light'
    });
    expect(checkoutThemeVariables({ preset: 'leather', primaryColor: '#123456' })['--jp-primary']).toBe('#123456');
    expect(checkoutThemeVariables()['--jp-surface']).toBe('#102541');
});

test('every preset has readable text, status messages, action labels and field boundaries', () => {
    const luminance = (hex: string) => [1, 3, 5].map(position => parseInt(hex.slice(position, position + 2), 16) / 255)
        .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
        .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
    const contrast = (first: string, second: string) => {
        const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
        return (values[0] + .05) / (values[1] + .05);
    };
    for (const preset of ['classic', 'light', 'dark', 'leather'] as const) {
        const colors = checkoutThemeVariables({ preset });
        for (const token of ['text', 'muted', 'accent', 'info', 'success', 'error']) {
            expect(contrast(colors['--jp-' + token], colors['--jp-surface'])).toBeGreaterThanOrEqual(4.5);
        }
        expect(contrast(colors['--jp-on-primary'], colors['--jp-primary'])).toBeGreaterThanOrEqual(4.5);
        expect(contrast(colors['--jp-border'], colors['--jp-field'])).toBeGreaterThanOrEqual(3);
        expect(contrast(colors['--jp-infoBorder'], colors['--jp-field'])).toBeGreaterThanOrEqual(3);
    }
});
