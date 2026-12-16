export { buildSolanaTransferRequest, getSolanaReceiptMemo, isExpectedSolanaPayment } from '../chains/solana/solanaTransfers';
export type { ParsedTransaction, SignatureInfo } from '../chains/solana/solanaTransfers';
type RpcResponse<T> = { result?: T; error?: { message?: string } };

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
