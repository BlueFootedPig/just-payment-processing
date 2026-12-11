import type { PaymentRoute, PaymentSelection } from './PaymentChainDefinition';

export type CheckoutRoute = PaymentRoute;
export type Selection = PaymentSelection;
export type SelectionField = 'chain' | 'network' | 'wallet' | 'asset';
export type Highlights = Partial<Record<SelectionField, string>>;

export function reconcilePaymentSelection(routes: CheckoutRoute[], selection?: Selection): Selection | undefined {
    const route = routes.find(r => r.id === selection?.route) || routes[0];
    if (!route) return undefined;
    return { route: route.id,
        wallet: route.wallets.find(w => w.id === selection?.wallet)?.id || route.wallets[0].id,
        asset: route.assets.find(a => a.id === selection?.asset)?.id || route.assets[0].id };
}

/** Explicit route IDs disambiguate wallets and token symbols shared by several chains. */
export function selectPaymentOption(routes: CheckoutRoute[], current: Selection,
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
    if (field !== 'chain' && route.chain !== old.chain) highlights.chain = route.chainLabel;
    if (field !== 'network' && route.id !== old.id) highlights.network = route.label;
    if (field !== 'wallet' && (selection.wallet !== current.wallet || route.id !== old.id))
        highlights.wallet = route.wallets.find(w => w.id === selection.wallet)!.label;
    if (field !== 'asset' && (selection.asset !== current.asset || route.id !== old.id))
        highlights.asset = `${route.assets.find(a => a.id === selection.asset)!.symbol} · ${route.label}`;
    return { selection, highlights };
}
