import type { AlgorandNetwork, AlgorandWalletType } from '../../types/payment';

/** Public preferences are hints, never wallet authorization. */
export interface AlgorandWalletPreferences {
    getPreferredNetwork(fallback: AlgorandNetwork): AlgorandNetwork;
    findRememberedWallet(network: AlgorandNetwork): { walletType: AlgorandWalletType } | undefined;
}
export const emptyAlgorandWalletPreferences: AlgorandWalletPreferences = {
    getPreferredNetwork: fallback => fallback,
    findRememberedWallet: () => undefined
};
