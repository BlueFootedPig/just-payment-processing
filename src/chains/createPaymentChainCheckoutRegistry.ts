import { PaymentChainCheckoutRegistry } from '../Components/PaymentPopup/PaymentChainCheckoutRegistry';
import { AlgorandPaymentChain } from './algorand/AlgorandPaymentChain';
import AlgorandChainCheckout from './algorand/AlgorandChainCheckout';
import { SolanaPaymentChain } from './solana/SolanaPaymentChain';
import SolanaChainCheckout from './solana/SolanaChainCheckout';
import { PolygonPaymentChain } from './polygon/PolygonPaymentChain';
import PolygonChainCheckout from './polygon/PolygonChainCheckout';
import { EthereumPaymentChain } from './ethereum/EthereumPaymentChain';
import EthereumChainCheckout from './ethereum/EthereumChainCheckout';

/** The single composition point for built-in blockchains. Every client gets its own registry. */
export function createPaymentChainCheckoutRegistry(): PaymentChainCheckoutRegistry {
    return new PaymentChainCheckoutRegistry()
        .registerPaymentChain(new AlgorandPaymentChain(), AlgorandChainCheckout)
        .registerPaymentChain(new SolanaPaymentChain(), SolanaChainCheckout)
        .registerPaymentChain(new PolygonPaymentChain(), PolygonChainCheckout)
        .registerPaymentChain(new EthereumPaymentChain(), EthereumChainCheckout);
}
