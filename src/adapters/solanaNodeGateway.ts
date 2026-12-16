import { callSolanaRpc } from './solanaPayment';
import type { SolanaNodeGateway } from '../chains/solana/SolanaPaymentService';

export function createSolanaNodeGateway(rpcUrl: string): SolanaNodeGateway {
    return {
        findFinalizedSignatures: reference => callSolanaRpc(rpcUrl, 'getSignaturesForAddress', [reference, { limit: 20, commitment: 'finalized' }]),
        getFinalizedTransaction: signature => callSolanaRpc(rpcUrl, 'getTransaction', [signature,
            { encoding: 'jsonParsed', commitment: 'finalized', maxSupportedTransactionVersion: 0 }])
    };
}
