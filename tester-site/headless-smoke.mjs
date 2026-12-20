import assert from 'node:assert/strict';
import { JustPaymentClient, PolygonPaymentChain, PaymentChainRegistry } from 'just-payment-processing/core';
assert.equal(typeof window, 'undefined');
const chain = new PolygonPaymentChain();
const registry = new PaymentChainRegistry().registerPaymentChain(chain);
let rendered;
new JustPaymentClient({ render(options, open) { rendered = { options, open }; } })
    .configure(chain.createTestCheckoutConfiguration('0x' + '1'.repeat(40)))
    .configureSection('theme', { preset: 'leather' }).open();
assert.equal(rendered.open, true);
assert.equal(rendered.options.polygon.network, 'amoy');
assert.equal(registry.getConfiguredPaymentRoutes(rendered.options).length, 1);
console.log('Installed RC core works without React rendering or browser globals.');
