import type { PaymentReceipt, SolanaPaymentAsset } from '../types/payment';
import { isValidAmount } from '../utils/solanaAssets';

const MEMO_PROGRAM_ID = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';

type RpcResponse<T> = { result?: T; error?: { message?: string } };
export type SignatureInfo = { signature: string; err: unknown };
type TokenBalance = { accountIndex: number; mint: string; owner?: string; uiTokenAmount: { amount: string; decimals: number } };
type ParsedInstruction = { program?: string; programId?: string; parsed?: string | { type?: string; info?: Record<string, unknown> } };
export type ParsedTransaction = {
    slot: number;
    meta: { err: unknown; preTokenBalances?: TokenBalance[]; postTokenBalances?: TokenBalance[] };
    transaction: { message: { accountKeys: Array<string | { pubkey: string }>; instructions: ParsedInstruction[] } };
};

export function buildSolanaTransferRequest(recipient: string, asset: SolanaPaymentAsset, reference: string, memo: string): string {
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

export function getSolanaReceiptMemo(receipt: PaymentReceipt | undefined, fallback: string): string {
    if (typeof receipt === 'string' && receipt.trim()) return receipt.trim();
    if (receipt && typeof receipt === 'object') {
        const invoice = receipt.invoiceNumber ?? receipt.receiptNumber ?? receipt.reference;
        if (typeof invoice === 'string' && invoice.trim()) return invoice.trim();
        return JSON.stringify(receipt);
    }
    return 'JPP-' + fallback.slice(0, 8);
}

function toAtomicUnits(value: string): string {
    if (!isValidAmount(value)) throw new Error('Invalid token amount.');
    const parts = value.split('.');
    return normalizeInteger(parts[0] + (parts[1] || '').padEnd(6, '0'));
}

export function isExpectedSolanaPayment(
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

export async function callSolanaRpc<T>(rpcUrl: string, method: string, params: unknown[]): Promise<T> {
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

export function createSolanaPaymentReference(): string {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    return encodeBase58(bytes);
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

function normalizeInteger(value: string): string {
    return value.replace(/^0+(?=\d)/, '');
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
