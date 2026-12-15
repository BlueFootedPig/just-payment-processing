import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';

vi.mock('@txnlab/use-wallet-react', () => ({
  WalletManager: vi.fn(),
  WalletProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useNetwork: () => ({
    activeNetwork: 'testnet',
    setActiveNetwork: vi.fn().mockResolvedValue(undefined)
  }),
  useWallet: () => ({
    wallets: [],
    activeWallet: null,
    activeAddress: null,
    signTransactions: vi.fn()
  })
}));

vi.mock('@txnlab/use-wallet-pera', () => ({ pera: vi.fn(() => ({ id: 'pera' })) }));
vi.mock('@txnlab/use-wallet-exodus', () => ({ exodus: vi.fn(() => ({ id: 'exodus' })) }));

import App from './App';

test('starts in test mode and makes live mode explicit without submitting a payment', () => {
  render(<App />);
  expect(screen.getByRole('radio', { name: 'Testnets' })).toBeChecked();
  expect(screen.getByLabelText('Destination wallet')).toHaveValue('');
  expect(screen.getByRole('button', { name: 'Review test transfer' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: 'Live networks' }));
  expect(screen.getByText('Live mode — transfers real funds.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Review live transfer' })).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
