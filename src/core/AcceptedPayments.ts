import type { PaymentChain } from '../types/payment';

/** Each entry is an alternative payment, not a sum or an exchange-rate instruction. */
export type AcceptedPayment = { peg: string; amount: string; include?: string[]; exclude?: string[]; asset?: never }
    | { asset: string; amount: string; peg?: never; include?: never; exclude?: never };
export interface ReceivingWallet { chain: PaymentChain; address: string }
export type PaymentEnvironment = 'mainnet' | 'testnet';

/** Chain catalogs own identifiers, decimals, issuer provenance and eligibility. */
export interface StablecoinDefinition {
    symbol: string;
    fiatCurrency: string;
    issuerSupported: boolean;
    /** Reviewed default set shipped with this package version; never discovered from tickers. */
    defaultForPeg: boolean;
    decimals: number;
    source: string;
}

export function assertAcceptedPayment(payment: AcceptedPayment): void {
    if (!payment || typeof payment !== 'object') throw new Error('Each payment must be an object.');
    if (typeof payment.amount !== 'string' || !/^(0|[1-9]\d*)(\.\d+)?$/.test(payment.amount) || !/[1-9]/.test(payment.amount)) {
        throw new Error('Payment amount must be a positive decimal string.');
    }
    if ((payment.peg !== undefined) === (payment.asset !== undefined) ||
        !/^[A-Z][A-Z0-9]{1,15}$/.test(payment.peg ?? payment.asset ?? '')) {
        throw new Error('Specify exactly one currency peg or asset symbol for each payment.');
    }
    for (const list of [payment.include, payment.exclude]) {
        if (list !== undefined && (!Array.isArray(list) || list.some(symbol => typeof symbol !== 'string' || !/^[A-Z][A-Z0-9]{1,15}$/.test(symbol)))) {
            throw new Error('Payment include/exclude lists must contain asset symbols.');
        }
    }
    if (payment.asset && (payment.include !== undefined || payment.exclude !== undefined)) throw new Error('Use include/exclude only with a currency peg.');
}

/** Pure selection, used inside chain modules. No cross-chain token table or protocol injection. */
export function selectAcceptedStablecoins<T extends StablecoinDefinition>(catalog: readonly T[], payments: readonly AcceptedPayment[]): Array<{ token: T; amount: string }> {
    const selected = new Map<string, { token: T; amount: string }>();
    for (const payment of payments) {
        assertAcceptedPayment(payment);
        for (const token of catalog) {
            if (!token.issuerSupported || !token.defaultForPeg) continue;
            if (payment.asset ? token.symbol !== payment.asset : token.fiatCurrency !== payment.peg ||
                (payment.include && !payment.include.includes(token.symbol)) || payment.exclude?.includes(token.symbol)) continue;
            if ((payment.amount.split('.')[1]?.length || 0) > token.decimals) continue;
            const previous = selected.get(token.symbol);
            if (previous && previous.amount !== payment.amount) throw new Error(`Conflicting prices for ${token.symbol}.`);
            selected.set(token.symbol, { token, amount: payment.amount });
        }
    }
    return [...selected.values()];
}
