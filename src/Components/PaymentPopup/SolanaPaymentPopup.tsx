import * as React from 'react';
import {
    PaymentReceipt,
    PaymentResult,
    SolanaNetwork,
    SolanaPaymentAsset,
    PaymentMode
} from '../../types/payment';
import { serializeReceipt } from '../../utils/receipt';
import { SOLANA_STABLECOINS } from '../../config/stablecoins';
import { createSolanaPaymentResult } from '../../utils/solanaPaymentResult';
import { DONATION_ACKNOWLEDGMENT } from '../../utils/donation';

interface SolanaPaymentPopupProps {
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
const MAINNET_TOKEN_REGISTRY: Record<string, { symbol: 'USDC' | 'USDT'; name: string }> = {
    [SOLANA_STABLECOINS.USDC.mints['mainnet-beta']]: { symbol: 'USDC', name: SOLANA_STABLECOINS.USDC.name },
    [SOLANA_STABLECOINS.USDT.mints['mainnet-beta']]: { symbol: 'USDT', name: SOLANA_STABLECOINS.USDT.name }
};
const DEVNET_USDC_MINT = SOLANA_STABLECOINS.USDC.mints.devnet;
const MAINNET_MINTS = new Set(Object.keys(MAINNET_TOKEN_REGISTRY));
const MEMO_PROGRAM_ID = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';

type RpcResponse<T> = { result?: T; error?: { message?: string } };
type SignatureInfo = { signature: string; err: unknown };
type TokenBalance = { accountIndex: number; mint: string; owner?: string; uiTokenAmount: { amount: string; decimals: number } };
type ParsedInstruction = { program?: string; programId?: string; parsed?: string | { type?: string; info?: Record<string, unknown> } };
type ParsedTransaction = {
    slot: number;
    meta: { err: unknown; preTokenBalances?: TokenBalance[]; postTokenBalances?: TokenBalance[] };
    transaction: { message: { accountKeys: Array<string | { pubkey: string }>; instructions: ParsedInstruction[] } };
};

export default function SolanaPaymentPopup(props: SolanaPaymentPopupProps) {
    const network = props.network || SOLANA_NETWORK;
    const isDonation = props.mode === 'donation';
    const assets = React.useMemo(() => props.assets
        .map(asset => resolveSolanaAsset(asset, network))
        .filter((asset): asset is SolanaPaymentAsset => asset !== null), [props.assets, network]);
    const [selectedMint, setSelectedMint] = React.useState(assets[0]?.mint || '');
    const [reference, setReference] = React.useState(() => createReference());
    const [isWaiting, setIsWaiting] = React.useState(false);
    const [status, setStatus] = React.useState('');
    const [hasError, setHasError] = React.useState(false);
    const [donationAmount, setDonationAmount] = React.useState(String(props.donationDefaultAmount ?? assets[0]?.amount ?? '5.00'));
    const [donationAcknowledged, setDonationAcknowledged] = React.useState(false);
    const completed = React.useRef(false);
    const configuredAsset = assets.find(asset => asset.mint === selectedMint) || assets[0];
    const selectedAsset = configuredAsset && isDonation ? { ...configuredAsset, amount: donationAmount } : configuredAsset;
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
        setReference(createReference());
    }, [props.merchantWalletAddress, network]);

    React.useEffect(() => {
        setDonationAmount(String(props.donationDefaultAmount ?? assets[0]?.amount ?? '5.00'));
        setDonationAcknowledged(false);
    }, [props.mode, props.donationDefaultAmount, props.merchantWalletAddress, assets]);

    React.useEffect(() => {
        props.onBusyChange?.(isWaiting);
    }, [isWaiting, props.onBusyChange]);

    React.useEffect(() => {
        if (!assets.some(asset => asset.mint === selectedMint)) setSelectedMint(assets[0]?.mint || '');
    }, [assets, selectedMint]);

    const memo = selectedAsset ? getReceiptMemo(receiptForPayment, props.merchantWalletAddress) : '';
    const paymentUrl = selectedAsset && isValidAmount(selectedAsset.amount) && isValidSolanaAddress(props.merchantWalletAddress)
        ? buildTransferRequest(props.merchantWalletAddress, selectedAsset, reference, memo)
        : '';

    React.useEffect(() => {
        if (!isWaiting || !selectedAsset || !paymentUrl) return;
        let cancelled = false;
        const startedAt = Date.now();
        const rpcUrl = props.rpcUrl || (network === 'devnet' ? DEVNET_RPC : MAINNET_RPC);

        const poll = async () => {
            if (cancelled || completed.current) return;
            if (Date.now() - startedAt > 15 * 60 * 1000) {
                setIsWaiting(false);
                setStatus('Verification is taking longer than expected. Do not pay again; check the wallet transaction before retrying.');
                return;
            }

            try {
                const signatures = await callRpc<SignatureInfo[]>(rpcUrl, 'getSignaturesForAddress', [
                    reference,
                    { limit: 20, commitment: 'finalized' }
                ]);
                for (const item of signatures) {
                    if (item.err) continue;
                    const transaction = await callRpc<ParsedTransaction | null>(rpcUrl, 'getTransaction', [
                        item.signature,
                        { encoding: 'jsonParsed', commitment: 'finalized', maxSupportedTransactionVersion: 0 }
                    ]);
                    if (!transaction || transaction.meta?.err) continue;
                    if (!isExpectedPayment(transaction, props.merchantWalletAddress, selectedAsset, reference, memo)) continue;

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
        setHasError(false);
        setIsWaiting(true);
        setStatus('Open the wallet and approve this payment. This page will verify final settlement automatically.');
    };

    const handleAssetChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
        setSelectedMint(event.target.value);
        setReference(createReference());
        setIsWaiting(false);
        setStatus('');
        setHasError(false);
        setDonationAcknowledged(false);
        completed.current = false;
    };

    return (
        <>
            <div className="payment-popup-form-row">
                <div className="payment-popup-form-group">
                    <label className="payment-popup-label">Chain</label>
                    <div className="payment-popup-value">{network === 'devnet' ? 'Solana Devnet' : 'Solana MainNet'}</div>
                </div>
                <div className="payment-popup-form-group">
                    <label className="payment-popup-label">Wallet</label>
                    <div className="payment-popup-value">Compatible Solana wallet</div>
                </div>
            </div>
            <div className="payment-popup-form-row">
                <div className="payment-popup-form-group">
                    <label className="payment-popup-label" htmlFor="just-payment-solana-asset">Asset</label>
                    <select id="just-payment-solana-asset" className="payment-popup-select"
                        value={selectedAsset?.mint || ''} onChange={handleAssetChange}
                        disabled={!assets.length || isWaiting}>
                        {assets.map(asset => (
                            <option key={asset.mint} value={asset.mint}>
                                {isDonation ? `${asset.name} (${asset.symbol})` : `${asset.name} - ${asset.amount} ${asset.symbol}`}
                            </option>
                        ))}
                    </select>
                </div>
            </div>
            {isDonation ? (
                <div className="payment-popup-form-group">
                    <label className="payment-popup-label" htmlFor="solana-donation-amount">Donation amount ({selectedAsset?.symbol || 'token'})</label>
                    <input id="solana-donation-amount" className="payment-popup-input" inputMode="decimal"
                        value={donationAmount} disabled={isWaiting || completed.current} aria-invalid={!donationAmountIsValid}
                        onChange={event => {
                            setDonationAmount(event.target.value);
                            setDonationAcknowledged(false);
                            setStatus('');
                            setHasError(false);
                        }} />
                    {!donationAmountIsValid && <span className="payment-donation-validation">Enter a positive amount with up to 6 decimal places.</span>}
                </div>
            ) : (
                <div className="payment-popup-amount-display">
                    {selectedAsset ? selectedAsset.amount + ' ' + selectedAsset.symbol : 'No supported Solana assets configured'}
                </div>
            )}
            <div className="payment-popup-form-group">
                <label className="payment-popup-label">{isDonation ? 'Donation recipient' : 'Merchant Wallet'}</label>
                <div className="payment-popup-address">{props.merchantWalletAddress}</div>
            </div>
            <p className="payment-popup-solana-help" role="note">
                {network === 'devnet' ? 'Devnet test tokens have no real-world value. ' : ''}
                Your wallet pays the network fee. The wallet handles token account setup when needed.
            </p>
            <div role="status" className={'payment-popup-status ' + (completed.current ? 'success' : hasError ? 'error' : '')}>
                {status}
            </div>
            <div className="payment-popup-actions">
                {isDonation && <label className="payment-donation-acknowledgment">
                    <input type="checkbox" checked={donationAcknowledged} disabled={isWaiting || completed.current}
                        onChange={event => setDonationAcknowledged(event.target.checked)} />
                    <span>{DONATION_ACKNOWLEDGMENT}</span>
                </label>}
                {selectedAsset && paymentUrl && !completed.current && (
                    <a className="payment-popup-button payment-popup-solana-link" href={paymentUrl} onClick={event => {
                        startPayment();
                        if (isDonation && (!donationAcknowledged || !donationAmountIsValid)) event.preventDefault();
                    }}>
                        {isWaiting ? 'Open wallet again' : isDonation ? `Donate ${donationAmount} ${selectedAsset.symbol}` : 'Complete Pay'}
                    </a>
                )}
            </div>
            {isWaiting && <div className="payment-popup-wallet-hint">Invoice reference: {reference}</div>}
        </>
    );
}

function resolveSolanaAsset(asset: SolanaPaymentAsset, network: SolanaNetwork): SolanaPaymentAsset | null {
    if (asset.decimals !== 6 || !isValidAmount(asset.amount) || !isValidSolanaAddress(asset.mint)) return null;

    if (network === 'mainnet-beta') {
        const canonical = MAINNET_TOKEN_REGISTRY[asset.mint];
        return canonical && canonical.symbol === asset.symbol
            ? { ...asset, name: canonical.name }
            : null;
    }

    if (asset.mint === DEVNET_USDC_MINT && asset.symbol === 'USDC') {
        return { ...asset, name: SOLANA_STABLECOINS.USDC.name };
    }

    // Mainnet issuer mints are never accepted on Devnet. Other Devnet mints are
    // merchant-supplied test assets and have no real-world stablecoin value.
    if (MAINNET_MINTS.has(asset.mint)) return null;
    return { ...asset, name: asset.name || asset.symbol };
}

function buildTransferRequest(recipient: string, asset: SolanaPaymentAsset, reference: string, memo: string): string {
    const params = new URLSearchParams({
        amount: asset.amount,
        'spl-token': asset.mint,
        reference,
        label: 'Just Payment Processing',
        message: 'Stablecoin payment',
        memo
    });
    return 'solana:' + recipient + '?' + params.toString();
}

function getReceiptMemo(receipt: PaymentReceipt | undefined, fallback: string): string {
    if (typeof receipt === 'string' && receipt.trim()) return receipt.trim();
    if (receipt && typeof receipt === 'object') {
        const invoice = receipt.invoiceNumber ?? receipt.receiptNumber ?? receipt.reference;
        if (typeof invoice === 'string' && invoice.trim()) return invoice.trim();
        return JSON.stringify(receipt);
    }
    return 'JPP-' + fallback.slice(0, 8);
}

function isValidAmount(value: string): boolean {
    return /^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/.test(value) && /[1-9]/.test(value.replace('.', ''));
}

function toAtomicUnits(value: string): string {
    if (!isValidAmount(value)) throw new Error('Invalid token amount.');
    const parts = value.split('.');
    return normalizeInteger(parts[0] + (parts[1] || '').padEnd(6, '0'));
}

function isExpectedPayment(
    transaction: ParsedTransaction,
    recipient: string,
    asset: SolanaPaymentAsset,
    reference: string,
    memo: string
): boolean {
    const keys = transaction.transaction.message.accountKeys.map(key => typeof key === 'string' ? key : key.pubkey);
    if (!keys.includes(reference)) return false;
    const hasMemo = transaction.transaction.message.instructions.some(instruction => {
        return (instruction.program === 'spl-memo' || instruction.programId === MEMO_PROGRAM_ID) && instruction.parsed === memo;
    });
    if (!hasMemo) return false;

    const before = transaction.meta.preTokenBalances || [];
    const after = transaction.meta.postTokenBalances || [];
    const expected = toAtomicUnits(asset.amount);
    return after.some(post => {
        if (post.mint !== asset.mint || post.owner !== recipient || post.uiTokenAmount.decimals !== asset.decimals) return false;
        const pre = before.find(item => item.accountIndex === post.accountIndex);
        const delta = subtractUnsignedIntegers(post.uiTokenAmount.amount, pre?.uiTokenAmount.amount || '0');
        return delta === expected;
    });
}

async function callRpc<T>(rpcUrl: string, method: string, params: unknown[]): Promise<T> {
    const response = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 'jpp-payment', method, params })
    });
    if (!response.ok) throw new Error('Solana RPC request failed (' + response.status + ').');
    const body = await response.json() as RpcResponse<T>;
    if (body.error) throw new Error(body.error.message || 'Solana RPC request failed.');
    if (body.result === undefined) throw new Error('Solana RPC returned no result.');
    return body.result;
}

function createReference(): string {
    const bytes = new Uint8Array(32);
    window.crypto.getRandomValues(bytes);
    return encodeBase58(bytes);
}

function isValidSolanaAddress(address: string): boolean {
    try {
        return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address) && decodeBase58(address).length === 32;
    } catch {
        return false;
    }
}

function encodeBase58(bytes: Uint8Array): string {
    const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const firstNonZero = bytes.findIndex(byte => byte !== 0);
    if (firstNonZero < 0) return '1'.repeat(bytes.length);
    const digits = [0];
    for (const byte of bytes) {
        let carry = byte;
        for (let index = 0; index < digits.length; index++) {
            carry += digits[index] * 256;
            digits[index] = carry % 58;
            carry = Math.floor(carry / 58);
        }
        while (carry > 0) {
            digits.push(carry % 58);
            carry = Math.floor(carry / 58);
        }
    }
    let output = '';
    for (let index = bytes.length - 1; index >= 0 && bytes[index] === 0; index--) output += '1';
    for (let index = digits.length - 1; index >= 0; index--) output += alphabet[digits[index]];
    return output;
}

function decodeBase58(value: string): Uint8Array {
    const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const bytes = [0];
    for (const character of value) {
        const digit = alphabet.indexOf(character);
        if (digit < 0) throw new Error('Invalid base58 address.');
        let carry = digit;
        for (let index = 0; index < bytes.length; index++) {
            carry += bytes[index] * 58;
            bytes[index] = carry & 255;
            carry >>= 8;
        }
        while (carry > 0) {
            bytes.push(carry & 255);
            carry >>= 8;
        }
    }
    const leadingZeroes = (value.match(/^1*/) || [''])[0].length;
    const significant = bytes.length === 1 && bytes[0] === 0 ? [] : bytes.reverse();
    return new Uint8Array(Array(leadingZeroes).fill(0).concat(significant));
}

function normalizeInteger(value: string): string {
    return value.replace(/^0+(?=\\d)/, '');
}

function subtractUnsignedIntegers(left: string, right: string): string | null {
    left = normalizeInteger(left);
    right = normalizeInteger(right);
    if (left.length < right.length || (left.length === right.length && left < right)) return null;
    const result: number[] = [];
    let borrow = 0;
    for (let index = 0; index < left.length; index++) {
        const leftDigit = Number(left[left.length - 1 - index]) - borrow;
        const rightDigit = index < right.length ? Number(right[right.length - 1 - index]) : 0;
        if (leftDigit < rightDigit) {
            result.push(leftDigit + 10 - rightDigit);
            borrow = 1;
        } else {
            result.push(leftDigit - rightDigit);
            borrow = 0;
        }
    }
    return normalizeInteger(result.reverse().join(''));
}
