import React from 'react';
import { createRoot } from 'react-dom/client';
import { PaymentPopup, createTestCheckoutConfiguration } from 'just-payment-processing/react';
import type { InitOptions, PaymentResult } from 'just-payment-processing/core';
import 'just-payment-processing/style.css';
import './style.css';

declare const __CANDIDATE__: { version: string; filename: string; sha256: string };
const candidate = __CANDIDATE__;
const options = [
    { id: 'algorand', label: 'Algorand TestNet', wallets: 'Pera; Exodus where TestNet is available', fee: 'test ALGO' },
    { id: 'solana', label: 'Solana Devnet', wallets: 'Solana Pay-compatible wallet; link and QR support varies', fee: 'test SOL' },
    { id: 'polygon', label: 'Polygon Amoy', wallets: 'MetaMask, Coinbase Wallet, Rabby browser providers', fee: 'test POL' },
    { id: 'ethereum', label: 'Ethereum Sepolia', wallets: 'MetaMask, Coinbase Wallet, Rabby browser providers', fee: 'test ETH' }
] as const;
type Chain = typeof options[number]['id'];
function App() {
    const [chain, setChain] = React.useState<Chain>('polygon');
    const [receiver, setReceiver] = React.useState('');
    const [configuration, setConfiguration] = React.useState<InitOptions>();
    const [attemptDetails, setAttemptDetails] = React.useState<{ chain: Chain; receiver: string }>();
    const [open, setOpen] = React.useState(false);
    const [busy, setBusy] = React.useState(false);
    const [result, setResult] = React.useState<PaymentResult>();
    const [error, setError] = React.useState('');
    const [wallet, setWallet] = React.useState('');
    const [outcome, setOutcome] = React.useState('Not completed');
    const [notes, setNotes] = React.useState('');
    const active = !!configuration && !result;
    const selected = options.find(option => option.id === chain)!;
    const reportState = React.useCallback((state: { busy: boolean }) => setBusy(state.busy), []);
    const start = (event: React.FormEvent) => {
        event.preventDefault();
        if (active) return;
        try {
            const checkout = createTestCheckoutConfiguration(receiver.trim(), chain);
            setAttemptDetails({ chain, receiver: receiver.trim() }); setConfiguration(checkout); setResult(undefined); setError(''); setOpen(true);
        } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not prepare test payment.'); }
    };
    const downloadReport = () => {
        const reportChain = result?.chain || attemptDetails?.chain || chain;
        const report = { candidate, recordedAt: new Date().toISOString(), browser: navigator.userAgent,
            chain: reportChain, network: options.find(option => option.id === reportChain)?.label, receiver: attemptDetails?.receiver || '', wallet, outcome, notes,
            transaction: result?.transaction, asset: result?.asset };
        const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
        const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'just-payment-wallet-test.json'; anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    return <main>
        <header><span className="badge">Release candidate · Testnets only</span><h1>Just Payment wallet test</h1>
            <p>Pay directly. Keep the receipt.</p><p>Testing package <strong>{candidate.version}</strong>, installed from its release archive.</p></header>
        <section className="notice"><strong>Use test tokens only.</strong> This candidate has automated coverage; real-wallet combinations are awaiting community verification. Never enter a seed phrase or private key.</section>
        <form onSubmit={start}><fieldset disabled={active}>
            <legend>Try a 1.00 test USDC transfer</legend>
            <label>Test network<select value={chain} onChange={event => setChain(event.target.value as Chain)}>{options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
            <label>Receiving wallet address<input required autoComplete="off" spellCheck={false} value={receiver} onChange={event => setReceiver(event.target.value)} placeholder="Your receiving address on this test network" /></label>
            <p>Sending wallet: choose and connect it in checkout. Your wallet asks for approval.</p>
            <p><strong>{selected.wallets}.</strong> Sender needs 1.00 test USDC and {selected.fee} for fees. Use a different receiving account.</p>
            {chain === 'algorand' && <p>The receiver must opt in to TestNet USDC before testing.</p>}
            {chain === 'solana' && <p>Switch the wallet to Devnet before scanning or opening the request. Scanning alone does not approve payment.</p>}
            <button type="submit">Review test transfer</button>
        </fieldset>{error && <p role="alert">{error}</p>}</form>
        {active && !open && <section><p>Checkout is in progress. Check its status before starting another payment.</p><button onClick={() => setOpen(true)}>Resume checkout</button>
            {!busy && <button className="secondary" onClick={() => { setConfiguration(undefined); setError(''); }}>Edit test details</button>}</section>}
        {result && <section aria-label="Confirmed test transfer"><h2>Test transfer confirmed</h2><p>{result.asset.amount} {result.asset.symbol} · {result.chain} · {result.network}</p><p className="reference">Transaction: {result.transaction.id}</p>
            <button className="secondary" onClick={() => { setConfiguration(undefined); setResult(undefined); }}>Prepare another test</button></section>}
        <section><h2>What to try</h2><ol><li>Approve one small test transfer and check the receiver balance and transaction explorer.</li><li>Reject a connection or signature. It must not report a successful payment.</li><li>Try insufficient test tokens or fee balance.</li><li>Double-click the payment action and close/reopen checkout during approval. There should be only one payment request.</li><li>For Solana, try a physical phone scan with a compatible wallet on Devnet.</li></ol>
            <p>After an interrupted or ambiguous submission, inspect your wallet and chain before retrying. Reloading does not prove failure.</p></section>
        <section><h2>Share a test result</h2><p>Reports stay on your device until you download and share them. Review the public receiving address and notes before posting. Never include keys or recovery phrases.</p>
            <label>Wallet name and version<input value={wallet} onChange={event => setWallet(event.target.value)} placeholder="For example: Rabby browser extension, version …" /></label>
            <label>Outcome<select value={outcome} onChange={event => setOutcome(event.target.value)}>{['Not completed', 'Passed', 'Failed', 'Wallet/network unsupported'].map(value => <option key={value}>{value}</option>)}</select></label>
            <label>What happened?<textarea rows={4} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Expected behavior, actual behavior, steps to reproduce" /></label>
            <button onClick={downloadReport}>Download test report</button><p><a href="https://github.com/BlueFootedPig/just-payment-processing/issues/new?template=wallet-test.yml" target="_blank" rel="noreferrer">Submit the result on GitHub</a> — attach your report and screenshots there.</p></section>
        <footer><a href="https://github.com/BlueFootedPig/just-payment-processing/blob/main/TESTER_GUIDE.md">Tester instructions</a> · <a href="https://github.com/BlueFootedPig/just-payment-processing/releases/tag/v2.0.0-rc.1">Download this RC</a>
            <details><summary>Package identity</summary><p>{candidate.filename}</p><code>{candidate.sha256}</code></details></footer>
        {configuration && <PaymentPopup {...configuration} isOpen={open} onClose={() => setOpen(false)} onPaymentComplete={setResult} onPaymentStateChange={reportState} />}
    </main>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
