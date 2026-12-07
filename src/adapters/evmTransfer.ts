import { EvmWalletProvider } from '../types/payment';
import { encodeErc20Transfer, evmAtomicAmount, isEvmAddress, matchingTransferLog,
    EvmReceipt, EvmTransaction, ExpectedEvmPayment, EvmPaymentAsset } from '../utils/evmPayment';
import { evmRpc } from './evmRpc';

export interface PendingEvmPayment<A extends EvmPaymentAsset, N extends string> extends ExpectedEvmPayment {
    asset: A;
    network: N;
    chainId: number;
    rpcUrl: string;
    receipt: string;
}

export async function submitEvmPayment<A extends EvmPaymentAsset, N extends string>(
    config: { merchantWalletAddress: string; rpcUrl?: string }, asset: A,
    network: N, settings: { chainId: number; label: string; rpcUrl: string },
    provider: EvmWalletProvider, receipt: string, isCancelled: () => boolean
): Promise<PendingEvmPayment<A, N>> {
    config = { ...config };
    asset = { ...asset };
    settings = { ...settings };
    const rpcUrl = config.rpcUrl || settings.rpcUrl;
    if (!isEvmAddress(config.merchantWalletAddress)) throw new Error('Invalid merchant EVM address.');
    if (isCancelled()) throw new Error('Checkout closed.');
    const chainId = '0x' + settings.chainId.toString(16);
    if (BigInt(await evmRpc<string>(rpcUrl, 'eth_chainId')) !== BigInt(settings.chainId)) throw new Error('RPC is on the wrong network.');
    if (isCancelled()) throw new Error('Checkout closed.');
    if (BigInt(await provider.request({ method: 'eth_chainId' }) as string) !== BigInt(settings.chainId)) {
        await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
    }
    if (isCancelled()) throw new Error('Checkout closed.');
    const accounts = await provider.request({ method: 'eth_requestAccounts' }) as string[];
    const from = accounts[0];
    if (!from || !isEvmAddress(from)) throw new Error('No valid wallet account selected.');
    if (from.toLowerCase() === config.merchantWalletAddress.toLowerCase()) throw new Error('Payer and merchant addresses must differ.');
    const decimals = await evmRpc<string>(rpcUrl, 'eth_call', [{ to: asset.contract, data: '0x313ce567' }, 'latest']);
    if (BigInt(decimals) !== BigInt(asset.decimals)) throw new Error('Token decimals do not match the configured asset.');
    const data = encodeErc20Transfer(config.merchantWalletAddress, evmAtomicAmount(asset.amount, asset.decimals));
    if (BigInt(await provider.request({ method: 'eth_chainId' }) as string) !== BigInt(settings.chainId)) throw new Error('Wallet network changed. Select the configured network and try again.');
    const currentAccounts = await provider.request({ method: 'eth_accounts' });
    if (!Array.isArray(currentAccounts) || typeof currentAccounts[0] !== 'string' || currentAccounts[0].toLowerCase() !== from.toLowerCase()) {
        throw new Error('Wallet account changed. Review your selected account and try again.');
    }
    if (isCancelled()) throw new Error('Checkout closed.');
    if (BigInt(await provider.request({ method: 'eth_chainId' }) as string) !== BigInt(settings.chainId)) throw new Error('Wallet network changed. Select the configured network and try again.');
    if (isCancelled()) throw new Error('Checkout closed.');
    // A direct token transfer: no approval, allowance, custody or merchant signer.
    let hash: unknown;
    try {
        hash = await provider.request({ method: 'eth_sendTransaction', params: [{ from, to: asset.contract, data, value: '0x0', chainId }] });
    } catch (error) {
        if ((error as { code?: number })?.code === 4001) throw error;
        throw new Error('Submission status unknown. Check the wallet transaction before starting another payment.');
    }
    if (typeof hash !== 'string' || !/^0x[0-9a-f]{64}$/i.test(hash)) throw new Error('Submission status unknown. Wallet returned no valid transaction hash. Check the wallet before retrying.');
    return { hash, from, recipient: config.merchantWalletAddress, asset: { ...asset }, data, network, chainId: settings.chainId, rpcUrl, receipt };
}

/** Returns the matching event index only after independent RPC finality checks. */
export async function verifyEvmPayment(payment: PendingEvmPayment<EvmPaymentAsset, string>): Promise<number | null> {
    const { rpcUrl, hash } = payment;
    if (BigInt(await evmRpc<string>(rpcUrl, 'eth_chainId')) !== BigInt(payment.chainId)) throw new Error('RPC network mismatch.');
    const receipt = await evmRpc<EvmReceipt | null>(rpcUrl, 'eth_getTransactionReceipt', [hash]);
    if (!receipt) return null;
    const finalized = await evmRpc<{ number: string } | null>(rpcUrl, 'eth_getBlockByNumber', ['finalized', false]);
    if (!finalized || BigInt(finalized.number) < BigInt(receipt.blockNumber)) return null;
    const block = await evmRpc<{ hash: string } | null>(rpcUrl, 'eth_getBlockByNumber', [receipt.blockNumber, false]);
    if (!block || block.hash.toLowerCase() !== receipt.blockHash.toLowerCase()) return null;
    if (receipt.status !== '0x1') throw new Error('The finalized transaction failed. No payment was accepted.');
    const transaction = await evmRpc<EvmTransaction | null>(rpcUrl, 'eth_getTransactionByHash', [hash]);
    if (!transaction) return null;
    const log = matchingTransferLog(receipt, transaction, payment);
    if (!log) throw new Error('The finalized transaction does not match this payment.');
    return Number(BigInt(log.logIndex));
}
