import * as React from 'react';
import './PaymentPopup.css';
import { InitOptions } from '../../core/JustPaymentClient';
import { AlgorandNetwork, AlgorandWalletType, EvmWalletType } from '../../types/payment';
import { getCheckoutRoutes, reconcileSelection, selectCheckoutOption, CheckoutRoute, Selection, SelectionField, Highlights, CHAIN_LABELS } from '../../core/checkoutChoices';
import { resolvePaymentAssets } from '../../utils/paymentAssets';
import { getPreferredAlgorandNetwork, getRememberedAlgorandWallet } from '../../utils/walletMemory';
import AlgorandPaymentAdapter from './AlgorandPaymentAdapter';
import SolanaPaymentAdapter from './SolanaPaymentAdapter';
import PolygonPaymentAdapter from './PolygonPaymentAdapter';
import EthereumPaymentAdapter from './EthereumPaymentAdapter';
import PaymentForm, { PaymentFormProps } from './PaymentForm';
import { SelectOption } from './CheckoutSelect';

export interface PaymentPopupProps extends InitOptions {
    isOpen: boolean;
    onClose: () => void;
}

const optionValue = (route: string, id: string) => JSON.stringify([route, id]);

function optionsFor(routes: CheckoutRoute[], current: CheckoutRoute, kind: 'wallets' | 'assets', donation: boolean): SelectOption[] {
    const options = (route: CheckoutRoute): SelectOption[] => route[kind].map(choice => ({
        value: optionValue(route.id, choice.id),
        label: kind === 'assets'
            ? choice.label + ('symbol' in choice ? (donation ? ' (' + choice.symbol + ')' : ' - ' + choice.amount + ' ' + choice.symbol) : '') + ' · ' + route.label
            : choice.label + (route.id === current.id ? '' : ' · ' + route.label)
    }));
    const others = routes.filter(r => r.id !== current.id).flatMap(options);
    return [...options(current), ...(others.length ? [{ value: '__other__', label: '──── Other configured networks ────', disabled: true }, ...others] : [])];
}

/** Freeze public order data during approval/settlement; preserve the host provider object. */
function snapshotConfig(props: PaymentPopupProps): PaymentPopupProps {
    const copy = JSON.parse(JSON.stringify({ ...props, polygon: props.polygon && { ...props.polygon, walletProvider: undefined },
        ethereum: props.ethereum && { ...props.ethereum, walletProvider: undefined } }));
    return { ...copy, onClose: props.onClose, onPaymentComplete: props.onPaymentComplete,
        polygon: copy.polygon && { ...copy.polygon, walletProvider: props.polygon?.walletProvider },
        ethereum: copy.ethereum && { ...copy.ethereum, walletProvider: props.ethereum?.walletProvider } };
}

export default function PaymentPopup(props: PaymentPopupProps) {
    const [frozen, setFrozen] = React.useState<PaymentPopupProps | null>(null);
    const config = frozen || props;
    const routes = getCheckoutRoutes(config);
    const [selected, setSelected] = React.useState<Selection | undefined>(() => {
        const initial = getCheckoutRoutes(props);
        const preferred = props.rememberWallet === false ? undefined : getPreferredAlgorandNetwork('testnet');
        const route = initial.find(r => r.chain === 'algorand' && r.network === preferred) || initial[0];
        const wallet = route?.chain === 'algorand' && props.rememberWallet !== false
            ? getRememberedAlgorandWallet(route.network as AlgorandNetwork)?.walletType : undefined;
        return reconcileSelection(initial, route ? { route: route.id, asset: route.assets[0].id, wallet: wallet || route.wallets[0].id } : undefined);
    });
    const selection = reconcileSelection(routes, selected);
    const route = routes.find(r => r.id === selection?.route);
    const [highlights, setHighlights] = React.useState<Highlights>({});
    const locked = React.useRef(false);
    const busy = React.useRef(false);
    const previousOpen = React.useRef(props.isOpen);
    const [session, setSession] = React.useState(0);
    React.useEffect(() => {
        if (props.isOpen && !previousOpen.current && !busy.current) {
            locked.current = false;
            setFrozen(null);
            setHighlights({});
            setSession(value => value + 1);
        }
        previousOpen.current = props.isOpen;
    }, [props.isOpen]);
    React.useEffect(() => {
        if (!locked.current && JSON.stringify(selection) !== JSON.stringify(selected)) {
            setSelected(selection);
            setHighlights({});
        }
    }, [selection?.route, selection?.wallet, selection?.asset, selected]);

    const change = (field: SelectionField, routeId: string, value?: string) => {
        if (locked.current || !selection) return;
        const result = selectCheckoutOption(routes, selection, field, routeId, value);
        if (!result) return;
        setSelected(result.selection);
        setHighlights(previous => {
            const next = { ...previous, ...result.highlights };
            delete next[field];
            return next;
        });
    };
    const choose = (field: 'wallet' | 'asset', value: string) => {
        try {
            const [routeId, id] = JSON.parse(value);
            change(field, routeId, id);
        } catch { /* Disabled separators and malformed values cannot select anything. */ }
    };
    const reportState = React.useCallback((isBusy: boolean, success: boolean) => {
        busy.current = isBusy;
        locked.current = isBusy || success;
        if (!isBusy && !success) setFrozen(previous => previous ? null : previous);
    }, []);

    const bound = React.useMemo(() => {
        if (!selection || !route) return undefined;
        const asset = route.assets.find(a => a.id === selection.asset)!;
        if (route.chain === 'algorand') {
            const resolved = resolvePaymentAssets(config.assets, route.network as AlgorandNetwork).find(a => a.key === asset.id)!;
            return { ...config, network: route.network as AlgorandNetwork, assets: [{ symbol: resolved.symbol, amount: resolved.amount,
                decimals: resolved.decimals, name: resolved.name, assetIds: { [route.network]: resolved.assetId } }] };
        }
        return { ...config, [route.chain]: { ...config[route.chain], assets: [config[route.chain]!.assets[asset.index]] } };
    }, [config, selection?.route, selection?.asset, selection?.wallet]);

    const frame = (content: React.ReactNode) => props.isOpen ? <div className="payment-popup-overlay">
        <div className="payment-popup-container" role="dialog" aria-modal="true" aria-label="Payment checkout">
            <button type="button" className="payment-popup-close" aria-label="Close payment popup" onClick={props.onClose}>×</button>
            <div className="payment-popup-header">
                {config.mode === 'donation' && <span className="payment-donation-badge">Donation mode</span>}
                <div className="payment-popup-title">{config.mode === 'donation' ? 'Make a donation' : 'Secure Checkout'}</div>
            </div>
            {content}
        </div>
    </div> : null;
    if (!route || !selection || !bound) return frame(<p role="status">No payment methods available.</p>);
    if (!props.isOpen && !frozen) return null;

    const renderForm = (model: PaymentFormProps) => <CheckoutControls model={model} reportState={reportState}>
        {frame(<PaymentForm {...model}
            chains={[...new Set(routes.map(r => r.chain))].map(chain => ({ value: chain, label: CHAIN_LABELS[chain] }))}
            chain={route.chain} onChainChange={chain => change('chain', routes.find(r => r.chain === chain)!.id)}
            networks={routes.filter(r => r.chain === route.chain).map(r => ({ value: r.id, label: r.label }))}
            network={route.id} onNetworkChange={value => change('network', value)}
            wallets={optionsFor(routes, route, 'wallets', config.mode === 'donation')}
            wallet={optionValue(route.id, selection.wallet)} onWalletChange={value => choose('wallet', value)}
            assets={optionsFor(routes, route, 'assets', config.mode === 'donation')}
            assetKey={optionValue(route.id, selection.asset)} onAssetChange={value => choose('asset', value)}
            highlights={highlights}
            onPay={() => {
                if (locked.current) return;
                locked.current = true;
                setFrozen(snapshotConfig(config));
                return model.onPay();
            }} />)}
    </CheckoutControls>;
    const key = JSON.stringify([session, selection, route.recipient, route.assets.find(a => a.id === selection.asset), config.receipt, config.mode, config.donationDefaultAmount]);
    const shared = { key, mode: config.mode, receipt: config.receipt, donationDefaultAmount: config.donationDefaultAmount,
        onPaymentComplete: config.onPaymentComplete, onBusyChange: () => {}, children: renderForm };
    if (route.chain === 'polygon') return <PolygonPaymentAdapter {...shared} config={bound.polygon!} wallet={selection.wallet as EvmWalletType} />;
    if (route.chain === 'ethereum') return <EthereumPaymentAdapter {...shared} config={bound.ethereum!} wallet={selection.wallet as EvmWalletType} />;
    if (route.chain === 'solana') return <SolanaPaymentAdapter {...shared} {...bound.solana!} />;
    return <AlgorandPaymentAdapter {...bound} key={key} isOpen={props.isOpen} walletType={selection.wallet as AlgorandWalletType}>{renderForm}</AlgorandPaymentAdapter>;
}

function CheckoutControls({ model, reportState, children }: {
    model: PaymentFormProps; reportState: (busy: boolean, success: boolean) => void; children: React.ReactNode;
}) {
    // Also release a snapshot after validation fails synchronously, before any request starts.
    React.useEffect(() => { reportState(model.busy, model.success); });
    return <>{children}</>;
}
