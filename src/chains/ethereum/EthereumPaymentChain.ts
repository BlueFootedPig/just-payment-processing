import { EthereumPaymentService } from './EthereumPaymentService';
import type { EvmWalletType } from '../../types/payment';
import type { InitOptions } from '../../core/JustPaymentClient';
import type { EthereumCheckoutConfig, EthereumPaymentAsset } from '../../types/payment';
import { resolveEthereumAssets } from '../../utils/ethereumPayment';
import { EvmPaymentChain } from '../evm/EvmPaymentChain';
import { createEthereumStablecoinPayment } from '../../config/ethereum';
import { isEvmAddress } from '../../utils/evmPayment';
import { ETHEREUM_STABLECOINS } from './ethereumConfiguration';
import { selectAcceptedStablecoins, AcceptedPayment, ReceivingWallet, PaymentEnvironment } from '../../core/AcceptedPayments';

export class EthereumPaymentChain extends EvmPaymentChain<EthereumPaymentAsset, EthereumCheckoutConfig> {
    createPaymentLifecycle(configuration: EthereumCheckoutConfig, wallet: EvmWalletType = 'metamask') {
        return new EthereumPaymentService(configuration, wallet);
    }
    readonly chainId = 'ethereum' as const;
    readonly displayName = 'Ethereum';

    configureAcceptedPayments(payments: readonly AcceptedPayment[], wallet: ReceivingWallet, environment: PaymentEnvironment): Partial<InitOptions> {
        if (!isEvmAddress(wallet.address)) throw new Error('Enter a valid Ethereum receiving address.');
        const network = environment === 'testnet' ? 'sepolia' : 'mainnet';
        const catalog = Object.entries(ETHEREUM_STABLECOINS).flatMap(([symbol, token]) => {
            const contract = token.contracts[network];
            return contract ? [{ ...token, symbol, contract, issuerSupported: true, defaultForPeg: true }] : [];
        });
        return { ethereum: { merchantWalletAddress: wallet.address, network,
            assets: selectAcceptedStablecoins(catalog, payments).map(({ token, amount }) => ({
                symbol: token.symbol, name: token.name, contract: token.contract, decimals: token.decimals, amount })) } };
    }

    createTestCheckoutConfiguration(receiverAddress: string): InitOptions {
        if (!isEvmAddress(receiverAddress)) throw new Error('Enter a valid Ethereum receiving address.');
        return { merchantWalletAddress: '', ethereum: { merchantWalletAddress: receiverAddress, network: 'sepolia',
            assets: [createEthereumStablecoinPayment('USDC', '1.00', 'sepolia')] } };
    }

    getTransactionExplorerUrl(network: string, transactionId: string): string | undefined {
        const origin = network === 'mainnet' ? 'https://etherscan.io' : network === 'sepolia' ? 'https://sepolia.etherscan.io' : undefined;
        return origin && `${origin}/tx/${encodeURIComponent(transactionId)}`;
    }

    protected getChainConfiguration(checkout: InitOptions): EthereumCheckoutConfig | undefined { return checkout.ethereum; }
    protected resolveConfiguredContracts(configuration: EthereumCheckoutConfig): EthereumPaymentAsset[] {
        return resolveEthereumAssets(configuration.assets || [], configuration.network || 'mainnet');
    }
    protected getNetworkLabel(network: string): string { return network === 'mainnet' ? 'Mainnet' : 'Sepolia'; }
    captureChainConfiguration(checkout: InitOptions): Partial<InitOptions> {
        return { ethereum: checkout.ethereum && this.copyEvmChainConfiguration(checkout.ethereum) };
    }
}
