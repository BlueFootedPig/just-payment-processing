import { PaymentChainCheckoutRegistry } from '../Components/PaymentPopup/PaymentChainCheckoutRegistry';
import { AlgorandPaymentChain } from './algorand/AlgorandPaymentChain';
import AlgorandChainCheckout from './algorand/AlgorandChainCheckout';
import { SolanaPaymentChain } from './solana/SolanaPaymentChain';
import SolanaChainCheckout from './solana/SolanaChainCheckout';
import { PolygonPaymentChain } from './polygon/PolygonPaymentChain';
import PolygonChainCheckout from './polygon/PolygonChainCheckout';
import { EthereumPaymentChain } from './ethereum/EthereumPaymentChain';
import EthereumChainCheckout from './ethereum/EthereumChainCheckout';
import type { PaymentChain } from '../types/payment';
import { browserAlgorandWalletPreferences } from '../adapters/browserWalletPreferences';

/** The single composition point for built-in blockchains. Every client gets its own registry. */
export function createPaymentChainCheckoutRegistry(): PaymentChainCheckoutRegistry {
    return new PaymentChainCheckoutRegistry()
        .registerPaymentChain(new AlgorandPaymentChain(browserAlgorandWalletPreferences), AlgorandChainCheckout)
        .registerPaymentChain(new SolanaPaymentChain(), SolanaChainCheckout)
        .registerPaymentChain(new PolygonPaymentChain(), PolygonChainCheckout)
        .registerPaymentChain(new EthereumPaymentChain(), EthereumChainCheckout);
}

/** Two inputs, test networks only. Advanced checkout configuration remains explicit. */
export function createTestCheckoutConfiguration(receiverAddress: string, chain: PaymentChain) {
    return createPaymentChainCheckoutRegistry().createTestCheckoutConfiguration(receiverAddress, chain);
}
