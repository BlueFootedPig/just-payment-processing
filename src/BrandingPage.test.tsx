import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import BrandingPage from './BrandingPage';

test('exports settings matching the shared preview without enabling payments', () => {
    render(<BrandingPage />);
    fireEvent.change(screen.getByLabelText('Shop name'), { target: { value: 'Little Shop' } });
    fireEvent.change(screen.getByLabelText('Theme'), { target: { value: 'dark' } });
    const settings = JSON.parse((screen.getByLabelText('Copy checkout branding settings') as HTMLTextAreaElement).value);
    expect(settings.branding.merchantName).toBe('Little Shop');
    expect(settings.theme.preset).toBe('dark');
    expect(screen.getByText('Little Shop')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pay 5.00 USDC · Preview' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
