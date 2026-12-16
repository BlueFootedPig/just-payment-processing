import algosdk from 'algosdk';
import type { ResolvedPaymentAsset } from '../../types/payment';

export function createAlgorandTransferTransaction(
    props: { merchantWalletAddress: string },
    suggestedParams: algosdk.SuggestedParams,
    selectedAsset: ResolvedPaymentAsset,
    payerAddress: string,
    amount: number,
    note: Uint8Array
) {
    if (selectedAsset.assetId === 0) {
        return algosdk.makePaymentTxnWithSuggestedParamsFromObject({
            sender: payerAddress,
            receiver: props.merchantWalletAddress,
            amount,
            note,
            suggestedParams
        });
    }

    return algosdk.makeAssetTransferTxnWithSuggestedParamsFromObject({
        sender: payerAddress,
        receiver: props.merchantWalletAddress,
        assetIndex: selectedAsset.assetId,
        amount,
        note,
        suggestedParams
    });
}
