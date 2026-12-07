import * as React from 'react';
import { PaymentMode, PaymentReceipt, PaymentResult } from '../../types/payment';
import { PaymentFormProps } from './PaymentForm';
import { evmAtomicAmount, EvmPaymentAsset } from '../../utils/evmPayment';
import { PendingEvmPayment, verifyEvmPayment } from '../../adapters/evmTransfer';
import { DONATION_ACKNOWLEDGMENT } from '../../utils/donation';
import { serializeReceipt } from '../../utils/receipt';

export interface EvmPaymentAdapterProps<A extends EvmPaymentAsset, N extends string> {
    assets: A[];
    network: N;
    networkLabel: string;
    walletLabel: string;
    recipient: string;
    submit: (asset: A, receipt: string, cancelled: () => boolean) => Promise<PendingEvmPayment<A, N>>;
    createResult: (payment: PendingEvmPayment<A, N>, logIndex: number) => PaymentResult;
    mode?: PaymentMode;
    donationDefaultAmount?: number | string;
    receipt?: PaymentReceipt;
    onPaymentComplete?: (result: PaymentResult) => void;
    onBusyChange: (busy: boolean) => void;
    children: (model: PaymentFormProps) => React.ReactElement | null;
}

export default function EvmPaymentAdapter<A extends EvmPaymentAsset, N extends string>(props: EvmPaymentAdapterProps<A, N>) {
    const { network, assets } = props;
    const [key, setKey] = React.useState(assets[0]?.contract || '');
    const [amount, setAmount] = React.useState(String(props.donationDefaultAmount ?? '5.00'));
    const [acknowledged, setAcknowledged] = React.useState(false);
    const [busy, setBusy] = React.useState(false);
    const [success, setSuccess] = React.useState(false);
    const [error, setError] = React.useState(false);
    const [status, setStatus] = React.useState('');
    const [terminal, setTerminal] = React.useState(false);
    const pending = React.useRef<PendingEvmPayment<A, N> | null>(null);
    const locked = React.useRef(false);
    const alive = React.useRef(true);
    const notified = React.useRef(false);
    const uncertain = React.useRef(false);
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
        const createResult = props.createResult;
        try {
            if (!pending.current) {
                setStatus('Approve the token transfer in your wallet...');
                pending.current = await props.submit({ ...asset }, serializeReceipt(receipt), () => !alive.current);
            }
            const payment = pending.current;
            if (!alive.current) return;
            setStatus(`Waiting for ${props.networkLabel} finality. Transaction: ${payment.hash}`);
            // Once submitted, keep the immutable payment locked. RPC errors only
            // retry verification, never trigger a second wallet transaction.
            while (alive.current && !notified.current) {
                try {
                    const index = await verifyEvmPayment(payment);
                    if (!alive.current) return;
                    if (index !== null) {
                        notified.current = true;
                        setSuccess(true); setBusy(false); setError(false);
                        setStatus(`Payment finalized. Transaction: ${payment.hash}`);
                        onComplete.current?.(createResult(payment, index));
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
                const message = cause instanceof Error ? cause.message : 'Wallet payment was not completed.';
                uncertain.current = message.startsWith('Submission status unknown.');
                setStatus(message);
                setTerminal(uncertain.current);
                setBusy(uncertain.current);
            }
        } finally {
            if (!pending.current && !uncertain.current) locked.current = false;
        }
    };

    return props.children({
        networks: [{ value: network, label: props.networkLabel }], network, onNetworkChange: () => {},
        wallets: [{ value: 'evm', label: props.walletLabel }], wallet: 'evm', onWalletChange: () => {},
        assets: assets.map(a => ({ value: a.contract, label: isDonation ? `${a.name} (${a.symbol})` : `${a.name} - ${a.amount} ${a.symbol}` })),
        assetKey: configured?.contract || '', onAssetChange: value => { setKey(value); setAcknowledged(false); setStatus(''); setError(false); },
        asset, recipient: props.recipient, receipt, isDonation,
        donationAmount: amount, onAmountChange: value => { setAmount(value); setAcknowledged(false); }, amountIsValid: valid,
        acknowledged, onAcknowledgedChange: setAcknowledged, busy, success, error, status, onPay: pay,
        actionLabel: terminal ? 'Check wallet transaction' : success ? 'Payment complete' : undefined,
        walletHint: pending.current ? `Connected wallet: ${pending.current.from}` : undefined
    });
}
