import React from 'react';
import algosdk from 'algosdk';
import PaymentPopup, { PaymentPopupProps } from './Components/PaymentPopup/PaymentPopup';
import { createAlgorandStablecoinPayment, createSolanaStablecoinPayment } from './config/stablecoins';
import { createPolygonStablecoinPayment } from './config/polygon';
import { createEthereumStablecoinPayment } from './config/ethereum';
import { isValidSolanaAddress } from './utils/solanaAssets';
import { isEvmAddress } from './utils/evmPayment';
import { PaymentResult } from './types/payment';
import './TestingPage.css';

/** Static harness with fixed public test networks and published test USDC identifiers. */
export default function TestingPage() {
    const [algorand, setAlgorand] = React.useState('');
    const [solana, setSolana] = React.useState('');
    const [evm, setEvm] = React.useState('');
    const [amount, setAmount] = React.useState('1.00');
    const [usePolygon, setUsePolygon] = React.useState(true);
    const [useEthereum, setUseEthereum] = React.useState(true);
    const [checkout, setCheckout] = React.useState<PaymentPopupProps | null>(null);
    const [open, setOpen] = React.useState(false);
    const [result, setResult] = React.useState<PaymentResult | null>(null);
    const [error, setError] = React.useState('');
    const start = (event: React.FormEvent) => {
        event.preventDefault(); setError('');
        if (!/^(0|[1-9]\d*)(\.\d{1,6})?$/.test(amount) || !/[1-9]/.test(amount)) {
            setError('Enter a positive USDC amount with at most six decimal places.'); return;
        }
        if ((algorand && !algosdk.isValidAddress(algorand)) || (solana && !isValidSolanaAddress(solana)) || (evm && !isEvmAddress(evm))) {
            setError('Check the receiver addresses for the enabled chains.'); return;
        }
        if (!algorand && !solana && !(evm && (usePolygon || useEthereum))) {
            setError('Enter at least one receiver address for an enabled test network.'); return;
        }
        setResult(null);
        setCheckout({ isOpen: true, onClose: () => setOpen(false), merchantWalletAddress: algorand, network: 'testnet',
            assets: algorand ? [createAlgorandStablecoinPayment('USDC', amount)] : [],
            solana: solana ? { network: 'devnet', merchantWalletAddress: solana, assets: [createSolanaStablecoinPayment('USDC', amount, 'devnet')] } : undefined,
            polygon: evm && usePolygon ? { network: 'amoy', merchantWalletAddress: evm, assets: [createPolygonStablecoinPayment('USDC', amount, 'amoy')] } : undefined,
            ethereum: evm && useEthereum ? { network: 'sepolia', merchantWalletAddress: evm, assets: [createEthereumStablecoinPayment('USDC', amount, 'sepolia')] } : undefined,
            receipt: { invoiceNumber: 'TEST-' + crypto.randomUUID(), memo: 'Public testnet checkout', total: amount },
            onPaymentComplete: setResult });
        setOpen(true);
    };
    const explorer = result ? {
        algorand: 'https://lora.algokit.io/testnet/transaction/', solana: 'https://explorer.solana.com/tx/',
        polygon: 'https://amoy.polygonscan.com/tx/', ethereum: 'https://sepolia.etherscan.io/tx/'
    }[result.chain] + encodeURIComponent(result.transaction.id) + (result.chain === 'solana' ? '?cluster=devnet' : '') : '';
    return <main className="testing-page">
        <h1>Testnet payment checkout</h1>
        <p>Use your existing test wallet. Enter a receiving address for each chain you want to offer; leave others blank.</p>
        <p>The payer needs test USDC and test ALGO, SOL, POL, or ETH for fees. Use different payer and receiver addresses.
            Algorand receivers must opt in to TestNet USDC. Solana wallets must be on Devnet.</p>
        <p><a href="https://faucet.circle.com/" target="_blank" rel="noreferrer">Get test USDC from Circle</a></p>
        <form onSubmit={start}>
            <label>Algorand TestNet receiver<input value={algorand} onChange={e => setAlgorand(e.target.value.trim())} autoComplete="off" /></label>
            <label>Solana Devnet receiver<input value={solana} onChange={e => setSolana(e.target.value.trim())} autoComplete="off" /></label>
            <label>EVM test receiver (Polygon / Ethereum)<input value={evm} onChange={e => setEvm(e.target.value.trim())} autoComplete="off" /></label>
            <label className="testing-toggle"><input type="checkbox" checked={usePolygon} onChange={e => setUsePolygon(e.target.checked)} />Offer Polygon Amoy</label>
            <label className="testing-toggle"><input type="checkbox" checked={useEthereum} onChange={e => setUseEthereum(e.target.checked)} />Offer Ethereum Sepolia</label>
            <label>Test USDC amount<input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
            {error && <p role="alert">{error}</p>}
            <button type="submit" disabled={!!checkout && !result}>Start test checkout</button>
            {checkout && !open && !result && <button type="button" onClick={() => setOpen(true)}>Resume checkout</button>}
        </form>
        {checkout && <PaymentPopup {...checkout} isOpen={open} />}
        {result && <section><h2>Payment confirmed</h2><p>{result.chain} · {result.network} · {result.asset.amount} {result.asset.symbol}</p>
            <a href={explorer} target="_blank" rel="noreferrer">View confirmed transaction</a>
            <pre>{JSON.stringify(result, null, 2)}</pre></section>}
    </main>;
}
