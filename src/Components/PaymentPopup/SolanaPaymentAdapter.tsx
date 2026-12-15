import { buildSolanaTransferRequest, getSolanaReceiptMemo, isExpectedSolanaPayment, callSolanaRpc, createSolanaPaymentReference } from '../../adapters/solanaPayment';
import type { ParsedTransaction, SignatureInfo } from '../../adapters/solanaPayment';
import * as React from 'react';
import { PaymentFormProps } from './PaymentForm';
import {
    PaymentReceipt,
    PaymentResult,
    SolanaNetwork,
    SolanaPaymentAsset,
    PaymentMode
} from '../../types/payment';
import { serializeReceipt } from '../../utils/receipt';
import { resolveSolanaAsset, isValidAmount, isValidSolanaAddress } from '../../utils/solanaAssets';
import { createSolanaPaymentResult } from '../../utils/solanaPaymentResult';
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
const MAINNET_RPC = 'https://api.mainnet-beta.solana.com';
const DEVNET_RPC = 'https://api.devnet.solana.com';
export default function SolanaPaymentAdapter(props: SolanaPaymentAdapterProps) {
    const network = props.network || SOLANA_NETWORK;
    const isDonation = props.mode === 'donation';
    const assets = React.useMemo(() => props.assets
        .map(asset => resolveSolanaAsset(asset, network))
        .filter((asset): asset is SolanaPaymentAsset => asset !== null), [props.assets, network]);
    const assetDefaultsKey = JSON.stringify(assets);
    const [selectedMint, setSelectedMint] = React.useState(assets[0]?.mint || '');
    const [reference, setReference] = React.useState(() => createSolanaPaymentReference());
    const [isWaiting, setIsWaiting] = React.useState(false);
    const [status, setStatus] = React.useState('');
    const [hasError, setHasError] = React.useState(false);
    const [donationAmount, setDonationAmount] = React.useState(String(props.donationDefaultAmount ?? assets[0]?.amount ?? '5.00'));
    const [donationAcknowledged, setDonationAcknowledged] = React.useState(false);
    const completed = React.useRef(false);
    const configuredAsset = assets.find(asset => asset.mint === selectedMint) || assets[0];
    const selectedAsset = React.useMemo(() => configuredAsset && isDonation ? { ...configuredAsset, amount: donationAmount } : configuredAsset, [configuredAsset, isDonation, donationAmount]);
    const donationAmountIsValid = !isDonation || (!!selectedAsset && isValidAmount(donationAmount));
    const receiptForPayment: PaymentReceipt = isDonation
        ? {
            ...(typeof props.receipt === 'object' ? props.receipt : props.receipt ? { memo: props.receipt } : {}),
            type: 'donation',
            amount: String(selectedAsset?.amount ?? donationAmount),
            total: String(selectedAsset?.amount ?? donationAmount),
            asset: selectedAsset?.symbol ?? '',
            assetId: selectedAsset?.mint ?? '',
            decimals: 6,
            acknowledgment: DONATION_ACKNOWLEDGMENT,
            acknowledgedNoRefundOrGift: donationAcknowledged
        }
        : props.receipt || '';
    const receiptSnapshot = serializeReceipt(receiptForPayment);
    React.useEffect(() => {
        completed.current = false;
        setIsWaiting(false);
        setStatus('');
        setSelectedMint(assets[0]?.mint || '');
        setReference(createSolanaPaymentReference());
    }, [props.merchantWalletAddress, network]);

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

    const memo = selectedAsset ? getSolanaReceiptMemo(receiptForPayment, props.merchantWalletAddress) : '';
    const paymentUrl = selectedAsset && isValidAmount(selectedAsset.amount) && isValidSolanaAddress(props.merchantWalletAddress)
        ? buildSolanaTransferRequest(props.merchantWalletAddress, selectedAsset, reference, memo)
        : '';

    React.useEffect(() => {
        if (!isWaiting || !selectedAsset || !paymentUrl) return;
        let cancelled = false;
        const startedAt = Date.now();
        const rpcUrl = props.rpcUrl || (network === 'devnet' ? DEVNET_RPC : MAINNET_RPC);

        const poll = async () => {
            if (cancelled || completed.current) return;
            if (Date.now() - startedAt > 15 * 60 * 1000) {
                setStatus('Verification is taking longer than expected. Do not pay again; check the wallet transaction before retrying.');
                return;
            }

            try {
                const signatures = await callSolanaRpc<SignatureInfo[]>(rpcUrl, 'getSignaturesForAddress', [
                    reference,
                    { limit: 20, commitment: 'finalized' }
                ]);
                for (const item of signatures) {
                    if (item.err) continue;
                    const transaction = await callSolanaRpc<ParsedTransaction | null>(rpcUrl, 'getTransaction', [
                        item.signature,
                        { encoding: 'jsonParsed', commitment: 'finalized', maxSupportedTransactionVersion: 0 }
                    ]);
                    if (cancelled || completed.current) return;
                    if (!transaction || transaction.meta?.err) continue;
                    if (!isExpectedSolanaPayment(transaction, props.merchantWalletAddress, selectedAsset, reference, memo)) continue;

                    completed.current = true;
                    setIsWaiting(false);
                    setHasError(false);
                    setStatus('Payment finalized successfully.');
                    props.onPaymentComplete?.(createSolanaPaymentResult(
                        item.signature,
                        network,
                        selectedAsset,
                        receiptSnapshot || serializeReceipt(memo)
                    ));
                    return;
                }
            } catch {
                if (!cancelled) setStatus('Waiting for finalized payment. The network lookup will retry automatically.');
            }

            if (!cancelled && !completed.current) window.setTimeout(poll, 3500);
        };

        void poll();
        return () => { cancelled = true; };
    }, [isWaiting, reference, selectedAsset, paymentUrl, props.rpcUrl, props.merchantWalletAddress, memo, network, props.onPaymentComplete, receiptSnapshot]);

    const startPayment = () => {
        if (isWaiting || completed.current) return;
        if (isDonation && (!donationAcknowledged || !donationAmountIsValid)) {
            setHasError(true);
            setStatus('Enter a valid donation amount and acknowledge the donation terms to continue.');
            return;
        }
        if (!selectedAsset || !paymentUrl) {
            setHasError(true);
            setStatus('Select a supported Solana stablecoin and enter a valid merchant wallet address.');
            return;
        }
        if (new TextEncoder().encode(memo).length > 500) {
            setHasError(true);
            setStatus('Use a shorter invoice or receipt reference for the on-chain memo.');
            return;
        }
        window.location.href = paymentUrl;
        setHasError(false);
        setIsWaiting(true);
        setStatus('Open the wallet and approve this payment. This page will verify final settlement automatically.');
    };

    const handleAssetChange = (value: string) => {
        setSelectedMint(value);
        setReference(createSolanaPaymentReference());
        setIsWaiting(false);
        setStatus('');
        setHasError(false);
        setDonationAcknowledged(false);
        completed.current = false;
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
        success: completed.current,
        error: hasError,
        status,
        onPay: startPayment,
        walletHint: isWaiting ? `Invoice reference: ${reference}` : undefined,
    });
}
