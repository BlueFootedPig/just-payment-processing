import {
    SolanaNetwork,
    SolanaPaymentAsset,
    SolanaPaymentResult
} from '../types/payment';

export function createSolanaPaymentResult(
    signature: string,
    network: SolanaNetwork,
    asset: SolanaPaymentAsset,
    receipt: string
): SolanaPaymentResult {
    return {
        chain: 'solana',
        network,
        transaction: {
            chain: 'solana',
            network,
            id: signature,
            label: 'Solana transaction signature'
        },
        asset: {
            chain: 'solana',
            network,
            id: asset.mint,
            symbol: asset.symbol,
            name: asset.name || asset.symbol,
            amount: asset.amount,
            decimals: asset.decimals
        },
        receipt
    };
}
