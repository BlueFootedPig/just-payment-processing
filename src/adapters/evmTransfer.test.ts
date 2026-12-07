import { beforeEach, expect, test, vi } from 'vitest';
import { submitEvmPayment, verifyEvmPayment } from './evmTransfer';
import { evmRpc } from './evmRpc';
import { createPolygonStablecoinPayment, POLYGON_NETWORKS } from '../config/polygon';
import { TRANSFER_TOPIC } from '../utils/evmPayment';

vi.mock('./evmRpc', () => ({ evmRpc: vi.fn() }));
const rpc = vi.mocked(evmRpc);
const from = '0x1111111111111111111111111111111111111111';
const recipient = '0x2222222222222222222222222222222222222222';
const hash = '0x' + 'a'.repeat(64);
const blockHash = '0x' + 'b'.repeat(64);
const asset = createPolygonStablecoinPayment('USDC', '2', 'amoy');
const request = vi.fn();
const submit = () => submitEvmPayment({ merchantWalletAddress: recipient }, asset, 'amoy', POLYGON_NETWORKS.amoy, { request }, 'invoice', () => false);

beforeEach(() => {
    rpc.mockReset(); request.mockReset();
    rpc.mockImplementation(async (_url, method) => method === 'eth_chainId' ? '0x13882' : '0x6');
    request.mockImplementation(async ({ method }) => method === 'eth_chainId' ? '0x13882'
        : method === 'eth_sendTransaction' ? hash : [from]);
});
test('direct transfer requests the exact token and amount without an allowance', async () => {
    const pending = await submit();
    const sent = request.mock.calls.find(([args]) => args.method === 'eth_sendTransaction')![0].params[0];
    expect(sent).toMatchObject({ from, to: asset.contract, chainId: '0x13882', value: '0x0' });
    expect(sent.data).toMatch(/^0xa9059cbb/);
    expect(BigInt('0x' + sent.data.slice(-64))).toBe(2000000n);
    expect(pending).toMatchObject({ from, recipient, hash, receipt: 'invoice' });
});
test('wrong RPC network stops before requesting wallet authorization', async () => {
    rpc.mockResolvedValue('0x1');
    await expect(submit()).rejects.toThrow('RPC is on the wrong network');
    expect(request).not.toHaveBeenCalled();
});
test('changed wallet account stops before signing', async () => {
    request.mockImplementation(async ({ method }) => method === 'eth_chainId' ? '0x13882'
        : method === 'eth_accounts' ? [recipient] : [from]);
    await expect(submit()).rejects.toThrow('Wallet account changed');
    expect(request.mock.calls.some(([args]) => args.method === 'eth_sendTransaction')).toBe(false);
});
test('a wallet that ignores a network switch cannot send on the wrong chain', async () => {
    request.mockImplementation(async ({ method }) => method === 'eth_chainId' ? '0x1' : [from]);
    await expect(submit()).rejects.toThrow('Wallet network changed');
    expect(request.mock.calls.some(([args]) => args.method === 'eth_sendTransaction')).toBe(false);
});
test('transport failure during send is ambiguous and cannot be treated as rejection', async () => {
    request.mockImplementation(async ({ method }) => {
        if (method === 'eth_sendTransaction') throw new Error('Disconnected');
        return method === 'eth_chainId' ? '0x13882' : [from];
    });
    await expect(submit()).rejects.toThrow('Submission status unknown');
});
test('confirmation checks canonical finalized transfer fields and rejects a changed recipient', async () => {
    const pending = await submit();
    const topic = (address: string) => '0x' + address.slice(2).padStart(64, '0');
    const log = { address: asset.contract, topics: [TRANSFER_TOPIC, topic(from), topic(recipient)],
        data: '0x' + (2000000).toString(16).padStart(64, '0'), logIndex: '0x0', removed: false };
    rpc.mockImplementation(async (_url, method) => ({
        eth_chainId: '0x13882',
        eth_getTransactionReceipt: { transactionHash: hash, status: '0x1', blockNumber: '0x10', blockHash, logs: [log] },
        eth_getBlockByNumber: { number: '0x10', hash: blockHash },
        eth_getTransactionByHash: { hash, from, to: asset.contract, input: pending.data, value: '0x0', blockHash, blockNumber: '0x10' }
    }[method]));
    expect(await verifyEvmPayment(pending)).toBe(0);
    await expect(verifyEvmPayment({ ...pending, recipient: from })).rejects.toThrow('does not match');
});
