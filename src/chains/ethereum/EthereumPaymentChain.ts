import type { InitOptions } from '../../core/JustPaymentClient';
import type { EthereumCheckoutConfig, EthereumPaymentAsset } from '../../types/payment';
import { resolveEthereumAssets } from '../../utils/ethereumPayment';
import { EvmPaymentChain } from '../evm/EvmPaymentChain';

export class EthereumPaymentChain extends EvmPaymentChain<EthereumPaymentAsset, EthereumCheckoutConfig> {
    readonly chainId = 'ethereum' as const;
    readonly displayName = 'Ethereum';

    getTransactionExplorerUrl(network: string, transactionId: string): string | undefined {
        const origin = network === 'mainnet' ? 'https://etherscan.io' : network === 'sepolia' ? 'https://sepolia.etherscan.io' : undefined;
        return origin && `${origin}/tx/${encodeURIComponent(transactionId)}`;
    }

    protected getChainConfiguration(checkout: InitOptions): EthereumCheckoutConfig | undefined { return checkout.ethereum; }
    protected resolveConfiguredContracts(configuration: EthereumCheckoutConfig): EthereumPaymentAsset[] {
        return resolveEthereumAssets(configuration.assets, configuration.network || 'mainnet');
    }
    protected getNetworkLabel(network: string): string { return network === 'mainnet' ? 'Mainnet' : 'Sepolia'; }
    captureChainConfiguration(checkout: InitOptions): Partial<InitOptions> {
        return { ethereum: checkout.ethereum && this.copyEvmChainConfiguration(checkout.ethereum) };
    }
}
