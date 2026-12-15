import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import CheckoutFrame from './CheckoutFrame';

test('focus enters the named dialog, wraps in both directions and restores the opener', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener); opener.focus();
    const view = render(<CheckoutFrame onClose={vi.fn()}><button>Last action</button></CheckoutFrame>);
    const dialog = screen.getByRole('dialog', { name: 'Secure Checkout' });
    expect(dialog).toHaveFocus();
    expect(opener).toHaveAttribute('inert');
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(screen.getByRole('button', { name: 'Close payment popup' })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
    expect(screen.getByRole('button', { name: 'Last action' })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(screen.getByRole('button', { name: 'Close payment popup' })).toHaveFocus();
    view.unmount(); expect(opener).toHaveFocus(); expect(opener).not.toHaveAttribute('inert'); opener.remove();
});

test('Escape dismisses only the top checkout and returns focus to the underlying dialog', () => {
    const firstClose = vi.fn(); const secondClose = vi.fn();
    const first = render(<CheckoutFrame onClose={firstClose}>First checkout</CheckoutFrame>);
    const firstDialog = screen.getByRole('dialog');
    const second = render(<CheckoutFrame onClose={secondClose}>Second checkout</CheckoutFrame>);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(secondClose).toHaveBeenCalledOnce(); expect(firstClose).not.toHaveBeenCalled();
    second.unmount(); expect(firstDialog).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' }); expect(firstClose).toHaveBeenCalledOnce();
    first.unmount(); expect(document.body.style.overflow).toBe('');
});

test('preview leaves focus and background interaction unchanged', () => {
    const opener = document.createElement('button'); document.body.appendChild(opener); opener.focus();
    const view = render(<CheckoutFrame preview>Appearance</CheckoutFrame>);
    expect(opener).toHaveFocus(); expect(opener).not.toHaveAttribute('inert');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    view.unmount(); opener.remove();
});

test('a wallet SDK approval modal can take focus without Escape closing checkout', () => {
    const close = vi.fn();
    const view = render(<CheckoutFrame onClose={close}>Checkout</CheckoutFrame>);
    const walletModal = document.createElement('div');
    walletModal.setAttribute('role', 'dialog'); walletModal.setAttribute('aria-modal', 'true');
    const approve = document.createElement('button'); walletModal.appendChild(approve); document.body.appendChild(walletModal);
    approve.focus(); expect(approve).toHaveFocus();
    fireEvent.keyDown(approve, { key: 'Escape' }); expect(close).not.toHaveBeenCalled();
    walletModal.remove(); view.unmount();
});
