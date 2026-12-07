import { InitOptions } from './JustPaymentClient';
import { PaymentChain, EvmWalletType } from '../types/payment';
import { resolvePaymentAssets, toAtomicUnits } from '../utils/paymentAssets';
import { resolveSolanaAsset } from '../utils/solanaAssets';
import { resolvePolygonAssets } from '../utils/evmPayment';
import { resolveEthereumAssets } from '../utils/ethereumPayment';

export type Choice = { id: string; label: string };
export type AssetChoice = Choice & { symbol: string; amount: string | number; index: number };
export interface CheckoutRoute {
    id: string;
    chain: PaymentChain;
    network: string;
    label: string;
    assets: AssetChoice[];
    wallets: Choice[];
    recipient: string;
}
export interface Selection { route: string; wallet: string; asset: string }
export type SelectionField = 'chain' | 'network' | 'wallet' | 'asset';
export type Highlights = Partial<Record<SelectionField, string>>;
export const CHAIN_LABELS: Record<PaymentChain, string> = {
    algorand: 'Algorand', solana: 'Solana', polygon: 'Polygon PoS', ethereum: 'Ethereum'
};
const EVM_WALLET_LABELS: Record<EvmWalletType, string> = {
    metamask: 'MetaMask', coinbase: 'Coinbase Wallet', rabby: 'Rabby', injected: 'Other EVM wallet'
};

/** Only merchant-supplied assets become options; registries validate but never add prices. */
export function getCheckoutRoutes(config: InitOptions): CheckoutRoute[] {
    const routes: CheckoutRoute[] = [];
    const networks = config.network ? [config.network] : ['testnet', 'mainnet'] as const;
    for (const network of networks) {
        if (network !== 'testnet' && network !== 'mainnet') continue;
        const seen = new Set<number>();
        const assets = resolvePaymentAssets(config.assets, network).flatMap(asset => {
            if (!Number.isSafeInteger(asset.assetId) || asset.assetId < 0 ||
                !Number.isInteger(asset.decimals) || asset.decimals < 0 || asset.decimals > 19) return [];
            try { toAtomicUnits(asset.amount, asset.decimals); } catch { return []; }
            if (seen.has(asset.assetId)) return [];
            seen.add(asset.assetId);
            return [{ id: asset.key, label: asset.name, symbol: asset.symbol, amount: asset.amount, index: 0 }];
        });
        if (assets.length) routes.push({ id: `algorand:${network}`, chain: 'algorand', network,
            label: `Algorand ${network === 'testnet' ? 'TestNet' : 'MainNet'}`, assets,
            wallets: [{ id: 'pera', label: 'Pera Wallet' }, { id: 'exodus', label: 'Exodus' }], recipient: config.merchantWalletAddress });
    }
    if (config.solana) {
        const network = config.solana.network || 'mainnet-beta';
        const seen = new Set<string>();
        const assets = config.solana.assets.flatMap((original, index) => {
            const asset = resolveSolanaAsset(original, network);
            if (!asset || seen.has(asset.mint)) return [];
            seen.add(asset.mint);
            return asset ? [{ id: asset.mint, label: asset.name || asset.symbol, symbol: asset.symbol, amount: asset.amount, index }] : [];
        });
        if (assets.length) routes.push({ id: `solana:${network}`, chain: 'solana', network,
            label: `Solana ${network === 'devnet' ? 'Devnet' : 'Mainnet'}`, assets,
            wallets: [{ id: 'solana-pay', label: 'Solana Pay wallet' }], recipient: config.solana.merchantWalletAddress });
    }
    for (const chain of ['polygon', 'ethereum'] as const) {
        const settings = config[chain];
        if (!settings) continue;
        const network = settings.network || 'mainnet';
        const resolved = chain === 'polygon'
            ? resolvePolygonAssets(config.polygon!.assets, config.polygon!.network || 'mainnet')
            : resolveEthereumAssets(config.ethereum!.assets, config.ethereum!.network || 'mainnet');
        const allowed = settings.wallets ?? ['metamask', 'coinbase', 'rabby'];
        const wallets = settings.walletProvider && allowed.length ? [{ id: 'custom', label: 'Connected wallet' }]
            : [...new Set(allowed)].filter(id => Object.prototype.hasOwnProperty.call(EVM_WALLET_LABELS, id))
                .map(id => ({ id, label: EVM_WALLET_LABELS[id as EvmWalletType] }));
        const assets = resolved.map(asset => ({ id: asset.contract.toLowerCase(), label: asset.name || asset.symbol,
            symbol: asset.symbol, amount: asset.amount,
            index: settings.assets.findIndex(a => a.contract.toLowerCase() === asset.contract.toLowerCase()) }));
        if (assets.length && wallets.length) routes.push({ id: `${chain}:${network}`, chain, network,
            label: `${CHAIN_LABELS[chain]} ${network === 'mainnet' ? 'Mainnet' : network === 'amoy' ? 'Amoy' : 'Sepolia'}`,
            assets, wallets, recipient: settings.merchantWalletAddress });
    }
    return routes;
}

export function reconcileSelection(routes: CheckoutRoute[], selection?: Selection): Selection | undefined {
    const route = routes.find(r => r.id === selection?.route) || routes[0];
    if (!route) return undefined;
    return { route: route.id,
        wallet: route.wallets.find(w => w.id === selection?.wallet)?.id || route.wallets[0].id,
        asset: route.assets.find(a => a.id === selection?.asset)?.id || route.assets[0].id };
}

/** Explicit route IDs disambiguate wallets and token symbols shared by several chains. */
export function selectCheckoutOption(routes: CheckoutRoute[], current: Selection,
    field: SelectionField, routeId: string, value?: string): { selection: Selection; highlights: Highlights } | undefined {
    const route = routes.find(r => r.id === routeId);
    const old = routes.find(r => r.id === current.route);
    if (!route || !old) return undefined;
    if (field === 'wallet' && !route.wallets.some(w => w.id === value)) return undefined;
    if (field === 'asset' && !route.assets.some(a => a.id === value)) return undefined;
    const asset = old.assets.find(a => a.id === current.asset);
    const selection: Selection = {
        route: route.id,
        wallet: field === 'wallet' ? value! : field === 'asset' && route.id !== old.id ? route.wallets[0].id
            : route.wallets.find(w => w.id === current.wallet)?.id || route.wallets[0].id,
        asset: field === 'asset' ? value! : route.assets.find(a => a.id === current.asset)?.id
            || route.assets.find(a => a.symbol === asset?.symbol)?.id || route.assets[0].id
    };
    const highlights: Highlights = {};
    if (field !== 'chain' && route.chain !== old.chain) highlights.chain = CHAIN_LABELS[route.chain];
    if (field !== 'network' && route.id !== old.id) highlights.network = route.label;
    if (field !== 'wallet' && (selection.wallet !== current.wallet || route.id !== old.id))
        highlights.wallet = route.wallets.find(w => w.id === selection.wallet)!.label;
    if (field !== 'asset' && (selection.asset !== current.asset || route.id !== old.id))
        highlights.asset = `${route.assets.find(a => a.id === selection.asset)!.symbol} · ${route.label}`;
    return { selection, highlights };
}
