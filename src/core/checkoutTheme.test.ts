import { buttonTextColor, checkoutThemeVariables, safeLogoUrl } from './checkoutTheme';

test('uses compatible defaults and keeps independent merchant themes isolated', () => {
    expect(checkoutThemeVariables()['--jp-surface']).toBe('#2e1065');
    expect(checkoutThemeVariables({ preset: 'light', primaryColor: '#fff' })).toMatchObject({
        '--jp-surface': '#ffffff', '--jp-primary': '#ffffff', '--jp-on-primary': '#000000'
    });
    expect(checkoutThemeVariables({ preset: 'dark' })['--jp-surface']).toBe('#111827');
    expect(checkoutThemeVariables()['--jp-primary']).toBe('#6b21a8');
});

test('rejects CSS injection and invalid runtime preset values', () => {
    expect(checkoutThemeVariables({ primaryColor: 'red; background:url(https://example.com)' })['--jp-primary']).toBe('#6b21a8');
    expect(checkoutThemeVariables({ preset: '__proto__' as 'light' })['--jp-surface']).toBe('#2e1065');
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
