import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { toDataURL } from 'qrcode';
import PaymentPopup from './PaymentPopup';
import { createSolanaStablecoinPayment } from '../../config/stablecoins';

vi.mock('qrcode', () => ({ toDataURL: vi.fn(async () => 'data:image/png;base64,AA==') }));
vi.mock('../../adapters/solanaPayment', async importOriginal => {
    const original = await importOriginal<typeof import('../../adapters/solanaPayment')>();
    return { ...original, callSolanaRpc: vi.fn(() => new Promise(() => {})) };
});

test('scanning locks one request across configuration updates and close/reopen without reporting approval', async () => {
    const complete = vi.fn(); const close = vi.fn();
    const configuration = { merchantWalletAddress: '', isOpen: true, onClose: close, onPaymentComplete: complete,
        receipt: 'QR-INVOICE', solana: { merchantWalletAddress: '11111111111111111111111111111111', network: 'devnet' as const,
            assets: [createSolanaStablecoinPayment('USDC', '1', 'devnet')] } };
    const view = render(<PaymentPopup {...configuration} />);
    fireEvent.click(screen.getByRole('button', { name: 'Scan with phone wallet' }));
    expect(await screen.findByAltText('QR code for this payment request')).toBeInTheDocument();
    const uri = vi.mocked(toDataURL).mock.calls[0][0] as string;
    expect(uri).toContain('solana:11111111111111111111111111111111?');
    expect(uri).toContain('amount=1&'); expect(uri).toContain('memo=QR-INVOICE');
    expect(screen.getByLabelText('Asset')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Scan with phone wallet' })).toBeDisabled();
    const changed = { ...configuration, solana: { ...configuration.solana, assets: [createSolanaStablecoinPayment('USDC', '99', 'devnet')] } };
    view.rerender(<PaymentPopup {...changed} isOpen={false} />);
    view.rerender(<PaymentPopup {...changed} />);
    expect(await screen.findByAltText('QR code for this payment request')).toBeInTheDocument();
    expect(new Set(vi.mocked(toDataURL).mock.calls.map(call => call[0]))).toEqual(new Set([uri]));
    expect(complete).not.toHaveBeenCalled();
    view.unmount();
});
