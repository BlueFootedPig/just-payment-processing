import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import PaymentPopup from './PaymentPopup';
import { PaymentAsset } from '../../types/payment';
import { createPolygonStablecoinPayment } from '../../config/polygon';
import { createEthereumStablecoinPayment } from '../../config/ethereum';
import { within } from '@testing-library/react';
import { WalletManager } from '@txnlab/use-wallet-react';

vi.mock('@txnlab/use-wallet-react', () => ({
    WalletManager: vi.fn(),
    WalletProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    useNetwork: () => ({
        activeNetwork: 'testnet',
        setActiveNetwork: vi.fn().mockResolvedValue(undefined)
    }),
    useWallet: () => ({
        wallets: [
            {
                id: 'pera',
                metadata: { name: 'Pera Wallet' },
                connect: vi.fn().mockResolvedValue([{ address: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ' }]),
                setActive: vi.fn()
            }
        ],
        activeWallet: null,
        activeAddress: null,
        signTransactions: vi.fn()
    })
}));

vi.mock('@txnlab/use-wallet-pera', () => ({ pera: vi.fn(() => ({ id: 'pera' })) }));
vi.mock('@txnlab/use-wallet-exodus', () => ({ exodus: vi.fn(() => ({ id: 'exodus' })) }));

const assets: PaymentAsset[] = [
    {
        symbol: 'USDC',
        name: 'USDC',
        amount: '5.00',
        decimals: 6,
        assetIds: {
            testnet: 67395862,
            mainnet: 31566704
        }
    },
    {
        symbol: 'DDR',
        name: 'DeDigitalRights Token',
        amount: '10.00',
        decimals: 6,
        assetIds: {
            testnet: 15956644
        }
    }
];

test('changing checkout language preserves chain selection and the wallet adapter instance', () => {
    render(<PaymentPopup isOpen onClose={vi.fn()} locale="en"
        merchantWalletAddress="PCOIWU4P4K2XZDNDN2C63W4CBRMFVU55STSS26LDUNQE4AKZEGPOULSQPE"
        network="testnet" assets={assets} />);
    const managerCalls = vi.mocked(WalletManager).mock.calls.length;
    const assetValue = (screen.getByRole('combobox', { name: 'Asset' }) as HTMLSelectElement).value;
    fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), { target: { value: 'ja' } });
    expect(screen.getByRole('dialog')).toHaveAttribute('lang', 'ja');
    expect(screen.getByRole('heading', { name: '暗号資産で支払う' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: '資産' })).toHaveValue(assetValue);
    expect(vi.mocked(WalletManager).mock.calls.length).toBe(managerCalls);
});

test('peg-and-wallet props need no placeholder merchant address and expose only configured combinations', () => {
    render(<PaymentPopup isOpen onClose={vi.fn()} payments={[{ peg: 'EUR', amount: '70' }]}
        wallets={[{ chain: 'algorand', address: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ' },
            { chain: 'solana', address: 'AH7PN9Xfo9coPzyfESCAHP2xb7TLhzU8pP4uAqGDiwME' }]} />);
    const asset = screen.getByRole('combobox', { name: 'Asset' });
    expect(within(asset).getByRole('option', { name: /Quantoz Euro.*70 EURQ/ })).toBeInTheDocument();
    expect(within(asset).getByRole('option', { name: /Euro Coin.*70 EURC/ })).toBeInTheDocument();
    expect(within(asset).queryByRole('option', { name: /USDC/ })).not.toBeInTheDocument();
    fireEvent.change(asset, { target: { value: JSON.stringify(['solana:mainnet-beta', 'HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr']) } });
    expect(screen.getByRole('combobox', { name: 'Chain' })).toHaveValue('solana');
    expect(screen.getByText('AH7PN9Xfo9coPzyfESCAHP2xb7TLhzU8pP4uAqGDiwME')).toBeInTheDocument();
});

test('shows only assets supported by the active network', () => {
    render(
        <PaymentPopup
            isOpen
            onClose={vi.fn()}
            merchantWalletAddress="PCOIWU4P4K2XZDNDN2C63W4CBRMFVU55STSS26LDUNQE4AKZEGPOULSQPE"
            network="mainnet"
            assets={assets}
        />
    );

    expect(screen.queryByRole('combobox', { name: 'Network' })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: /USDC.*Algorand/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /usdc/i })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /dedigitalrights/i })).not.toBeInTheDocument();
});

test('shows a readable receipt with the total first and no internal metadata', () => {
    render(
        <PaymentPopup
            isOpen
            onClose={vi.fn()}
            merchantWalletAddress="PCOIWU4P4K2XZDNDN2C63W4CBRMFVU55STSS26LDUNQE4AKZEGPOULSQPE"
            network="testnet"
            assets={assets}
            receipt={{
                invoiceNumber: 'INV-TESTNET-1001',
                memo: 'Thank you for your order.',
                merchant: 'Internal payment processor',
                items: [{ sku: 'APPLES-INTERNAL', description: 'Apples', quantity: 2, total: '3.50' }]
            }}
        />
    );

    expect(screen.getByText('Receipt Note')).toBeInTheDocument();
    expect(screen.getByText(/INV-TESTNET-1001/)).toBeInTheDocument();
    const receipt = screen.getByLabelText('Receipt Note');
    expect(receipt.firstElementChild).toHaveTextContent('Total to pay');
    expect(receipt).toHaveTextContent('Thank you for your order.');
    expect(receipt).toHaveTextContent('2 × Apples');
    expect(receipt).toHaveTextContent('3.50');
    expect(receipt).toHaveTextContent('Total to pay');
    expect(receipt).not.toHaveTextContent('APPLES-INTERNAL');
    expect(receipt).not.toHaveTextContent('Internal payment processor');
    expect(receipt).not.toHaveTextContent('{');
});

test('requires a fixed merchant network instead of exposing ambiguous network choices', () => {
    const view = render(
        <PaymentPopup
            isOpen
            onClose={vi.fn()}
            merchantWalletAddress="PCOIWU4P4K2XZDNDN2C63W4CBRMFVU55STSS26LDUNQE4AKZEGPOULSQPE"
            assets={assets}
        />
    );

    expect(screen.getByRole('status')).toHaveTextContent('Configure one network per chain for checkout.');
    expect(screen.queryByRole('button', { name: 'Continue to wallet' })).not.toBeInTheDocument();
    view.rerender(<PaymentPopup isOpen onClose={vi.fn()} network="testnet"
        merchantWalletAddress="PCOIWU4P4K2XZDNDN2C63W4CBRMFVU55STSS26LDUNQE4AKZEGPOULSQPE" assets={assets} />);
    expect(screen.getByLabelText('Chain')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Network' })).not.toBeInTheDocument();
});

test('keeps wallet connection joined to the final pay action', () => {
    render(
        <PaymentPopup
            isOpen
            onClose={vi.fn()}
            merchantWalletAddress="PCOIWU4P4K2XZDNDN2C63W4CBRMFVU55STSS26LDUNQE4AKZEGPOULSQPE"
            network="testnet"
            assets={assets}
        />
    );

    expect(screen.getByRole('button', { name: /continue to wallet/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /connect pera/i })).not.toBeInTheDocument();
});

test('offers the supported Algorand wallets through the wallet wrapper', () => {
    render(
        <PaymentPopup
            isOpen
            onClose={vi.fn()}
            merchantWalletAddress="PCOIWU4P4K2XZDNDN2C63W4CBRMFVU55STSS26LDUNQE4AKZEGPOULSQPE"
            network="testnet"
            assets={assets}
        />
    );

    expect(screen.getByLabelText('Wallet')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Pera Wallet' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Exodus' })).toBeInTheDocument();
});

test('donation acknowledgment resets on recipient changes and reopening checkout', () => {
    const props = {
        isOpen: true, mode: 'donation' as const, network: 'testnet' as const,
        onClose: vi.fn(), assets,
        merchantWalletAddress: 'VJVQKGORMMHVVA2W3OEODQTRNY6YQ73MRZYUYJVT3YHO3C6VVJK7YHQLBM'
    };
    const view = render(<PaymentPopup {...props} />);
    fireEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('checkbox')).toBeChecked();
    const changed = { ...props, merchantWalletAddress: 'PCOIWU4P4K2XZDNDN2C63W4CBRMFVU55STSS26LDUNQE4AKZEGPOULSQPE' };
    view.rerender(<PaymentPopup {...changed} />);
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    fireEvent.click(screen.getByRole('checkbox'));
    view.rerender(<PaymentPopup {...changed} isOpen={false} />);
    view.rerender(<PaymentPopup {...changed} />);
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.getByRole('button', { name: /donate 5.00 usdc/i })).toBeDisabled();
});

const evmRecipient = '0x1111111111111111111111111111111111111111';
const polygon = { network: 'amoy' as const, merchantWalletAddress: evmRecipient,
    assets: [createPolygonStablecoinPayment('USDC', '3.00', 'amoy')] };
const ethereum = { network: 'sepolia' as const, merchantWalletAddress: evmRecipient,
    assets: [createEthereumStablecoinPayment('USDC', '4.00', 'sepolia')] };
const multiProps = { isOpen: true, onClose: vi.fn(), network: 'testnet' as const,
    merchantWalletAddress: 'VJVQKGORMMHVVA2W3OEODQTRNY6YQ73MRZYUYJVT3YHO3C6VVJK7YHQLBM', assets, polygon, ethereum };
const choice = (route: string, id: string) => JSON.stringify([route, id]);

test('checkout labels show chain names without network or test decorations', () => {
    render(<PaymentPopup {...multiProps} />);
    expect(screen.queryByRole('combobox', { name: 'Network' })).not.toBeInTheDocument();
    const labels = [...within(screen.getByLabelText('Asset')).getAllByRole('option'),
        ...within(screen.getByLabelText('Wallet')).getAllByRole('option')].map(option => option.textContent).join(' ');
    expect(labels).not.toMatch(/Mainnet|Testnet|Amoy|Sepolia|\(test\)/i);
    expect(labels).toContain('USD Coin - 3.00 USDC · Polygon PoS');
    expect(labels).toContain('Rabby · Ethereum');
    fireEvent.change(screen.getByLabelText('Wallet'), { target: { value: choice('polygon:amoy', 'rabby') } });
    expect(screen.getByText('Changed to USDC · Polygon PoS')).toBeInTheDocument();
});

test('other-chain wallets switch route and highlight only the automatic changes', () => {
    render(<PaymentPopup {...multiProps} />);
    const wallet = screen.getByLabelText('Wallet');
    const walletOptions = within(wallet).getAllByRole('option');
    expect(walletOptions[0]).toHaveTextContent('Pera Wallet');
    expect(walletOptions[2]).toBeDisabled();
    fireEvent.change(wallet, { target: { value: choice('polygon:amoy', 'rabby') } });
    expect(screen.getByLabelText('Chain')).toHaveValue('polygon');
    expect(screen.getByLabelText('Wallet')).toHaveValue(choice('polygon:amoy', 'rabby'));
    expect(screen.getByText('Changed to Polygon PoS')).toBeInTheDocument();
    expect(screen.getByLabelText('Chain')).toHaveClass('payment-selection-changed');
    expect(screen.getByLabelText('Wallet')).not.toHaveClass('payment-selection-changed');
    expect(screen.getByText('3.00 USDC')).toBeInTheDocument();
    expect(within(screen.getByLabelText('Asset')).getByRole('option', { name: /DDR.*Algorand/ })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Chain'), { target: { value: 'ethereum' } });
    expect(screen.getByLabelText('Wallet')).toHaveValue(choice('ethereum:sepolia', 'rabby'));
    expect(screen.queryByText('Changed to Polygon PoS')).not.toBeInTheDocument();
});

test('other-chain assets switch chain and pick its first allowed wallet', () => {
    render(<PaymentPopup {...multiProps} ethereum={{ ...ethereum, wallets: ['coinbase', 'rabby'] }} />);
    fireEvent.change(screen.getByLabelText('Asset'), { target: { value: choice('ethereum:sepolia', ethereum.assets[0].contract.toLowerCase()) } });
    expect(screen.getByLabelText('Chain')).toHaveValue('ethereum');
    expect(screen.getByLabelText('Wallet')).toHaveValue(choice('ethereum:sepolia', 'coinbase'));
    expect(screen.getByText('Changed to Coinbase Wallet')).toBeInTheDocument();
    expect(screen.getByLabelText('Asset')).not.toHaveClass('payment-selection-changed');
    fireEvent.change(screen.getByLabelText('Wallet'), { target: { value: choice('ethereum:sepolia', 'rabby') } });
    expect(screen.queryByText('Changed to Coinbase Wallet')).not.toBeInTheDocument();
    expect(screen.getByText('Changed to Ethereum')).toBeInTheDocument();
});

test('invalid and removed routes never become selectable fallback methods', () => {
    const invalid = [{ symbol: 'USDC', amount: '-1', assetIds: { testnet: 1 } }];
    const view = render(<PaymentPopup {...multiProps} assets={invalid} ethereum={undefined} />);
    expect(screen.getByLabelText('Chain')).toHaveValue('polygon');
    expect(screen.queryByRole('option', { name: /Algorand|Ethereum|Pera|Exodus/ })).not.toBeInTheDocument();
    view.rerender(<PaymentPopup {...multiProps} assets={[]} polygon={undefined} ethereum={ethereum} />);
    expect(screen.getByLabelText('Chain')).toHaveValue('ethereum');
    expect(screen.queryByRole('option', { name: /Polygon/ })).not.toBeInTheDocument();
    view.rerender(<PaymentPopup {...multiProps} assets={[]} polygon={undefined} ethereum={{ ...ethereum, assets: [] }} />);
    expect(screen.getByText('No payment methods available.')).toBeInTheDocument();
    // Language remains selectable even when no payment routes are available.
    expect(screen.queryByRole('combobox', { name: 'Network' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Wallet' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Asset' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue to wallet' })).not.toBeInTheDocument();
});

test('separator and fabricated choices are ignored, and donation consent resets on automatic changes', () => {
    render(<PaymentPopup {...multiProps} mode="donation" />);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.change(screen.getByLabelText('Wallet'), { target: { value: '__other__' } });
    expect(screen.getByLabelText('Chain')).toHaveValue('algorand');
    expect(screen.getByRole('checkbox')).toBeChecked();
    fireEvent.change(screen.getByLabelText('Wallet'), { target: { value: choice('polygon:amoy', 'coinbase') } });
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.getByRole('button', { name: /Donate/ })).toBeDisabled();
});
