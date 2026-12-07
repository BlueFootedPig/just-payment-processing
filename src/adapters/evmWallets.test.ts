import { afterEach, expect, test, vi } from 'vitest';
import { getEvmWalletProvider } from './evmWallets';

const listeners: EventListener[] = [];
afterEach(() => {
    listeners.forEach(listener => window.removeEventListener('eip6963:requestProvider', listener));
    listeners.length = 0;
    delete (window as any).ethereum;
    vi.useRealTimers();
});
function announce(rdns: string, provider: object) {
    const listener = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', { detail: { info: { rdns }, provider } }));
    listeners.push(listener);
    window.addEventListener('eip6963:requestProvider', listener);
}

test.each([['coinbase', 'com.coinbase.wallet'], ['rabby', 'io.rabby'], ['metamask', 'io.metamask']] as const)(
    'selects %s without connecting any other installed provider', async (wallet, rdns) => {
        vi.useFakeTimers();
        const correct = { request: vi.fn() };
        const other = { request: vi.fn(), isMetaMask: true };
        (window as any).ethereum = other;
        announce(rdns, correct);
        const pending = getEvmWalletProvider(wallet);
        await vi.advanceTimersByTimeAsync(300);
        expect(await pending).toBe(correct);
        expect(correct.request).not.toHaveBeenCalled();
        expect(other.request).not.toHaveBeenCalled();
    }
);
test('does not silently fall back from Coinbase to MetaMask', async () => {
    (window as any).ethereum = { isMetaMask: true, request: vi.fn() };
    await expect(getEvmWalletProvider('coinbase')).rejects.toThrow('Coinbase Wallet was not found');
});
test('legacy MetaMask detection excludes Rabby providers claiming isMetaMask', async () => {
    (window as any).ethereum = { isMetaMask: true, isRabby: true, request: vi.fn() };
    await expect(getEvmWalletProvider('metamask')).rejects.toThrow('MetaMask was not found');
});
test('conflicting identity announcements stop instead of choosing an arbitrary wallet', async () => {
    announce('io.rabby', { request: vi.fn() });
    announce('io.rabby', { request: vi.fn() });
    await expect(getEvmWalletProvider('rabby')).rejects.toThrow('Multiple providers');
});
