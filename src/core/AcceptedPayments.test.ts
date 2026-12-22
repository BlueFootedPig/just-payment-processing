// @vitest-environment node
import { expect, test } from 'vitest';
import { PaymentChainRegistry } from './PaymentChainRegistry';
import { JustPaymentClient, InitOptions } from './JustPaymentClient';
import { AlgorandPaymentChain } from '../chains/algorand/AlgorandPaymentChain';
import { SolanaPaymentChain } from '../chains/solana/SolanaPaymentChain';
import { PolygonPaymentChain } from '../chains/polygon/PolygonPaymentChain';
import { EthereumPaymentChain } from '../chains/ethereum/EthereumPaymentChain';
import { AcceptedPayment } from './AcceptedPayments';
import { resolveSolanaAsset, isValidAmount } from '../utils/solanaAssets';
import { resolvePolygonAssets } from '../utils/evmPayment';
import { resolveEthereumAssets } from '../utils/ethereumPayment';
import { createSolanaStablecoinPayment } from '../config/stablecoins';
import { createEthereumStablecoinPayment } from '../config/ethereum';
import { createPolygonStablecoinPayment } from '../config/polygon';
import { isExpectedSolanaPayment, buildSolanaTransferRequest, ParsedTransaction } from '../chains/solana/solanaTransfers';
import { createSolanaPaymentResult } from '../utils/solanaPaymentResult';

const registry = () => new PaymentChainRegistry().registerPaymentChain(new AlgorandPaymentChain())
    .registerPaymentChain(new SolanaPaymentChain()).registerPaymentChain(new PolygonPaymentChain()).registerPaymentChain(new EthereumPaymentChain());
const receivers = [
    { chain: 'algorand', address: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ' },
    { chain: 'solana', address: 'AH7PN9Xfo9coPzyfESCAHP2xb7TLhzU8pP4uAqGDiwME' },
    { chain: 'polygon', address: '0x1111111111111111111111111111111111111111' },
    { chain: 'ethereum', address: '0x2222222222222222222222222222222222222222' }
] as const;
const options = (payments: AcceptedPayment[], wallets: InitOptions['wallets'] = [...receivers]): InitOptions => ({ merchantWalletAddress: '', payments, wallets });

test('peg + receiving wallets derives only the issuer-supported chain/asset intersection', () => {
    const routes = registry().getConfiguredPaymentRoutes(options([{ peg: 'USD', amount: '50.00' }, { peg: 'EUR', amount: '70' }]));
    expect(routes.map(route => [route.chain, route.assets.map(asset => asset.symbol)])).toEqual([
        ['algorand', ['USDC', 'USDQ', 'EURQ']],
        ['solana', ['USDC', 'USDT', 'EURC', 'EURCV']],
        ['polygon', ['USDC', 'EURQ']],
        ['ethereum', ['USDC', 'USDS', 'USDT', 'EURC', 'EURQ', 'EURCV']]
    ]);
    for (const route of routes) for (const asset of route.assets) expect(asset.amount).toBe(asset.symbol.startsWith('EUR') ? '70' : '50.00');
});

test('adding a wallet enables that chain without repeating accepted payments', () => {
    const input = options([{ peg: 'USD', amount: '50' }], [receivers[0]]);
    expect(registry().getConfiguredPaymentRoutes(input).map(route => route.chain)).toEqual(['algorand']);
    input.wallets!.push(receivers[1]);
    expect(registry().getConfiguredPaymentRoutes(input).map(route => route.chain)).toEqual(['algorand', 'solana']);
    input.wallets = [{ ...receivers[0], address: ` ${receivers[0].address} ` }];
    expect(registry().getConfiguredPaymentRoutes(input)[0].recipient).toBe(receivers[0].address);
});

test('asset selection, peg include and exclude preserve merchant intent', () => {
    const routes = registry().getConfiguredPaymentRoutes(options([
        { peg: 'USD', amount: '50', include: ['USDC', 'USDT'], exclude: ['USDT'] }, { asset: 'EURQ', amount: '70' }
    ]));
    expect(routes.map(route => [route.chain, route.assets.map(asset => asset.symbol)])).toEqual([
        ['algorand', ['USDC', 'EURQ']], ['solana', ['USDC']], ['polygon', ['USDC', 'EURQ']], ['ethereum', ['USDC', 'EURQ']]
    ]);
});

test('BRL and JPY are independent pegs; unavailable chains stay absent', () => {
    const routes = registry().getConfiguredPaymentRoutes(options([{ peg: 'BRL', amount: '50' }, { peg: 'JPY', amount: '7000' }]));
    expect(routes.map(route => [route.chain, route.assets.map(asset => asset.symbol)])).toEqual([
        ['solana', ['BRZ']], ['polygon', ['BRZ', 'JPYC']], ['ethereum', ['BRZ', 'JPYC']]
    ]);
});

test('test environment maps to chain-owned testnets and only published test assets', () => {
    const routes = registry().getConfiguredPaymentRoutes({ ...options([{ peg: 'USD', amount: '1' }, { peg: 'EUR', amount: '2' }]), environment: 'testnet' });
    expect(routes.map(route => [route.network, route.assets.map(asset => asset.symbol)])).toEqual([
        ['testnet', ['USDC']], ['devnet', ['USDC', 'EURC']], ['amoy', ['USDC']], ['sepolia', ['USDC', 'EURC']]
    ]);
});

test('unsupported payment intent fails clearly rather than silently accepting another peg', () => {
    expect(() => registry().getConfiguredPaymentRoutes(options([{ peg: 'CNY', amount: '50' }]))).toThrow('No issuer-supported payment route for CNY');
    expect(() => registry().getConfiguredPaymentRoutes(options([{ asset: 'USDT', amount: '50' }], [receivers[0]]))).toThrow('No issuer-supported');
    expect(() => registry().getConfiguredPaymentRoutes(options([{ asset: 'DAI', amount: '50' }], [receivers[2]]))).toThrow('No issuer-supported');
    expect(() => registry().getConfiguredPaymentRoutes(options([{ asset: 'EURCV', amount: '1.001' }], [receivers[1]]))).toThrow('No issuer-supported');
});

test('duplicate wallets, conflicting amounts and mixed same-chain configuration are rejected', () => {
    expect(() => registry().getConfiguredPaymentRoutes(options([{ peg: 'USD', amount: '1' }], [receivers[0], receivers[0]]))).toThrow('Duplicate receiving wallet');
    expect(() => registry().getConfiguredPaymentRoutes(options([{ peg: 'USD', amount: '1' }, { asset: 'USDC', amount: '2' }]))).toThrow('Conflicting prices');
    expect(() => registry().getConfiguredPaymentRoutes({ ...options([{ peg: 'USD', amount: '1' }]), polygon: { merchantWalletAddress: receivers[2].address, assets: [] } })).toThrow('advanced polygon');
});

test.each(['0', '-1', 'NaN', '1e3', '1,00', ' 1', '01', '1.', 'Infinity'])('rejects ambiguous or invalid amount %s', amount => {
    expect(() => registry().getConfiguredPaymentRoutes(options([{ peg: 'USD', amount }]))).toThrow('positive decimal string');
});

test('configuration supports individual fields and snapshots exact resolved payment data', () => {
    const chains = registry(); let rendered: InitOptions = { merchantWalletAddress: '' };
    const client = new JustPaymentClient({ render: config => { rendered = config; } }, chains);
    client.setConfigurationField('payments', [{ peg: 'EUR', amount: '70' }]);
    expect(chains.getConfiguredPaymentRoutes(rendered)).toEqual([]);
    client.setConfigurationField('wallets', [receivers[0], receivers[1]]).setConfigurationField('locale', 'ja');
    expect(chains.getConfiguredPaymentRoutes(rendered)).toHaveLength(2);
    const snapshot = chains.captureCheckoutConfiguration(rendered);
    client.setConfigurationField('payments', [{ peg: 'USD', amount: '99' }]);
    expect(snapshot.assets?.[0]).toMatchObject({ symbol: 'EURQ', amount: '70' });
    expect(snapshot.locale).toBe('ja'); expect(snapshot.payments).toBeUndefined();
});

test('merchant custom contracts/mints require explicit opt-in outside the catalog', () => {
    const contract = '0x3333333333333333333333333333333333333333';
    const custom = { symbol: 'MYUSD', name: 'Merchant token', amount: '1', decimals: 6, contract };
    expect(resolveEthereumAssets([custom], 'mainnet')).toEqual([]);
    expect(resolvePolygonAssets([custom], 'mainnet')).toEqual([]);
    expect(resolveEthereumAssets([{ ...custom, custom: true }], 'mainnet')).toHaveLength(1);
    expect(resolvePolygonAssets([{ ...custom, custom: true }], 'mainnet')).toHaveLength(1);
    const mint = { symbol: 'MYUSD', name: 'Merchant token', amount: '1', decimals: 6, mint: receivers[1].address };
    expect(resolveSolanaAsset(mint, 'mainnet-beta')).toBeNull();
    expect(resolveSolanaAsset({ ...mint, custom: true }, 'mainnet-beta')).not.toBeNull();
    expect(resolveSolanaAsset({ ...createSolanaStablecoinPayment('EURCV', '1'), decimals: 6 }, 'mainnet-beta')).toBeNull();
});

test('new identifiers and decimals are preserved end to end without conflating legacy assets', () => {
    expect(createEthereumStablecoinPayment('JPYC', '1').contract).toBe('0xE7C3D8C9a439feDe00D2600032D5dB0Be71C3c29');
    expect(createPolygonStablecoinPayment('BRZ', '1').decimals).toBe(18);
    expect(createSolanaStablecoinPayment('BRZ', '1').mint).toBe('BRZbFNQDcWLfcdHmAkqEVnLHCAWKTRf6eHyEaWdZp3JN');
    expect(createSolanaStablecoinPayment('EURCV', '1.01').decimals).toBe(2);
    expect(isValidAmount('1.001', 2)).toBe(false);
    expect(isValidAmount('18446744073709551616', 0)).toBe(false);
});

test('Solana settlement uses EURCV precision, with exact recipient amount and unchanged wallet request', () => {
    const asset = createSolanaStablecoinPayment('EURCV', '1.23');
    const recipient = receivers[1].address;
    const reference = receivers[0].address;
    const memo = 'invoice-123';
    const transaction: ParsedTransaction = { slot: 1, meta: { err: null, postTokenBalances: [{
        accountIndex: 1, mint: asset.mint, owner: recipient, uiTokenAmount: { amount: '123', decimals: 2 }
    }] }, transaction: { message: { accountKeys: [reference], instructions: [{ program: 'spl-memo', parsed: memo }] } } };
    expect(isExpectedSolanaPayment(transaction, recipient, asset, reference, memo)).toBe(true);
    const uri = buildSolanaTransferRequest(recipient, asset, reference, memo);
    expect(uri).toContain('amount=1.23');
    expect(uri).toContain(asset.mint);
    expect(createSolanaPaymentResult('signature', 'mainnet-beta', asset, memo).asset.decimals).toBe(2);
    transaction.meta.postTokenBalances![0].uiTokenAmount.amount = '1230000';
    expect(isExpectedSolanaPayment(transaction, recipient, asset, reference, memo)).toBe(false);
});
