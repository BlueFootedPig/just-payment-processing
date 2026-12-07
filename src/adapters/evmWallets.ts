import { EvmWalletProvider, EvmWalletType } from '../types/payment';

export const EVM_WALLETS: Record<EvmWalletType, { label: string; rdns?: string }> = {
    metamask: { label: 'MetaMask', rdns: 'io.metamask' },
    coinbase: { label: 'Coinbase Wallet', rdns: 'com.coinbase.wallet' },
    rabby: { label: 'Rabby', rdns: 'io.rabby' },
    injected: { label: 'Other EVM wallet' }
};

type Injected = EvmWalletProvider & {
    isMetaMask?: boolean; isCoinbaseWallet?: boolean; isRabby?: boolean; providers?: Injected[];
};

/** Discover only on Pay. Wallet metadata is a claim, never payment authorization. */
export async function getEvmWalletProvider(wallet: EvmWalletType): Promise<EvmWalletProvider> {
    if (typeof window === 'undefined') throw new Error('Wallet connection requires a browser.');
    const info = EVM_WALLETS[wallet];
    if (!info) throw new Error('Unsupported wallet.');
    if (info.rdns) {
        const found = await new Promise<EvmWalletProvider | undefined>((resolve, reject) => {
            const matches = new Set<EvmWalletProvider>();
            const announce = (event: Event) => {
                const detail = (event as CustomEvent).detail;
                if (detail?.info?.rdns === info.rdns && typeof detail?.provider?.request === 'function') {
                    matches.add(detail.provider);
                }
            };
            window.addEventListener('eip6963:announceProvider', announce);
            window.dispatchEvent(new Event('eip6963:requestProvider'));
            setTimeout(() => {
                window.removeEventListener('eip6963:announceProvider', announce);
                // Never choose an arbitrary provider when identities conflict.
                if (matches.size > 1) reject(new Error(`Multiple providers claim to be ${info.label}. Disable the conflicting extension before paying.`));
                else resolve([...matches][0]);
            }, 300);
        });
        if (found) return found;
    }
    const injected = (window as Window & { ethereum?: Injected }).ethereum;
    const providers = injected?.providers || (injected ? [injected] : []);
    const candidates = providers.filter(provider => typeof provider.request === 'function' && (
        wallet === 'injected' ||
        (wallet === 'coinbase' && provider.isCoinbaseWallet) ||
        (wallet === 'rabby' && provider.isRabby) ||
        (wallet === 'metamask' && provider.isMetaMask && !provider.isRabby && !provider.isCoinbaseWallet)
    ));
    if (candidates.length !== 1) throw new Error(`${info.label} was not found uniquely. Enable that wallet's extension or open checkout in its wallet browser.`);
    return candidates[0];
}
