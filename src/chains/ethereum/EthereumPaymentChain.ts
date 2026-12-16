import { EthereumPaymentService } from './EthereumPaymentService';
import type { EvmWalletType } from '../../types/payment';
import type { InitOptions } from '../../core/JustPaymentClient';
import type { EthereumCheckoutConfig, EthereumPaymentAsset } from '../../types/payment';
import { resolveEthereumAssets } from '../../utils/ethereumPayment';
import { EvmPaymentChain } from '../evm/EvmPaymentChain';
import { createEthereumStablecoinPayment } from '../../config/ethereum';
import { isEvmAddress } from '../../utils/evmPayment';

export class EthereumPaymentChain extends EvmPaymentChain<EthereumPaymentAsset, EthereumCheckoutConfig> {
    createPaymentLifecycle(configuration: EthereumCheckoutConfig, wallet: EvmWalletType = 'metamask') {
        return new EthereumPaymentService(configuration, wallet);
    }
    readonly chainId = 'ethereum' as const;
    readonly displayName = 'Ethereum';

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
