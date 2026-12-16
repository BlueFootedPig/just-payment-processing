// @vitest-environment node
import { beforeEach, expect, test, vi } from 'vitest';
import { PolygonPaymentChain } from './polygon/PolygonPaymentChain';
import { EthereumPaymentChain } from './ethereum/EthereumPaymentChain';
import { createPolygonStablecoinPayment } from '../config/polygon';
import { createEthereumStablecoinPayment } from '../config/ethereum';
import { submitPolygonPayment } from '../adapters/polygonPayment';
import { submitEthereumPayment } from '../adapters/ethereumPayment';
import { verifyEvmPayment } from '../adapters/evmTransfer';

vi.mock('../adapters/polygonPayment', () => ({ submitPolygonPayment: vi.fn() }));
vi.mock('../adapters/ethereumPayment', () => ({ submitEthereumPayment: vi.fn() }));
vi.mock('../adapters/evmTransfer', () => ({ verifyEvmPayment: vi.fn() }));
const recipient = '0x' + '1'.repeat(40);
const sender = '0x' + '2'.repeat(40);
const hash = '0x' + 'a'.repeat(64);
beforeEach(() => { vi.mocked(submitPolygonPayment).mockReset(); vi.mocked(submitEthereumPayment).mockReset(); vi.mocked(verifyEvmPayment).mockReset().mockResolvedValue(0); });

test('Polygon factory supplies fixed protocol wiring, defaults and snapshots runtime configuration', async () => {
    const asset = createPolygonStablecoinPayment('USDC', '1', 'amoy');
    const provider = { request: vi.fn() };
    const configuration = { merchantWalletAddress: recipient, network: 'amoy' as 'amoy' | 'mainnet', assets: [asset], walletProvider: provider };
    const lifecycle = new PolygonPaymentChain().createPaymentLifecycle(configuration);
    configuration.network = 'mainnet'; configuration.merchantWalletAddress = sender;
    vi.mocked(submitPolygonPayment).mockResolvedValue({ asset, hash, from: sender, recipient, network: 'amoy', chainId: 80002,
        rpcUrl: 'https://public-rpc.test', data: '0x', receipt: 'invoice' });
    await lifecycle.startPayment({ asset, receipt: 'invoice' });
    expect(submitPolygonPayment).toHaveBeenCalledWith(expect.objectContaining({ network: 'amoy', merchantWalletAddress: recipient, walletProvider: provider }), asset, 'invoice', expect.any(Function), 'metamask');
    expect(lifecycle.getPaymentState()).toMatchObject({ success: true, result: { chain: 'polygon', network: 'amoy', transaction: { id: hash } } });
});

test('Ethereum factory owns its protocol and honors the runtime wallet selection', async () => {
    const asset = createEthereumStablecoinPayment('USDC', '2', 'sepolia');
    const lifecycle = new EthereumPaymentChain().createPaymentLifecycle({ merchantWalletAddress: recipient, network: 'sepolia', assets: [asset] }, 'rabby');
    vi.mocked(submitEthereumPayment).mockResolvedValue({ asset, hash, from: sender, recipient, network: 'sepolia', chainId: 11155111,
        rpcUrl: 'https://public-rpc.test', data: '0x', receipt: 'invoice' });
    await lifecycle.startPayment({ asset, receipt: 'invoice' });
    expect(submitEthereumPayment).toHaveBeenCalledWith(expect.objectContaining({ network: 'sepolia' }), asset, 'invoice', expect.any(Function), 'rabby');
    expect(lifecycle.getPaymentState()).toMatchObject({ success: true, result: { chain: 'ethereum', network: 'sepolia' } });
    expect(submitPolygonPayment).not.toHaveBeenCalled();
});
