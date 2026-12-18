import { CHECKOUT_THEME_PRESETS, checkoutThemeVariables, type CheckoutThemePreset } from '../core/checkoutTheme';
import { getDemoAppearance } from './demoAppearance';
import React from 'react';
import { PaymentPopup, createPaymentChainCheckoutRegistry } from '../react';
import type { InitOptions } from '../core';
import type { PaymentResult } from '../types/payment';
import { createDonationCheckout, createTransferCheckout, TransferChain } from './createTransferCheckout';
import './TransferPage.css';

export default function TransferPage() {
    const [paymentChains] = React.useState(createPaymentChainCheckoutRegistry);
    const [appearance, setAppearance] = React.useState(getDemoAppearance);
    const [address, setAddress] = React.useState('');
    const [chain, setChain] = React.useState<TransferChain>('algorand');
    const [live, setLive] = React.useState(false);
    const [amount, setAmount] = React.useState('1.00');
    const [configuration, setConfiguration] = React.useState<InitOptions>();
    const [open, setOpen] = React.useState(false);
    const [result, setResult] = React.useState<PaymentResult>();
    const [error, setError] = React.useState('');
    const [pending, setPending] = React.useState(false);
    const paymentStateChanged = React.useCallback((state: { busy: boolean }) => setPending(state.busy), []);
    const active = !!configuration && !result;
    const startCheckout = (donation = false) => {
        try {
            const checkout = donation ? createDonationCheckout() : createTransferCheckout(address, chain, live, amount);
            setConfiguration({ ...checkout, branding: appearance === 'leather' ? { ...checkout.branding, logoUrl: '/jp-wallet-leather.png' } : checkout.branding, theme: { ...checkout.theme, preset: appearance } });
            setError(''); setResult(undefined); setOpen(true);
        } catch (failure) { setError((failure as Error).message); }
    };
    const explorer = result && paymentChains.getTransactionExplorerUrl(result.chain, result.network, result.transaction.id);
    const changeAppearance = (value: CheckoutThemePreset) => {
        if (active) return;
        setAppearance(value);
        const url = new URL(window.location.href);
        url.searchParams.set('theme', value);
        window.history.replaceState(null, '', url);
    };
    return <div className="transfer-site" data-theme={appearance} style={checkoutThemeVariables({ preset: appearance }) as React.CSSProperties}>
        <header><span>JP</span><div className="transfer-tools">
            <label className="transfer-appearance">Appearance<select value={appearance} disabled={active} onChange={event => changeAppearance(event.target.value as CheckoutThemePreset)}>
                {CHECKOUT_THEME_PRESETS.map(preset => <option key={preset.value} value={preset.value}>{preset.label}</option>)}
            </select></label>
            <button type="button" disabled={active} onClick={() => startCheckout(true)}>Donate</button>
        </div></header>
        <main>
            {appearance === 'leather' && <img className="transfer-brand-logo" src="/jp-wallet-leather.png" alt="JP wallet transfer logo" width={240} height={240} />}<h1>Just Payment</h1><p>Craft the transaction. Submit it to the ledger.</p>
            <form onSubmit={event => { event.preventDefault(); startCheckout(); }}>
                <fieldset disabled={active}>
                    <legend>Network</legend>
                    <div className="transfer-networks">
                        <label><input type="radio" name="environment" checked={!live} onChange={() => setLive(false)} /> Testnets</label>
                        <label><input type="radio" name="environment" checked={live} onChange={() => setLive(true)} /> Live networks</label>
                    </div>
                    <p className="transfer-network-note" role="status">{live ? 'Live mode — transfers real funds.' : 'Test mode — test tokens only.'}</p>
                    <label>Blockchain<select value={chain} onChange={event => setChain(event.target.value as TransferChain)}>
                        <option value="algorand">Algorand</option><option value="solana">Solana</option><option value="polygon">Polygon</option><option value="ethereum">Ethereum</option>
                    </select></label>
                    <p className="transfer-help"><strong>Sending wallet:</strong> Choose and connect it after Review transfer. Its account supplies the source address; you do not enter it here.</p>
                    <label>Destination wallet<input required autoComplete="off" spellCheck={false} value={address} onChange={event => setAddress(event.target.value)} placeholder="Receiving address" /></label>
                    <label>Amount (USDC)<input required inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} /></label>
                    <button className="transfer-primary" type="submit">{live ? 'Review live transfer' : 'Review test transfer'}</button>
                </fieldset>
                {error && <p role="alert">{error}</p>}
            </form>
            <p className="transfer-help">Review transfer opens wallet checkout; it does not send funds. Connect your wallet there, or scan when supported, then approve in your wallet.</p>
            {chain === 'algorand' && <p className="transfer-help">USDC recipients must opt in to the asset. Your sender needs USDC and ALGO for fees.</p>}
            {active && !open && <div className="transfer-resume"><p>A checkout is in progress. Resume it to continue or inspect its status before starting another transfer.</p><button onClick={() => setOpen(true)}>Resume checkout</button></div>}
            {active && !open && !pending && <button type="button" onClick={() => { setConfiguration(undefined); setError(''); }}>Edit transfer</button>}
            {result && <section aria-label="Transfer result"><h2>Transfer confirmed</h2><p>{result.asset.amount} {result.asset.symbol} · {result.chain} · {result.network}</p>
                {explorer && <a href={explorer} target="_blank" rel="noreferrer">View transaction</a>}<p className="transfer-reference">{result.transaction.id}</p></section>}
        </main>
        <footer><a href={`?mode=branding&theme=${appearance}`}>Customize checkout</a><a href="https://github.com/BlueFootedPig/just-payment-processing">Code &amp; setup</a></footer>
        {configuration && <PaymentPopup {...configuration} paymentChains={paymentChains} isOpen={open} onClose={() => setOpen(false)} onPaymentComplete={setResult} onPaymentStateChange={paymentStateChanged} />}
    </div>;
}
