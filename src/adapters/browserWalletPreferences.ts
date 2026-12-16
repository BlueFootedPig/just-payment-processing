import type { AlgorandWalletPreferences } from '../core/payments/AlgorandWalletPreferences';
import { getPreferredAlgorandNetwork, getRememberedAlgorandWallet } from '../utils/walletMemory';

export const browserAlgorandWalletPreferences: AlgorandWalletPreferences = {
    getPreferredNetwork: getPreferredAlgorandNetwork,
    findRememberedWallet: getRememberedAlgorandWallet
};
