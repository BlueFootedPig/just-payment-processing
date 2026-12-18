import React from 'react';
import { afterEach, expect, test } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import TransferPage from './TransferPage';

afterEach(() => { window.history.replaceState(null, '', '/'); });

test('shareable leather preview colors the page and checkout without enabling live transfers', () => {
    window.history.replaceState(null, '', '/?theme=leather&live=true');
    const { container } = render(<TransferPage />);
    expect(screen.getByLabelText('Appearance')).toHaveValue('leather');
    expect(screen.getByLabelText('Testnets')).toBeChecked();
    expect((container.querySelector('.transfer-site') as HTMLElement).style.getPropertyValue('--jp-surface')).toBe('#faf6ef');
    fireEvent.change(screen.getByLabelText('Blockchain'), { target: { value: 'polygon' } });
    fireEvent.change(screen.getByLabelText('Destination wallet'), { target: { value: '0x' + '1'.repeat(40) } });
    fireEvent.click(screen.getByRole('button', { name: 'Review test transfer' }));
    expect(screen.getByRole('dialog').style.getPropertyValue('--jp-surface')).toBe('#faf6ef');
    expect(screen.getByLabelText('Appearance')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Appearance'), { target: { value: 'dark' } });
    expect(screen.getByRole('dialog').style.getPropertyValue('--jp-surface')).toBe('#faf6ef');
});

test('appearance changes are shareable and invalid query values use the leather default', () => {
    window.history.replaceState(null, '', '/?theme=__proto__');
    render(<TransferPage />);
    expect(screen.getByLabelText('Appearance')).toHaveValue('leather');
    fireEvent.change(screen.getByLabelText('Appearance'), { target: { value: 'leather' } });
    expect(new URLSearchParams(window.location.search).get('theme')).toBe('leather');
    expect(screen.getByRole('link', { name: 'Customize checkout' })).toHaveAttribute('href', '?mode=branding&theme=leather');
    expect(screen.getByLabelText('Testnets')).toBeChecked();
});


test('the public transfer page opens in leather while explicit blue remains available', () => {
    window.history.replaceState(null, '', '/');
    const { container } = render(<TransferPage />);
    expect(screen.getByLabelText('Appearance')).toHaveValue('leather');
    expect(container.querySelector('.transfer-site')).toHaveAttribute('data-theme', 'leather');
    fireEvent.change(screen.getByLabelText('Appearance'), { target: { value: 'classic' } });
    expect(container.querySelector('.transfer-site')).toHaveAttribute('data-theme', 'classic');
    expect(screen.getByLabelText('Testnets')).toBeChecked();
});
