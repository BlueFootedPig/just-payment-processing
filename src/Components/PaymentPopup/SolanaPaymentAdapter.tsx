import { SolanaPaymentChain } from '../../chains/solana/SolanaPaymentChain';
import { usePaymentLifecycle } from './usePaymentLifecycle';
import * as React from 'react';
import { PaymentFormProps } from './PaymentForm';
import {
    PaymentReceipt,
    PaymentResult,
    SolanaNetwork,
    SolanaPaymentAsset,
    PaymentMode
} from '../../types/payment';
import { resolveSolanaAsset, isValidAmount, isValidSolanaAddress } from '../../utils/solanaAssets';
import { DONATION_ACKNOWLEDGMENT } from '../../utils/donation';

interface SolanaPaymentAdapterProps {
    children: (model: PaymentFormProps) => React.ReactElement | null;
    merchantWalletAddress: string;
    assets: SolanaPaymentAsset[];
    network?: SolanaNetwork;
    rpcUrl?: string;
    receipt?: PaymentReceipt;
    onPaymentComplete?: (result: PaymentResult) => void;
    mode?: PaymentMode;
    donationDefaultAmount?: number | string;
    onBusyChange?: (busy: boolean) => void;
}

const SOLANA_NETWORK: SolanaNetwork = 'mainnet-beta';


export default function SolanaPaymentAdapter(props: SolanaPaymentAdapterProps) {
    const network = props.network || SOLANA_NETWORK;
    const isDonation = props.mode === 'donation';
    const assets = React.useMemo(() => props.assets
        .map(asset => resolveSolanaAsset(asset, network))
        .filter((asset): asset is SolanaPaymentAsset => asset !== null), [props.assets, network]);
    const assetDefaultsKey = JSON.stringify(assets);
    const [selectedMint, setSelectedMint] = React.useState(assets[0]?.mint || '');
    const paymentService = React.useMemo(() => new SolanaPaymentChain().createPaymentLifecycle({
        merchantWalletAddress: props.merchantWalletAddress, network, rpcUrl: props.rpcUrl, assets: props.assets
    }), [network, props.rpcUrl, props.merchantWalletAddress]);
    const paymentState = usePaymentLifecycle(paymentService, props.onPaymentComplete);
    const reference = paymentService.paymentReference;
    const isWaiting = paymentState.busy;
    const [status, setStatus] = React.useState('');
    const [hasError, setHasError] = React.useState(false);
    const [donationAmount, setDonationAmount] = React.useState(String(props.donationDefaultAmount ?? assets[0]?.amount ?? '5.00'));
    const [donationAcknowledged, setDonationAcknowledged] = React.useState(false);

    const configuredAsset = assets.find(asset => asset.mint === selectedMint) || assets[0];
    const selectedAsset = React.useMemo(() => configuredAsset && isDonation ? { ...configuredAsset, amount: donationAmount } : configuredAsset, [configuredAsset, isDonation, donationAmount]);
    const donationAmountIsValid = !isDonation || (!!selectedAsset && isValidAmount(donationAmount, selectedAsset.decimals));
    const receiptForPayment: PaymentReceipt = isDonation
        ? {
            ...(typeof props.receipt === 'object' ? props.receipt : props.receipt ? { memo: props.receipt } : {}),
            type: 'donation',
            amount: String(selectedAsset?.amount ?? donationAmount),
            total: String(selectedAsset?.amount ?? donationAmount),
            asset: selectedAsset?.symbol ?? '',
            assetId: selectedAsset?.mint ?? '',
            decimals: selectedAsset?.decimals ?? 6,
            acknowledgment: DONATION_ACKNOWLEDGMENT,
            acknowledgedNoRefundOrGift: donationAcknowledged
        }
        : props.receipt || '';
    React.useEffect(() => {
        setDonationAmount(String(props.donationDefaultAmount ?? assets[0]?.amount ?? '5.00'));
        setDonationAcknowledged(false);
    }, [props.mode, props.donationDefaultAmount, props.merchantWalletAddress, assetDefaultsKey]);

    React.useEffect(() => {
        props.onBusyChange?.(isWaiting);
    }, [isWaiting, props.onBusyChange]);

    React.useEffect(() => {
        if (!assets.some(asset => asset.mint === selectedMint)) setSelectedMint(assets[0]?.mint || '');
    }, [assets, selectedMint]);

    const startPayment = (delivery: 'wallet' | 'qr' = 'wallet') => {
        if (isWaiting || paymentState.success) return;
        if (isDonation && (!donationAcknowledged || !donationAmountIsValid)) {
            setHasError(true);
            setStatus('Enter a valid donation amount and acknowledge the donation terms to continue.');
            return;
        }
        if (!selectedAsset || !isValidSolanaAddress(props.merchantWalletAddress)) {
            setHasError(true);
            setStatus('Select a supported Solana stablecoin and enter a valid merchant wallet address.');
            return;
        }
        setHasError(false); setStatus('');
        void paymentService.startPayment({ asset: { ...selectedAsset }, delivery, receipt: receiptForPayment, donation: isDonation, donationAcknowledged });
    };

    const handleAssetChange = (value: string) => {
        setSelectedMint(value);
        setStatus('');
        setHasError(false);
        setDonationAcknowledged(false);
    };

    return props.children({
        networks: [{ value: network, label: network === 'devnet' ? 'Solana Devnet' : 'Solana MainNet' }],
        network,
        onNetworkChange: () => {},
        wallets: [{ value: 'solana-pay', label: 'Solana Pay wallet' }],
        wallet: 'solana-pay',
        onWalletChange: () => {},
        assets: assets.map(asset => ({ value: asset.mint, label: isDonation ? `${asset.name} (${asset.symbol})` : `${asset.name} - ${asset.amount} ${asset.symbol}` })),
        assetKey: selectedAsset?.mint || '',
        onAssetChange: handleAssetChange,
        asset: selectedAsset,
        recipient: props.merchantWalletAddress,
        receipt: receiptForPayment,
        isDonation,
        donationAmount,
        onAmountChange: value => { setDonationAmount(value); setDonationAcknowledged(false); setStatus(''); setHasError(false); },
        amountIsValid: donationAmountIsValid,
        acknowledged: donationAcknowledged,
        onAcknowledgedChange: setDonationAcknowledged,
        busy: isWaiting,
        success: paymentState.success,
        error: hasError || paymentState.error,
        status: status || paymentState.status,
        onPay: () => startPayment(),
        onScanPay: () => startPayment('qr'),
        paymentRequestUri: !paymentState.terminal ? paymentState.paymentRequestUri : undefined,
        walletHint: isWaiting ? `Invoice reference: ${reference}` : undefined,
    });
}
