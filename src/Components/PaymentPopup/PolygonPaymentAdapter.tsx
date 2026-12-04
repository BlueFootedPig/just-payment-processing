import * as React from 'react';
import { PolygonCheckoutConfig, PaymentMode, PaymentReceipt, PaymentResult } from '../../types/payment';
import { PaymentFormProps } from './PaymentForm';
import { POLYGON_NETWORKS } from '../../config/polygon';
import { createPolygonPaymentResult, evmAtomicAmount, resolvePolygonAssets } from '../../utils/evmPayment';
import { PendingPolygonPayment, submitPolygonPayment, verifyPolygonPayment } from '../../adapters/polygonPayment';
import { DONATION_ACKNOWLEDGMENT } from '../../utils/donation';
import { serializeReceipt } from '../../utils/receipt';

interface Props {
    config: PolygonCheckoutConfig;
    mode?: PaymentMode;
    donationDefaultAmount?: number | string;
    receipt?: PaymentReceipt;
    onPaymentComplete?: (result: PaymentResult) => void;
    onBusyChange: (busy: boolean) => void;
    children: (model: PaymentFormProps) => React.ReactElement;
}

export default function PolygonPaymentAdapter(props: Props) {
    const network = props.config.network || 'mainnet';
    const assets = React.useMemo(() => resolvePolygonAssets(props.config.assets, network), [props.config.assets, network]);
    const [key, setKey] = React.useState(assets[0]?.contract || '');
    const [amount, setAmount] = React.useState(String(props.donationDefaultAmount ?? '5.00'));
    const [acknowledged, setAcknowledged] = React.useState(false);
    const [busy, setBusy] = React.useState(false);
    const [success, setSuccess] = React.useState(false);
    const [error, setError] = React.useState(false);
    const [status, setStatus] = React.useState('');
    const [terminal, setTerminal] = React.useState(false);
    const pending = React.useRef<PendingPolygonPayment | null>(null);
    const locked = React.useRef(false);
    const alive = React.useRef(true);
    const notified = React.useRef(false);
    const onComplete = React.useRef(props.onPaymentComplete);
    onComplete.current = props.onPaymentComplete;
    const isDonation = props.mode === 'donation';
    const configured = assets.find(a => a.contract === key) || assets[0];
    const asset = configured && isDonation ? { ...configured, amount } : configured;
    let valid = !!asset;
    try { if (asset) evmAtomicAmount(asset.amount, asset.decimals); } catch { valid = false; }
    const receipt: PaymentReceipt = isDonation ? {
        ...(typeof props.receipt === 'object' ? props.receipt : { memo: props.receipt || '' }),
        type: 'donation', total: amount, amount, asset: asset?.symbol || '',
        acknowledgment: DONATION_ACKNOWLEDGMENT, acknowledgedNoRefundOrGift: acknowledged
    } : props.receipt || '';

    React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    React.useEffect(() => { props.onBusyChange(busy); }, [busy, props.onBusyChange]);

    const pay = async () => {
        if (locked.current || notified.current || !asset || !valid || (isDonation && !acknowledged)) return;
        locked.current = true;
        setBusy(true); setError(false);
        try {
            if (!pending.current) {
                setStatus('Approve the token transfer in your wallet...');
                pending.current = await submitPolygonPayment({ ...props.config }, { ...asset }, serializeReceipt(receipt), () => !alive.current);
            }
            const payment = pending.current;
            if (!alive.current) return;
            setStatus(`Waiting for Polygon finality. Transaction: ${payment.hash}`);
            // Once submitted, keep the immutable payment locked. RPC errors only
            // retry verification, never trigger a second wallet transaction.
            while (alive.current && !notified.current) {
                try {
                    const index = await verifyPolygonPayment(payment);
                    if (!alive.current) return;
                    if (index !== null) {
                        notified.current = true;
                        setSuccess(true); setBusy(false);
                        setStatus(`Payment finalized. Transaction: ${payment.hash}`);
                        onComplete.current?.(createPolygonPaymentResult(payment.hash, payment.network, payment.asset, payment.receipt, index));
                        return;
                    }
                } catch (cause) {
                    if (!alive.current || notified.current) return;
                    const message = cause instanceof Error ? cause.message : 'Network lookup unavailable.';
                    setStatus(`${message} Transaction: ${payment.hash}. Do not pay again.`);
                    setError(true);
                    // A finalized mismatch/failure is terminal and cannot be retried as a new charge.
                    if (message.startsWith('The finalized transaction')) { setTerminal(true); return; }
                }
                await new Promise(resolve => setTimeout(resolve, 4000));
            }
        } catch (cause) {
            if (alive.current) {
                setError(true);
                setStatus(cause instanceof Error ? cause.message : 'Wallet payment was not completed.');
                setBusy(false);
            }
        } finally {
            if (!pending.current) locked.current = false;
        }
    };

    return props.children({
        networks: [{ value: network, label: POLYGON_NETWORKS[network].label }], network, onNetworkChange: () => {},
        wallets: [{ value: 'evm', label: 'EVM wallet' }], wallet: 'evm', onWalletChange: () => {},
        assets: assets.map(a => ({ value: a.contract, label: isDonation ? `${a.name} (${a.symbol})` : `${a.name} - ${a.amount} ${a.symbol}` })),
        assetKey: configured?.contract || '', onAssetChange: value => { setKey(value); setAcknowledged(false); setStatus(''); setError(false); },
        asset, recipient: props.config.merchantWalletAddress, receipt, isDonation,
        donationAmount: amount, onAmountChange: value => { setAmount(value); setAcknowledged(false); }, amountIsValid: valid,
        acknowledged, onAcknowledgedChange: setAcknowledged, busy, success, error, status, onPay: pay,
        actionLabel: terminal ? 'Payment not accepted' : success ? 'Payment complete' : undefined,
        walletHint: pending.current ? `Connected wallet: ${pending.current.from}` : undefined
    });
}
