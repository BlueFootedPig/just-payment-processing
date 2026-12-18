// @vitest-environment node
import { describe, test, expect, vi } from 'vitest';
import algosdk from 'algosdk';
import { AlgorandPaymentService, AlgorandPaymentRuntime, AlgorandNodeGateway } from './AlgorandPaymentService';
import { PolygonPaymentService } from '../../chains/polygon/PolygonPaymentService';
import type { PaymentClock } from './PaymentLifecycle';
import type { SolanaNodeGateway } from './SolanaPaymentService';
import { SolanaPaymentService } from './SolanaPaymentService';
import { createPolygonStablecoinPayment } from '../../config/polygon';
import { createSolanaStablecoinPayment } from '../../config/stablecoins';

const receiver = algosdk.generateAccount().addr.toString();
const sender = algosdk.generateAccount();
const asset = { key: 'test-algo', assetId: 0, symbol: 'ALGO', name: 'Algorand', amount: '1', decimals: 6 };
const request = { asset };
function algorandDependencies(): AlgorandPaymentRuntime & { node: AlgorandNodeGateway } {
    return { walletLabel: 'Test wallet', wallet: {
        restoreWalletConnection: vi.fn(async () => sender.addr.toString()),
        connectWallet: vi.fn(async () => sender.addr.toString()), activateWallet: vi.fn(),
        signTransactions: vi.fn(async (transactions: algosdk.Transaction[]) => transactions.map(transaction => transaction.signTxn(sender.sk)))
    }, node: {
        getSuggestedTransactionParameters: vi.fn(async () => ({ fee: 1000, minFee: 1000, flatFee: true,
            firstValid: 100, lastValid: 200, genesisID: 'testnet-v1.0', genesisHash: new Uint8Array(32) })),
        submitSignedTransactions: vi.fn(async bytes => algosdk.decodeSignedTransaction(bytes[0]).txn.txID()),
        waitForConfirmation: vi.fn(async () => {})
    } };
}

class TestAlgorandPaymentService extends AlgorandPaymentService {
    protected readonly node: AlgorandNodeGateway;
    constructor(runtime: AlgorandPaymentRuntime & { node: AlgorandNodeGateway }) {
        super({ merchantWalletAddress: receiver, network: 'testnet' }, runtime);
        this.node = runtime.node;
    }
}
class TestSolanaPaymentService extends SolanaPaymentService {
    protected readonly node: SolanaNodeGateway;
    protected readonly clock: PaymentClock;
    protected createPaymentReference() { return 'reference'; }
    constructor(test: { node: SolanaNodeGateway; clock: PaymentClock; openWalletTransferRequest(uri: string): void }) {
        super({ merchantWalletAddress: '11111111111111111111111111111111', network: 'devnet', assets: [] }, test);
        this.node = test.node; this.clock = test.clock;
    }
}

describe('payment services without React, DOM or funded wallets', () => {
    test('Algorand signs/submits/confirms once and isolates failing observers from settlement', async () => {
        const dependencies = algorandDependencies();
        const service = new TestAlgorandPaymentService(dependencies);
        service.subscribeToPaymentState(() => { throw new Error('Broken observer'); });
        const first = service.startPayment(request);
        await service.startPayment(request);
        await first;
        await service.startPayment(request);
        expect(dependencies.node.submitSignedTransactions).toHaveBeenCalledOnce();
        expect(service.getPaymentState()).toMatchObject({ phase: 'confirmed', busy: false, result: { chain: 'algorand' } });
    });

    test('Algorand snapshots amount/receipt before wallet connection resolves', async () => {
        const dependencies = algorandDependencies();
        let connect!: (address: string) => void;
        dependencies.wallet.restoreWalletConnection = () => new Promise(resolve => { connect = resolve; });
        const service = new TestAlgorandPaymentService(dependencies);
        const input = { ...request, asset: { ...asset }, receipt: { invoiceNumber: 'ORIGINAL' } };
        const execution = service.startPayment(input);
        input.asset.amount = '99'; input.receipt.invoiceNumber = 'CHANGED';
        connect(sender.addr.toString()); await execution;
        expect(service.getPaymentState().result).toMatchObject({ asset: { amount: '1' }, receipt: expect.stringContaining('ORIGINAL') });
    });

    test('Algorand does not submit a mutated signature or wrong-network transaction', async () => {
        const dependencies = algorandDependencies();
        dependencies.wallet.signTransactions = async transactions => {
            Object.defineProperty(transactions[0], 'note', { value: new TextEncoder().encode('tampered') });
            return [transactions[0].signTxn(sender.sk)];
        };
        const service = new TestAlgorandPaymentService(dependencies);
        await service.startPayment(request);
        expect(dependencies.node.submitSignedTransactions).not.toHaveBeenCalled();
        expect(service.getPaymentState().phase).toBe('rejected');
        const wrongNode = algorandDependencies();
        const parameters = await wrongNode.node.getSuggestedTransactionParameters();
        wrongNode.node.getSuggestedTransactionParameters = async () => ({ ...parameters, genesisID: 'mainnet-v1.0' });
        await new TestAlgorandPaymentService(wrongNode).startPayment(request);
        expect(wrongNode.wallet.signTransactions).not.toHaveBeenCalled();
    });

    test('an interrupted Algorand submission remains locked', async () => {
        const dependencies = algorandDependencies();
        dependencies.node.submitSignedTransactions = vi.fn(async () => { throw new Error('Interrupted response'); });
        const service = new TestAlgorandPaymentService(dependencies);
        await service.startPayment(request); await service.startPayment(request);
        expect(service.getPaymentState()).toMatchObject({ phase: 'unresolved', busy: true, terminal: true });
        expect(dependencies.node.submitSignedTransactions).toHaveBeenCalledOnce();
    });

    test('Polygon inherits EVM finality retries without resending the transfer', async () => {
        const token = createPolygonStablecoinPayment('USDC', '1', 'amoy');
        const pending = { asset: token, hash: '0x' + 'a'.repeat(64), from: '0x' + '2'.repeat(40),
            recipient: '0x' + '1'.repeat(40), network: 'amoy' as const, chainId: 80002, rpcUrl: 'https://rpc.test', data: '0x', receipt: 'invoice' };
        const submit = vi.fn(async () => pending);
        const verify = vi.fn().mockRejectedValueOnce(new Error('RPC unavailable')).mockResolvedValue(0);
        const wait = vi.fn(async () => {});
        class TestPolygonPaymentService extends PolygonPaymentService {
            protected readonly clock = { now: () => 0, wait };
            protected submitTokenTransfer = submit;
            protected verifyFinalizedTransfer = verify;
        }
        const service = new TestPolygonPaymentService({ merchantWalletAddress: pending.recipient, network: 'amoy', assets: [token] });
        await service.startPayment({ asset: token, receipt: 'invoice' });
        expect(submit).toHaveBeenCalledOnce(); expect(verify).toHaveBeenCalledTimes(2);
        expect(wait).toHaveBeenCalledWith(4000);
        expect(service.getPaymentState().phase).toBe('confirmed');
    });

    test('Solana owns transfer request, finality polling and timeout without a browser', async () => {
        const token = createSolanaStablecoinPayment('USDC', '1', 'devnet');
        const reference = 'reference';
        const open = vi.fn();
        const transaction = { slot: 1, meta: { err: null, preTokenBalances: [], postTokenBalances: [
            { accountIndex: 0, mint: token.mint, owner: '11111111111111111111111111111111', uiTokenAmount: { amount: '1000000', decimals: 6 } }
        ] }, transaction: { message: { accountKeys: [reference], instructions: [{ program: 'spl-memo', parsed: 'invoice' }] } } };
        const service = new TestSolanaPaymentService({ openWalletTransferRequest: open,
            node: { findFinalizedSignatures: async () => [{ signature: 'signature', err: null }], getFinalizedTransaction: async () => transaction },
            clock: { now: () => 0, wait: async () => {} } });
        await service.startPayment({ asset: token, receipt: 'invoice' });
        expect(open).toHaveBeenCalledOnce();
        expect(open.mock.calls[0][0]).toContain('solana:11111111111111111111111111111111');
        expect(service.getPaymentState()).toMatchObject({ phase: 'confirmed', result: { transaction: { id: 'signature' } } });
        let time = 0;
        const timeout = new TestSolanaPaymentService({ openWalletTransferRequest: open,
            node: { findFinalizedSignatures: async () => [], getFinalizedTransaction: async () => null },
            clock: { now: () => time, wait: async () => { time = 16 * 60 * 1000; } } });
        await timeout.startPayment({ asset: token });
        expect(timeout.getPaymentState()).toMatchObject({ phase: 'unresolved', busy: true, terminal: true });
    });

    test('disposal during connection prevents signing or sending', async () => {
        const dependencies = algorandDependencies();
        let finish!: (address: string) => void;
        dependencies.wallet.restoreWalletConnection = () => new Promise(resolve => { finish = resolve; });
        const service = new TestAlgorandPaymentService(dependencies);
        const execution = service.startPayment(request);
        service.dispose(); finish(sender.addr.toString()); await execution;
        expect(dependencies.wallet.signTransactions).not.toHaveBeenCalled();
        expect(dependencies.node.submitSignedTransactions).not.toHaveBeenCalled();
    });
});


test('Solana QR mode exposes a frozen request, never navigates, and keeps one attempt locked', async () => {
    const token = createSolanaStablecoinPayment('USDC', '1', 'devnet');
    const open = vi.fn(); let now = 0;
    const service = new TestSolanaPaymentService({ openWalletTransferRequest: open,
        node: { findFinalizedSignatures: async () => [], getFinalizedTransaction: async () => null },
        clock: { now: () => now, wait: async () => { now = 16 * 60 * 1000; } } });
    const request = { asset: { ...token }, receipt: 'QR-INVOICE', delivery: 'qr' as const };
    const attempt = service.startPayment(request);
    request.asset.amount = '99';
    await attempt;
    await service.startPayment(request);
    expect(open).not.toHaveBeenCalled();
    const uri = service.getPaymentState().paymentRequestUri!;
    expect(uri).toContain('amount=1&');
    expect(uri).toContain('memo=QR-INVOICE');
    expect(uri).toContain('reference=reference');
    expect(service.getPaymentState()).toMatchObject({ phase: 'unresolved', busy: true, terminal: true });
});
