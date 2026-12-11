import algosdk from "algosdk";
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
import { createAlgorandPaymentResult } from '../../utils/paymentResult';
import { createDefaultReceipt, encodeReceiptNote, serializeReceipt } from '../../utils/receipt';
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
            <PaymentPopupInner {...props} initialNetwork={initialNetwork} walletManager={walletManager} />
        </WalletProvider>
    );
}

function PaymentPopupInner(props: AlgorandPaymentAdapterProps & { initialNetwork: AlgorandNetwork; walletManager: WalletManager }) {
    const { activeNetwork, setActiveNetwork } = useNetwork();
    const { wallets, activeWallet, activeAddress } = useWallet();
    const [selectedNetwork, setSelectedNetwork] = React.useState<AlgorandNetwork>(props.initialNetwork);
    const [selectedAssetKey, setSelectedAssetKey] = React.useState(() => getResolvedAssets(props, props.initialNetwork)[0]?.key || '');
    const [selectedWalletType, setSelectedWalletType] = React.useState<AlgorandWalletType>(() => props.walletType);
    const [status, setStatus] = React.useState('');
    const [isSuccess, setIsSuccess] = React.useState(false);
    const [isProcessing, setIsProcessing] = React.useState(false);
    const [hasError, setHasError] = React.useState(false);
    const paymentInFlight = React.useRef(false);
    const unresolved = React.useRef(false);
    const isDonation = props.mode === 'donation';
    const [donationAmount, setDonationAmount] = React.useState(String(props.donationDefaultAmount ?? '5.00'));
    const [donationAcknowledged, setDonationAcknowledged] = React.useState(false);

    React.useEffect(() => {
        if (paymentInFlight.current || unresolved.current || isSuccess) return;
        setDonationAcknowledged(false);
        setDonationAmount(String(props.donationDefaultAmount ?? '5.00'));
        if (!paymentInFlight.current) {
            setIsSuccess(false);
            setStatus('');
            setHasError(false);
        }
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
            setActiveNetwork(selectedNetwork).catch((error) => {
                setStatus('Could not switch Algorand network.');
                setIsSuccess(false);
            });
        }
    }, [activeNetwork, selectedNetwork, setActiveNetwork]);

    const networkConfig = getAlgorandConfig(selectedNetwork);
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
    const selectedWallet = wallets.find(wallet => wallet.id === selectedWalletType);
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
        setIsSuccess(false);
    };

    const handleAssetChange = (value: string) => {
        setSelectedAssetKey(value);
        setDonationAcknowledged(false);
        setStatus('');
        setIsSuccess(false);
    };

    const handleWalletChange = (value: string) => {
        setSelectedWalletType(value as AlgorandWalletType);
        setDonationAcknowledged(false);
        setStatus('');
        setIsSuccess(false);
    };

    const handleApproveClick = async () => {
        if (paymentInFlight.current || unresolved.current || isSuccess) return;
        setHasError(false);
        if (isDonation && (!donationAcknowledged || !donationAmountIsValid || isSuccess)) {
            setStatus('Enter a valid donation amount and acknowledge the donation terms to continue.');
            return;
        }
        if (!selectedAsset) {
            setHasError(true);
            setStatus('No supported Algorand assets are available.');
            return;
        }

        if (!algosdk.isValidAddress(props.merchantWalletAddress)) {
            setHasError(true);
            setStatus('Merchant wallet address is invalid.');
            return;
        }

        if (!selectedWallet) {
            setHasError(true);
            setStatus(`${selectedWalletLabel} is not available in this browser.`);
            return;
        }

        setStatus('');
        setIsSuccess(false);
        setIsProcessing(true);
        paymentInFlight.current = true;
        let stage: 'connection' | 'preparing' | 'signing' | 'submitting' | 'confirming' = 'connection';

        try {
            const signingWallet = props.walletManager.getWallet(selectedWallet.walletKey);
            if (!signingWallet) throw new Error('Selected wallet is not available.');
            setStatus(`Restoring ${selectedWallet.metadata.name} connection...`);
            try {
                // Persisted account state alone does not initialize Pera's transport.
                // Resume the live adapter before trusting its connected address.
                await signingWallet.resumeSession();
            } catch {
                // A stale session requires fresh wallet approval, not a payment retry.
            }
            let payerAddress = signingWallet.activeAccount?.address || null;

            if (!payerAddress) {
                setStatus(`Connect ${selectedWallet.metadata.name} to continue to payment approval...`);
                const accounts = await selectedWallet.connect();
                payerAddress = accounts[0]?.address || null;

                if (!payerAddress) {
                    setStatus('No wallet account was selected. Connect a wallet to continue.');
                    setIsProcessing(false);
                    return;
                }

                rememberConnectedWallet(props, payerAddress, selectedNetwork, selectedWalletType);
            }

            if (!algosdk.isValidAddress(payerAddress)) {
                setHasError(true);
                setStatus('Connected wallet address is invalid.');
                setIsProcessing(false);
                return;
            }
            selectedWallet.setActive();

            stage = 'preparing';
            setStatus('Wallet connected. Preparing your payment...');

            const algodClient = new algosdk.Algodv2(
                networkConfig.algodToken,
                networkConfig.algodServer,
                networkConfig.algodPort
            );
            const suggestedParams = await algodClient.getTransactionParams().do();
            if (suggestedParams.genesisID !== `${selectedNetwork}-v1.0`) throw new Error('Algorand node is on the wrong network.');
            const amount = toAtomicUnits(selectedAsset.amount, selectedAsset.decimals);
            const receipt = getReceipt(props, selectedAsset, donationAcknowledged);
            const receiptNote = encodeReceiptNote(receipt);
            const serializedReceipt = serializeReceipt(receipt);
            const txn = createTransferTransaction(props, suggestedParams, selectedAsset, payerAddress, amount, receiptNote);
            const expectedId = txn.txID();
            setStatus('Approve the payment in your wallet...');
            stage = 'signing';
            // The React hook's signer captures the active wallet from the render
            // before connect(). The manager resolves the newly active wallet now.
            const signedTransactions = await props.walletManager.signTransactions([txn], [0]);
            const signedTransactionBytes = signedTransactions.filter(Boolean) as Uint8Array[];

            if (!signedTransactionBytes.length) {
                setHasError(true);
                setStatus('The wallet did not sign the payment transaction.');
                setIsProcessing(false);
                return;
            }
            if (signedTransactionBytes.length !== 1 || algosdk.decodeSignedTransaction(signedTransactionBytes[0]).txn.txID() !== expectedId) {
                throw new Error('Wallet signed a different transaction. No payment was submitted.');
            }

            setStatus(`Submitting to ${networkConfig.label}...`);
            stage = 'submitting';

            const response = await algodClient.sendRawTransaction(signedTransactionBytes).do();
            const txId = response.txid;
            if (txId !== expectedId) throw new Error('Submission returned an unexpected transaction ID.');

            stage = 'confirming';
            await algosdk.waitForConfirmation(algodClient, txId, 4);

            setStatus(`${isDonation ? 'Donation' : 'Payment'} successful. TxID: ${txId}`);
            setIsSuccess(true);
            setIsProcessing(false);
            rememberConnectedWallet(props, payerAddress, selectedNetwork, selectedWalletType, selectedAsset.key, true);
            try {
                props.onPaymentComplete?.(createAlgorandPaymentResult(txId, selectedNetwork, selectedAsset, serializedReceipt));
            } catch {
                setStatus(`Payment confirmed. Merchant notification failed. Keep transaction ${txId}.`);
            }
        } catch (error) {
            unresolved.current = stage === 'submitting' || stage === 'confirming';
            setHasError(stage !== 'connection');
            setStatus(unresolved.current ? 'Submission or confirmation is unresolved. Check the wallet transaction before starting another payment.' : stage === 'connection'
                ? 'Wallet connection was not completed. Please connect your wallet to continue.'
                : getPaymentError(error));
            setIsSuccess(false);
        } finally {
            paymentInFlight.current = false;
            setIsProcessing(unresolved.current);
        }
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
        busy: isProcessing, success: isSuccess, error: hasError, status, onPay: handleApproveClick,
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

function createTransferTransaction(
    props: AlgorandCheckoutOptions,
    suggestedParams: algosdk.SuggestedParams,
    selectedAsset: ResolvedPaymentAsset,
    payerAddress: string,
    amount: number,
    note: Uint8Array
) {
    if (selectedAsset.assetId === 0) {
        return algosdk.makePaymentTxnWithSuggestedParamsFromObject({
            sender: payerAddress,
            receiver: props.merchantWalletAddress,
            amount,
            note,
            suggestedParams
        });
    }

    return algosdk.makeAssetTransferTxnWithSuggestedParamsFromObject({
        sender: payerAddress,
        receiver: props.merchantWalletAddress,
        assetIndex: selectedAsset.assetId,
        amount,
        note,
        suggestedParams
    });
}

function getPaymentError(error: unknown): string {
    const message = error instanceof Error ? error.message : String(error);

    if (message.includes('Cannot read properties') || message.includes('Network request failed')) {
        return 'Payment failed. Could not reach the Algorand node.';
    }

    if (message.includes('overspend') || message.includes('balance')) {
        return 'Payment failed. The connected wallet may not have enough balance or may not be opted in.';
    }

    if (message.includes('Receipt note')) {
        return message;
    }

    return 'Payment failed or was cancelled.';
}

function formatAddress(address: string): string {
    return `${address.slice(0, 6)}...${address.slice(-6)}`;
}

export default AlgorandPaymentAdapter;
