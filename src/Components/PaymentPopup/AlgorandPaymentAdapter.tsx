import { AlgorandPaymentService } from '../../core/payments/AlgorandPaymentService';
import { createAlgorandNodeGateway } from '../../adapters/algorandNodeGateway';
import { usePaymentLifecycle } from './usePaymentLifecycle';
import * as React from 'react';
import './PaymentPopup.css';
import { WalletManager, WalletProvider, useNetwork, useWallet } from '@txnlab/use-wallet-react';
import { pera } from '@txnlab/use-wallet-pera';
import { exodus } from '@txnlab/use-wallet-exodus';
import { getAlgorandConfig, getDefaultAlgorandNetwork } from '../../config/algorand';
import { AlgorandNetwork, AlgorandWalletType, PaymentReceipt, ResolvedPaymentAsset } from '../../types/payment';
import { PaymentFormProps } from './PaymentForm';
import type { InitOptions } from '../../core/JustPaymentClient';
import { resolvePaymentAssets, toAtomicUnits } from '../../utils/paymentAssets';
import { createDefaultReceipt } from '../../utils/receipt';
import { getPreferredAlgorandNetwork, getRememberedAlgorandWallet, rememberWallet } from '../../utils/walletMemory';
import { createDonationReceipt } from '../../utils/donation';

type AlgorandCheckoutOptions = Pick<InitOptions, 'merchantWalletAddress' | 'assets' | 'network' | 'receipt' | 'rememberWallet' | 'mode' | 'donationDefaultAmount' | 'onPaymentComplete'> & { isOpen: boolean };

interface AlgorandPaymentAdapterProps extends AlgorandCheckoutOptions {
    walletType: AlgorandWalletType;
    children: (model: PaymentFormProps) => React.ReactElement | null;
}

interface WalletOption {
    id: AlgorandWalletType;
    label: string;
}

const WALLET_OPTIONS: WalletOption[] = [
    { id: 'pera', label: 'Pera Wallet' },
    { id: 'exodus', label: 'Exodus' }
];

const ALL_ALGORAND_NETWORKS = 4160;

function createAlgorandWalletManager(defaultNetwork: AlgorandNetwork): WalletManager {
    return new WalletManager({
        wallets: [
            pera({ shouldShowSignTxnToast: true, chainId: ALL_ALGORAND_NETWORKS }),
            exodus()
        ],
        networks: {
            testnet: toUseWalletNetworkConfig('testnet'),
            mainnet: toUseWalletNetworkConfig('mainnet')
        },
        defaultNetwork,
        options: {
            persistNetwork: true
        }
    });
}

function toUseWalletNetworkConfig(network: AlgorandNetwork) {
    const config = getAlgorandConfig(network);

    return {
        algod: {
            token: config.algodToken,
            baseServer: config.algodServer,
            port: config.algodPort
        },
        isTestnet: network === 'testnet'
    };
}

function AlgorandPaymentAdapter(props: AlgorandPaymentAdapterProps) {
    const initialNetwork = React.useMemo(() => getInitialNetwork(props), [props.assets, props.network]);
    const walletManager = React.useMemo(() => createAlgorandWalletManager(initialNetwork), []);

    return (
        <WalletProvider manager={walletManager}>
            <AlgorandCheckoutController {...props} initialNetwork={initialNetwork} walletManager={walletManager} />
        </WalletProvider>
    );
}

function AlgorandCheckoutController(props: AlgorandPaymentAdapterProps & { initialNetwork: AlgorandNetwork; walletManager: WalletManager }) {
    const { activeNetwork, setActiveNetwork } = useNetwork();
    const { wallets, activeWallet, activeAddress } = useWallet();
    const [selectedNetwork, setSelectedNetwork] = React.useState<AlgorandNetwork>(props.initialNetwork);
    const [selectedAssetKey, setSelectedAssetKey] = React.useState(() => getResolvedAssets(props, props.initialNetwork)[0]?.key || '');
    const [selectedWalletType, setSelectedWalletType] = React.useState<AlgorandWalletType>(() => props.walletType);
    const [status, setStatus] = React.useState('');
    const [hasError, setHasError] = React.useState(false);
    const isDonation = props.mode === 'donation';
    const [donationAmount, setDonationAmount] = React.useState(String(props.donationDefaultAmount ?? '5.00'));
    const [donationAcknowledged, setDonationAcknowledged] = React.useState(false);

    const availableWallets = React.useRef(wallets);
    availableWallets.current = wallets;
    const currentCheckout = React.useRef(props);
    currentCheckout.current = props;
    const [paymentService] = React.useState(() => {
        const getSelectedWallet = () => availableWallets.current.find(candidate => candidate.id === props.walletType);
        return new AlgorandPaymentService({
            walletLabel: WALLET_OPTIONS.find(wallet => wallet.id === props.walletType)?.label || props.walletType,
            networkLabel: getAlgorandConfig(props.initialNetwork).label,
            node: createAlgorandNodeGateway(getAlgorandConfig(props.initialNetwork)),
            wallet: {
                restoreWalletConnection: async () => {
                    const wallet = getSelectedWallet();
                    const signer = wallet && props.walletManager.getWallet(wallet.walletKey);
                    if (!signer) throw new Error('Selected wallet is not available.');
                    await signer.resumeSession();
                    return signer.activeAccount?.address || null;
                },
                connectWallet: async () => (await getSelectedWallet()?.connect())?.[0]?.address || null,
                activateWallet: () => getSelectedWallet()?.setActive(),
                signTransactions: transactions => props.walletManager.signTransactions(transactions, [0])
            },
            recordWalletConnection: (address, assetKey, confirmed) => rememberConnectedWallet(currentCheckout.current, address, props.initialNetwork, props.walletType, assetKey, confirmed)
        });
    });
    const paymentState = usePaymentLifecycle(paymentService, props.onPaymentComplete);
    const isProcessing = paymentState.busy;
    const isSuccess = paymentState.success;
    React.useEffect(() => {
        if (isProcessing || isSuccess) return;
        setDonationAcknowledged(false);
        setDonationAmount(String(props.donationDefaultAmount ?? '5.00'));
        setStatus('');
        setHasError(false);
    }, [props.isOpen, props.mode, props.donationDefaultAmount]);

    React.useEffect(() => {
        setDonationAcknowledged(false);
    }, [selectedNetwork, selectedAssetKey, selectedWalletType, props.merchantWalletAddress]);

    React.useEffect(() => {
        const selectedNetworkFromProps = getInitialNetwork(props);
        const resolvedAssets = getResolvedAssets(props, selectedNetworkFromProps);
        const currentAsset = resolvedAssets.find(asset => asset.key === selectedAssetKey);

        if (selectedNetworkFromProps !== selectedNetwork || !currentAsset) {
            setSelectedNetwork(selectedNetworkFromProps);
            setSelectedAssetKey(resolvedAssets[0]?.key || '');
            setSelectedWalletType(props.walletType);
        }
    }, [props.assets, props.network, selectedAssetKey, selectedNetwork]);

    React.useEffect(() => {
        if (activeNetwork !== selectedNetwork) {
            setActiveNetwork(selectedNetwork).catch(() => {
                setStatus('Could not switch Algorand network.');
            });
        }
    }, [activeNetwork, selectedNetwork, setActiveNetwork]);

    const availableNetworks = getAvailableNetworks(props);
    const supportedAssets = getResolvedAssets(props, selectedNetwork);
    const configuredAsset = getSelectedAsset(props, selectedNetwork, selectedAssetKey);
    const selectedAsset = configuredAsset && isDonation ? { ...configuredAsset, amount: donationAmount } : configuredAsset;
    let donationAmountIsValid = true;
    if (isDonation && selectedAsset) {
        try { toAtomicUnits(donationAmount, selectedAsset.decimals); }
        catch { donationAmountIsValid = false; }
    }
    const receiptPreview = selectedAsset ? getReceipt(props, selectedAsset, donationAcknowledged) : null;
    const orderedWalletOptions = getOrderedWalletOptions(selectedNetwork);
    const rememberedWallet = getRememberedAlgorandWallet(selectedNetwork, selectedWalletType);
    const selectedWalletLabel = orderedWalletOptions.find(wallet => wallet.id === selectedWalletType)?.label || 'Wallet';
    const connectedDisplayAddress = activeWallet?.id === selectedWalletType ? activeAddress : null;

    const handleNetworkChange = (value: string) => {
        const nextNetwork = value as AlgorandNetwork;
        const nextAssets = getResolvedAssets(props, nextNetwork);

        setSelectedNetwork(nextNetwork);
        setDonationAcknowledged(false);
        setSelectedAssetKey(nextAssets[0]?.key || '');
        setSelectedWalletType(getInitialWalletType(nextNetwork));
        setStatus('');
    };

    const handleAssetChange = (value: string) => {
        setSelectedAssetKey(value);
        setDonationAcknowledged(false);
        setStatus('');
    };

    const handleWalletChange = (value: string) => {
        setSelectedWalletType(value as AlgorandWalletType);
        setDonationAcknowledged(false);
        setStatus('');
    };

    const approveAlgorandPayment = () => {
        if (isProcessing || isSuccess) return;
        setHasError(false); setStatus('');
        if (isDonation && (!donationAcknowledged || !donationAmountIsValid)) {
            setStatus('Enter a valid donation amount and acknowledge the donation terms to continue.'); return;
        }
        if (!selectedAsset) { setHasError(true); setStatus('No supported Algorand assets are available.'); return; }
        return paymentService.startPayment({ recipient: props.merchantWalletAddress, network: selectedNetwork,
            asset: { ...selectedAsset }, receipt: props.receipt, donation: isDonation, donationAcknowledged });
    };

    return props.children({
        networks: availableNetworks.map(value => ({ value, label: getAlgorandConfig(value).label })),
        network: selectedNetwork, onNetworkChange: handleNetworkChange,
        wallets: orderedWalletOptions.map(wallet => ({ value: wallet.id, label: wallet.label })),
        wallet: selectedWalletType, onWalletChange: handleWalletChange,
        assets: supportedAssets.map(asset => ({ value: asset.key, label: asset.name + ' - ' + asset.amount + ' ' + asset.symbol })),
        assetKey: selectedAssetKey, onAssetChange: handleAssetChange,
        asset: selectedAsset, recipient: props.merchantWalletAddress, receipt: receiptPreview, isDonation,
        donationAmount, onAmountChange: value => { setDonationAmount(value); setDonationAcknowledged(false); }, amountIsValid: donationAmountIsValid,
        acknowledged: donationAcknowledged, onAcknowledgedChange: setDonationAcknowledged,
        busy: isProcessing, success: isSuccess, error: hasError || paymentState.error, status: status || paymentState.status, onPay: approveAlgorandPayment,
        walletHint: connectedDisplayAddress ? 'Connected ' + selectedWalletLabel + ': ' + formatAddress(connectedDisplayAddress)
            : rememberedWallet ? 'Remembered ' + selectedWalletLabel + ': ' + formatAddress(rememberedWallet.address) : undefined
    });
}

function getInitialNetwork(props: AlgorandCheckoutOptions): AlgorandNetwork {
    if (props.network) {
        return props.network;
    }

    const availableNetworks = getAvailableNetworks(props);
    const preferredNetwork = getPreferredAlgorandNetwork(getDefaultAlgorandNetwork());

    return availableNetworks.includes(preferredNetwork) ? preferredNetwork : availableNetworks[0] || getDefaultAlgorandNetwork();
}

function getAvailableNetworks(props: AlgorandCheckoutOptions): AlgorandNetwork[] {
    if (props.network) {
        return [props.network];
    }

    const networks: AlgorandNetwork[] = ['testnet', 'mainnet'];

    return networks
        .filter(network => getResolvedAssets(props, network).length > 0)
        .sort((leftNetwork, rightNetwork) => {
            const leftRemembered = getRememberedAlgorandWallet(leftNetwork) ? 0 : 1;
            const rightRemembered = getRememberedAlgorandWallet(rightNetwork) ? 0 : 1;

            return leftRemembered - rightRemembered;
        });
}

function getResolvedAssets(props: AlgorandCheckoutOptions, network: AlgorandNetwork): ResolvedPaymentAsset[] {
    return resolvePaymentAssets(props.assets, network);
}

function getSelectedAsset(props: AlgorandCheckoutOptions, network: AlgorandNetwork, selectedAssetKey: string): ResolvedPaymentAsset | undefined {
    const resolvedAssets = getResolvedAssets(props, network);

    return resolvedAssets.find(asset => asset.key === selectedAssetKey) || resolvedAssets[0];
}

function getReceipt(props: AlgorandCheckoutOptions, selectedAsset: ResolvedPaymentAsset, acknowledged = false): PaymentReceipt {
    if (props.mode === 'donation') return createDonationReceipt(props.receipt, selectedAsset, acknowledged);
    return props.receipt || createDefaultReceipt(props.merchantWalletAddress, selectedAsset);
}

function getInitialWalletType(network: AlgorandNetwork): AlgorandWalletType {
    return getRememberedAlgorandWallet(network)?.walletType || 'pera';
}

function getOrderedWalletOptions(network: AlgorandNetwork): WalletOption[] {
    return [...WALLET_OPTIONS].sort((leftWallet, rightWallet) => {
        const leftRemembered = getRememberedAlgorandWallet(network, leftWallet.id) ? 0 : 1;
        const rightRemembered = getRememberedAlgorandWallet(network, rightWallet.id) ? 0 : 1;

        return leftRemembered - rightRemembered;
    });
}

function rememberConnectedWallet(
    props: AlgorandCheckoutOptions,
    address: string,
    network: AlgorandNetwork,
    walletType: AlgorandWalletType,
    lastAssetKey?: string,
    wasSuccessfulPayment?: boolean
) {
    if (props.rememberWallet === false) {
        return;
    }

    const timestamp = new Date().toISOString();

    rememberWallet({
        chain: 'algorand',
        network,
        walletType,
        address,
        lastConnectedAt: timestamp,
        lastSuccessfulPaymentAt: wasSuccessfulPayment ? timestamp : undefined,
        lastAssetKey
    });
}

function formatAddress(address: string): string {
    return `${address.slice(0, 6)}...${address.slice(-6)}`;
}

export default AlgorandPaymentAdapter;
