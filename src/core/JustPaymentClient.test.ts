import { InitOptions, JustPaymentClient, JustPaymentRenderer } from './JustPaymentClient';
import { vi } from 'vitest';

function createRenderer() {
    const calls: Array<{ options: InitOptions; isOpen: boolean }> = [];
    let closeFromRender: (() => void) | null = null;

    const renderer: JustPaymentRenderer = {
        render: (options, isOpen, onClose) => {
            calls.push({ options, isOpen });
            closeFromRender = onClose;
        },
        destroy: vi.fn()
    };

    return { calls, renderer, getClose: () => closeFromRender };
}

test('drives payment popup state without depending on React', () => {
    const { calls, renderer, getClose } = createRenderer();
    const client = new JustPaymentClient(renderer);
    const options: InitOptions = {
        merchantWalletAddress: 'MERCHANT',
        receipt: { invoice: 'INV-1001' }
    };

    client.init(options);
    expect(calls[calls.length - 1]).toEqual({ options, isOpen: true });

    getClose()?.();
    expect(calls[calls.length - 1]).toEqual({ options, isOpen: false });

    client.open();
    expect(calls[calls.length - 1]).toEqual({ options, isOpen: true });
});

test('can reconfigure merchant options without remounting product logic', () => {
    const { calls, renderer } = createRenderer();
    const client = new JustPaymentClient(renderer);

    client.init({ merchantWalletAddress: 'FIRST' });
    client.configure({ merchantWalletAddress: 'SECOND', rememberWallet: false });

    expect(calls[calls.length - 1]).toEqual({
        options: { merchantWalletAddress: 'SECOND', rememberWallet: false },
        isOpen: true
    });
});


test('whole, section and individual-field setup produce equivalent configuration and support fluent use', () => {
    const whole = createRenderer(); const section = createRenderer(); const fields = createRenderer();
    const polygon = { merchantWalletAddress: 'RECEIVER', network: 'amoy' as const, assets: [] };
    const complete = { polygon, theme: { preset: 'light' as const }, rememberWallet: false };
    new JustPaymentClient(whole.renderer).configure(complete).open();
    new JustPaymentClient(section.renderer).configureSection('polygon', polygon)
        .configureSection('theme', { preset: 'light' }).setConfigurationField('rememberWallet', false).open();
    new JustPaymentClient(fields.renderer).setConfigurationField('polygon', 'merchantWalletAddress', 'RECEIVER')
        .setConfigurationField('polygon', 'network', 'amoy').setConfigurationField('polygon', 'assets', [])
        .setConfigurationField('theme', 'preset', 'light').setConfigurationField('rememberWallet', false).open();
    expect(whole.calls.at(-1)).toEqual(section.calls.at(-1));
    expect(whole.calls.at(-1)).toEqual(fields.calls.at(-1));
    expect(whole.calls.at(-1)?.options.merchantWalletAddress).toBe('');
});

test('section merges preserve siblings and live integrations, replace arrays and do not mutate prior containers', () => {
    const { calls, renderer } = createRenderer(); const client = new JustPaymentClient(renderer);
    const provider = { request: vi.fn(), connection: undefined as unknown }; provider.connection = provider;
    const complete = vi.fn();
    const original: InitOptions = { merchantWalletAddress: '', receipt: { invoice: 'FIRST' }, onPaymentComplete: complete,
        branding: { merchantName: 'Shop', logoUrl: '/logo.svg' },
        polygon: { merchantWalletAddress: 'RECEIVER', network: 'amoy', assets: [], wallets: ['metamask', 'rabby'], walletProvider: provider } };
    client.init(original).configureSection('branding', { merchantName: 'New shop' })
        .configureSection('polygon', { wallets: ['coinbase'] });
    const updated = calls.at(-1)!.options;
    expect(updated.branding).toEqual({ merchantName: 'New shop', logoUrl: '/logo.svg' });
    expect(updated.polygon).toMatchObject({ merchantWalletAddress: 'RECEIVER', network: 'amoy', wallets: ['coinbase'] });
    expect(updated.polygon!.walletProvider).toBe(provider);
    expect(updated.onPaymentComplete).toBe(complete);
    expect(updated.receipt).toBe(original.receipt);
    expect(original.branding!.merchantName).toBe('Shop');
    expect(original.polygon!.wallets).toEqual(['metamask', 'rabby']);
});

test('configure replaces everything; field updates can clear optional settings without opening checkout', () => {
    const { calls, renderer } = createRenderer(); const client = new JustPaymentClient(renderer);
    client.configureSection('theme', { preset: 'dark', primaryColor: '#123456' });
    expect(calls.at(-1)?.isOpen).toBe(false);
    client.setConfigurationField('theme', 'primaryColor', undefined);
    expect(calls.at(-1)?.options.theme).toEqual({ preset: 'dark', primaryColor: undefined });
    client.setConfigurationField('theme', undefined);
    expect(calls.at(-1)?.options.theme).toBeUndefined();
    client.configure({ merchantWalletAddress: 'NEW' });
    expect(calls.at(-1)?.options).toEqual({ merchantWalletAddress: 'NEW' });
    client.configureSection('branding', { merchantName: 'Temporary' }).configure();
    expect(calls.at(-1)).toEqual({ options: { merchantWalletAddress: '' }, isOpen: false });
    expect(client.init()).toBe(client);
    expect(calls.at(-1)?.isOpen).toBe(true);
});

test('prototype-related update keys are rejected without changing configuration', () => {
    const { calls, renderer } = createRenderer(); const client = new JustPaymentClient(renderer);
    client.configure({ merchantWalletAddress: 'UNCHANGED' });
    const count = calls.length;
    const rootSetter = client.setConfigurationField.bind(client) as (field: string, value: unknown) => unknown;
    expect(() => rootSetter('__proto__', { polluted: true })).toThrow('Unsafe configuration field');
    expect(() => client.configureSection('theme', JSON.parse('{"constructor":{"polluted":true}}'))).toThrow('Unsafe configuration field');
    const nestedSetter = client.setConfigurationField.bind(client) as (section: string, field: string, value: unknown) => unknown;
    expect(() => nestedSetter('theme', '__proto__', { polluted: true })).toThrow('Unsafe configuration field');
    expect(() => client.configure(JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow('Unsafe configuration field');
    expect(calls).toHaveLength(count);
    expect(calls.at(-1)?.options.merchantWalletAddress).toBe('UNCHANGED');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
});

test('configuration setters retain section and value type safety', () => {
    const { renderer } = createRenderer(); const client = new JustPaymentClient(renderer);
    // TypeScript checks these examples; invalid calls are deliberately never executed.
    if (false) {
        // @ts-expect-error assets is an array field, not an object section
        client.configureSection('assets', {});
        // @ts-expect-error callbacks cannot be merged as sections
        client.configureSection('onPaymentComplete', {});
        // @ts-expect-error a network from another chain is invalid
        client.setConfigurationField('polygon', 'network', 'devnet');
        // @ts-expect-error theme fields have their declared value types
        client.configureSection('theme', { corners: 'triangle' });
        // @ts-expect-error boolean root fields cannot take strings
        client.setConfigurationField('rememberWallet', 'yes');
    }
});
