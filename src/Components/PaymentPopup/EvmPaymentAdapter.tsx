import type { EvmPaymentRequest } from '../../chains/evm/EvmPaymentService';
import type { PaymentLifecycleContract } from '../../core/payments/PaymentLifecycle';
import { usePaymentLifecycle } from './usePaymentLifecycle';
import * as React from 'react';
import { PaymentMode, PaymentReceipt, PaymentResult } from '../../types/payment';
import { PaymentFormProps } from './PaymentForm';
import { evmAtomicAmount, EvmPaymentAsset } from '../../utils/evmPayment';
import { DONATION_ACKNOWLEDGMENT } from '../../utils/donation';
import { serializeReceipt } from '../../utils/receipt';

export interface EvmPaymentAdapterProps<A extends EvmPaymentAsset, N extends string> {
    assets: A[];
    network: N;
    networkLabel: string;
    walletLabel: string;
    recipient: string;
    paymentService: PaymentLifecycleContract<EvmPaymentRequest<A>, PaymentResult>;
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
    const paymentService = props.paymentService;
    const paymentState = usePaymentLifecycle(paymentService, props.onPaymentComplete);
    const { busy, success, error, status, terminal } = paymentState;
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

    React.useEffect(() => { props.onBusyChange(busy); }, [busy, props.onBusyChange]);
    const pay = () => {
        if (!asset || !valid || (isDonation && !acknowledged)) return;
        return paymentService.startPayment({ asset: { ...asset }, receipt: serializeReceipt(receipt),
            donation: isDonation, donationAcknowledged: acknowledged });
    };

    return props.children({
        networks: [{ value: network, label: props.networkLabel }], network, onNetworkChange: () => {},
        wallets: [{ value: 'evm', label: props.walletLabel }], wallet: 'evm', onWalletChange: () => {},
        assets: assets.map(a => ({ value: a.contract, label: isDonation ? `${a.name} (${a.symbol})` : `${a.name} - ${a.amount} ${a.symbol}` })),
        assetKey: configured?.contract || '', onAssetChange: value => { setKey(value); setAcknowledged(false); },
        asset, recipient: props.recipient, receipt, isDonation,
        donationAmount: amount, onAmountChange: value => { setAmount(value); setAcknowledged(false); }, amountIsValid: valid,
        acknowledged, onAcknowledgedChange: setAcknowledged, busy, success, error, status, onPay: pay,
        actionLabel: terminal ? 'Check wallet transaction' : success ? 'Payment complete' : undefined,
        walletHint: paymentState.payerAddress ? `Connected wallet: ${paymentState.payerAddress}` : undefined
    });
}
