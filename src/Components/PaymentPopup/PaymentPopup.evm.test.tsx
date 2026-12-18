import { act } from '@testing-library/react';
import { createJustPaymentClient } from '../../lib';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import PaymentPopup from './PaymentPopup';
import { createPolygonStablecoinPayment } from '../../config/polygon';
import { submitPolygonPayment } from '../../adapters/polygonPayment';
import { verifyEvmPayment } from '../../adapters/evmTransfer';

vi.mock('../../adapters/polygonPayment', () => ({ submitPolygonPayment: vi.fn() }));
vi.mock('../../adapters/evmTransfer', () => ({ verifyEvmPayment: vi.fn() }));
const submit = vi.mocked(submitPolygonPayment);
const verify = vi.mocked(verifyEvmPayment);
const recipient = '0x1111111111111111111111111111111111111111';
const asset = createPolygonStablecoinPayment('USDC', '3', 'amoy');
const props = { isOpen: true, onClose: vi.fn(), merchantWalletAddress: '',
    polygon: { network: 'amoy' as const, merchantWalletAddress: recipient, assets: [asset] } };
const pending = { hash: '0x' + 'a'.repeat(64), from: '0x2222222222222222222222222222222222222222',
    recipient, asset, network: 'amoy' as const, chainId: 80002, rpcUrl: 'https://example.test', data: '0x', receipt: 'invoice' };

beforeEach(() => { submit.mockReset(); verify.mockReset(); });

test('freezes the order through wallet approval, close/reopen, config updates and settlement', async () => {
    let resolveSubmission!: (value: typeof pending) => void;
    submit.mockReturnValue(new Promise(resolve => { resolveSubmission = resolve; }));
    verify.mockResolvedValue(0);
    const complete = vi.fn();
    const view = render(<PaymentPopup {...props} branding={{ merchantName: 'Original shop' }} theme={{ preset: 'light' }} onPaymentComplete={complete} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue to wallet' }));
    expect(screen.getByLabelText('Wallet')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Wallet'), { target: { value: JSON.stringify(['polygon:amoy', 'rabby']) } });
    expect(screen.getByLabelText('Wallet')).toHaveValue(JSON.stringify(['polygon:amoy', 'metamask']));
    const changed = { ...props, branding: { merchantName: 'Changed shop' }, theme: { preset: 'dark' as const }, polygon: { ...props.polygon, merchantWalletAddress: pending.from,
        assets: [createPolygonStablecoinPayment('USDC', '99', 'amoy')] } };
    view.rerender(<PaymentPopup {...changed} isOpen={false} onPaymentComplete={complete} />);
    view.rerender(<PaymentPopup {...changed} onPaymentComplete={complete} />);
    expect(screen.getByText(recipient)).toBeInTheDocument();
    expect(screen.getByText('Original shop')).toBeInTheDocument();
    expect(screen.queryByText('Changed shop')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog').style.getPropertyValue('--jp-surface')).toBe('#ffffff');
    expect(screen.getByText('3 USDC')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Processing...' })).toBeDisabled();
    resolveSubmission(pending);
    await waitFor(() => expect(complete).toHaveBeenCalledOnce());
    expect(submit).toHaveBeenCalledOnce();
    expect(complete.mock.calls[0][0].asset.amount).toBe('3');
    expect(screen.getByRole('button', { name: 'Payment complete' })).toBeDisabled();
});

test('uncertain send results keep all payment choices locked', async () => {
    submit.mockRejectedValue(new Error('Submission status unknown. Check the wallet.'));
    const complete = vi.fn();
    render(<PaymentPopup {...props} onPaymentComplete={complete} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue to wallet' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Check wallet transaction' })).toBeDisabled());
    expect(screen.getByLabelText('Wallet')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Check wallet transaction' }));
    expect(submit).toHaveBeenCalledOnce();
    expect(complete).not.toHaveBeenCalled();
});

test('explicit rejection permits a new selection without reporting success', async () => {
    submit.mockRejectedValue(new Error('User rejected signing'));
    render(<PaymentPopup {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue to wallet' }));
    await waitFor(() => expect(screen.getByLabelText('Wallet')).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Wallet'), { target: { value: JSON.stringify(['polygon:amoy', 'coinbase']) } });
    expect(screen.getByLabelText('Wallet')).toHaveValue(JSON.stringify(['polygon:amoy', 'coinbase']));
    expect(verify).not.toHaveBeenCalled();
});


test('client configuration updates preserve a pending payment and apply to the next checkout', async () => {
    let resolveSubmission!: (value: typeof pending) => void;
    submit.mockReturnValue(new Promise(resolve => { resolveSubmission = resolve; }));
    verify.mockResolvedValue(0);
    const complete = vi.fn(); const client = createJustPaymentClient();
    try {
        act(() => { client.init({ polygon: props.polygon, onPaymentComplete: complete }); });
        fireEvent.click(screen.getByRole('button', { name: 'Continue to wallet' }));
        act(() => {
            client.configureSection('polygon', { merchantWalletAddress: pending.from,
                assets: [createPolygonStablecoinPayment('USDC', '99', 'amoy')] })
                .setConfigurationField('branding', 'merchantName', 'Next checkout')
                .configureSection('ethereum', { network: 'sepolia' });
        });
        expect(screen.getByText(recipient)).toBeInTheDocument();
        expect(screen.getByText('3 USDC')).toBeInTheDocument();
        expect(screen.getByLabelText('Wallet')).toBeDisabled();
        expect(screen.queryByText('Next checkout')).not.toBeInTheDocument();
        resolveSubmission(pending);
        await waitFor(() => expect(complete).toHaveBeenCalledOnce());
        expect(submit).toHaveBeenCalledOnce();
        act(() => { client.close(); });
        act(() => { client.open(); });
        await waitFor(() => expect(screen.getByText('99 USDC')).toBeInTheDocument());
        expect(screen.getByText('Next checkout')).toBeInTheDocument();
        expect(screen.getByText(pending.from)).toBeInTheDocument();
        expect(screen.getByLabelText('Chain').querySelectorAll('option')).toHaveLength(1);
    } finally { act(() => { client.destroy(); }); }
});
