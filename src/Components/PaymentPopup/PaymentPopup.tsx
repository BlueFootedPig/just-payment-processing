import { PaymentLocalizationProvider, usePaymentLocalization, formatPaymentAmount } from '../../localization/PaymentLocalization';
import type { PaymentLocale } from '../../localization/locales';
import type { CheckoutConfigurationInput } from '../../core/CheckoutConfiguration';
import * as React from 'react';
import './PaymentPopup.css';
import { InitOptions } from '../../core/JustPaymentClient';
import { reconcilePaymentSelection, selectPaymentOption, PaymentRoute, PaymentSelection, PaymentSelectionField, PaymentSelectionNotices } from '../../core/checkoutChoices';
import PaymentForm, { PaymentFormProps } from './PaymentForm';
import { SelectOption } from './CheckoutSelect';
import CheckoutFrame from './CheckoutFrame';
import { createPaymentChainCheckoutRegistry } from '../../chains/createPaymentChainCheckoutRegistry';
import type { PaymentChainCheckoutRegistry } from './PaymentChainCheckoutRegistry';

export interface PaymentPopupProps extends CheckoutConfigurationInput {
    onPaymentStateChange?: (state: { busy: boolean; success: boolean }) => void;
    paymentChains?: PaymentChainCheckoutRegistry;
    isOpen: boolean;
    onClose: () => void;
}

const optionValue = (route: string, id: string) => JSON.stringify([route, id]);

function optionsFor(routes: PaymentRoute[], current: PaymentRoute, kind: 'wallets' | 'assets', donation: boolean, locale: PaymentLocale): SelectOption[] {
    const options = (route: PaymentRoute): SelectOption[] => route[kind].map(choice => ({
        value: optionValue(route.id, choice.id),
        label: kind === 'assets'
            ? choice.label.replace(/\s+\(test\)$/, '') + ('symbol' in choice ? (donation ? ' (' + choice.symbol + ')' : ' - ' + formatPaymentAmount(choice.amount, locale) + ' ' + choice.symbol) : '') + ' · ' + route.chainLabel
            : choice.label + (route.id === current.id ? '' : ' · ' + route.chainLabel)
    }));
    const others = routes.filter(r => r.id !== current.id).flatMap(options);
    return [...options(current), ...(others.length ? [{ value: '__other__', label: '──── Other configured chains ────', disabled: true }, ...others] : [])];
}

export default function PaymentPopup(props: PaymentPopupProps) {
    return <PaymentLocalizationProvider locale={props.locale}><LocalizedPaymentPopup {...props} merchantWalletAddress={props.merchantWalletAddress ?? ''} /></PaymentLocalizationProvider>;
}

function LocalizedPaymentPopup(props: PaymentPopupProps & { merchantWalletAddress: string }) {
    const { t, locale } = usePaymentLocalization();
    const [defaultPaymentChains] = React.useState(createPaymentChainCheckoutRegistry);
    const [frozen, setFrozen] = React.useState<{ checkout: InitOptions; paymentChains: PaymentChainCheckoutRegistry } | null>(null);
    const { paymentChains: suppliedPaymentChains, isOpen } = props;
    const checkoutOptions = React.useMemo(() => {
        const { paymentChains: registry, isOpen: open, onClose: close, onPaymentStateChange: stateChange, ...options } = props;
        return options;
    }, [props]);
    const paymentChains = frozen?.paymentChains || suppliedPaymentChains || defaultPaymentChains;
    const config = React.useMemo(() => paymentChains.resolveCheckoutConfiguration(frozen?.checkout || checkoutOptions), [paymentChains, frozen, checkoutOptions]);
    const routes = paymentChains.getConfiguredPaymentRoutes(config);
    const [selected, setSelected] = React.useState<PaymentSelection | undefined>(() => {
        const initial = paymentChains.getConfiguredPaymentRoutes(config);
        return reconcilePaymentSelection(initial, paymentChains.getPreferredPaymentSelection(config, initial));
    });
    const selection = reconcilePaymentSelection(routes, selected);
    const route = routes.find(r => r.id === selection?.route);
    const [highlights, setHighlights] = React.useState<PaymentSelectionNotices>({});
    const locked = React.useRef(false);
    const busy = React.useRef(false);
    const previousOpen = React.useRef(props.isOpen);
    const [session, setSession] = React.useState(0);
    const stateChange = React.useRef(props.onPaymentStateChange);
    stateChange.current = props.onPaymentStateChange;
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

    const change = (field: PaymentSelectionField, routeId: string, value?: string) => {
        if (locked.current || !selection) return;
        const result = selectPaymentOption(routes, selection, field, routeId, value);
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
        stateChange.current?.({ busy: isBusy, success });
        if (!isBusy && !success) setFrozen(previous => previous ? null : previous);
    }, []);

    const frame = (content: React.ReactNode) => props.isOpen ? <div className="payment-popup-overlay">
        <CheckoutFrame branding={config.branding} theme={config.theme} donation={config.mode === 'donation'} onClose={props.onClose}>
            {content}
        </CheckoutFrame>
    </div> : null;
    const ChainCheckoutAdapter = route && paymentChains.getPaymentChainCheckoutAdapter(route.chain);
    if (routes.some(candidate => routes.some(other => candidate.chain === other.chain && candidate.network !== other.network))) {
        return frame(<p role="status">{t('Configure one network per chain for checkout.')}</p>);
    }
    if (!route || !selection || !ChainCheckoutAdapter) return frame(<p role="status">{t('No payment methods available.')}</p>);
    if (!props.isOpen && !frozen) return null;

    const renderForm = (model: PaymentFormProps) => <CheckoutControls model={model} reportState={reportState}>
        {frame(<PaymentForm {...model}
            chains={[...new Set(routes.map(r => r.chain))].map(chain => ({ value: chain, label: routes.find(r => r.chain === chain)!.chainLabel }))}
            chain={route.chain} onChainChange={chain => change('chain', routes.find(r => r.chain === chain)!.id)}
            networks={routes.filter(r => r.chain === route.chain).map(r => ({ value: r.id, label: r.label }))}
            network={route.id} onNetworkChange={value => change('network', value)}
            wallets={optionsFor(routes, route, 'wallets', config.mode === 'donation', locale).map(option => option.disabled ? { ...option, label: t('──── Other configured chains ────') } : option)}
            wallet={optionValue(route.id, selection.wallet)} onWalletChange={value => choose('wallet', value)}
            assets={optionsFor(routes, route, 'assets', config.mode === 'donation', locale).map(option => option.disabled ? { ...option, label: t('──── Other configured chains ────') } : option)}
            assetKey={optionValue(route.id, selection.asset)} onAssetChange={value => choose('asset', value)}
            highlights={highlights}
            onScanPay={model.onScanPay ? () => {
                if (locked.current) return;
                locked.current = true;
                setFrozen({ checkout: paymentChains.captureCheckoutConfiguration(config), paymentChains });
                return model.onScanPay!();
            } : undefined}
            onPay={() => {
                if (locked.current) return;
                locked.current = true;
                setFrozen({ checkout: paymentChains.captureCheckoutConfiguration(config), paymentChains });
                return model.onPay();
            }} />)}
    </CheckoutControls>;
    const key = JSON.stringify([session, selection, route.recipient, route.assets.find(a => a.id === selection.asset), config.receipt, config.mode, config.donationDefaultAmount]);
    return <ChainCheckoutAdapter key={key} checkout={config} route={route} selection={selection} isOpen={isOpen}>
        {renderForm}
    </ChainCheckoutAdapter>;
}

function CheckoutControls({ model, reportState, children }: {
    model: PaymentFormProps; reportState: (busy: boolean, success: boolean) => void; children: React.ReactNode;
}) {
    React.useEffect(() => { reportState(model.busy, model.success); });
    return <>{children}</>;
}
