# Just Payment

## Simple payment configuration

Specify payment alternatives and receiving wallets. Each chain module supplies
its issuer-supported token identifiers, precision and network defaults:

```ts
JustPayment.init({
  payments: [{ peg: 'USD', amount: '50.00' }, { peg: 'EUR', amount: '70.00' }],
  wallets: [
    { chain: 'algorand', address: algorandReceivingAddress },
    { chain: 'solana', address: solanaReceivingAddress }
  ]
});
```

This uses mainnet. Add `environment: 'testnet'` for testing. React `PaymentPopup`
accepts the same fields without a placeholder merchant address. Choose a specific
asset with `{ asset: 'USDC', amount: '50' }`, or restrict a peg using `include` /
`exclude`. Amounts are merchant-defined alternatives, not automatic FX conversions.
Defaults require current issuer support; bridged or deprecated versions are not
inferred. [Supported assets, issuer policy and custom-token examples](docs/ACCEPTED_PAYMENTS.md).

## Languages

Checkout, the transfer demo and the appearance preview support English, Spanish,
Brazilian Portuguese, German, Simplified Chinese, Japanese and Korean. Omit
`locale` to detect the browser's ordered language preferences, with English as
the fallback. English covers `en-NG` too. Customers can change language in the
checkout without restarting a payment. No location lookup or tracking is used.

```tsx
// Automatic browser detection:
<PaymentPopup {...paymentOptions} isOpen={open} onClose={close} />
// Optional initial language; customers can still change it:
<PaymentPopup {...paymentOptions} locale="ja" isOpen={open} onClose={close} />
// Equivalent configuration API:
JustPayment.setConfigurationField('locale', 'pt-BR');
```

Supported locale identifiers: `en`, `es`, `pt-BR`, `de`, `zh-Hans`, `ja`, `ko`.
Language, currency peg and accepted assets are independent settings. Amounts
are formatted for display without floating-point conversion; decimal-comma input
is normalized to the exact canonical amount. Input fields do not accept thousands
grouping. Receipts and transaction payloads retain their original values.
Merchant names, receipt contents, wallet/network names, addresses and token symbols
are not automatically translated. External wallet dialogs control their own
language; unknown provider diagnostics remain visible with a translated label.
Translations should receive native-speaker review during testing.

Custom React interfaces can import `PaymentLocalizationProvider`,
`PaymentLanguageSelector` and `usePaymentLocalization` from
`just-payment-processing/react`. Framework-neutral code can import
`PAYMENT_LANGUAGES` and `resolvePaymentLocale` from `just-payment-processing/core`.
The frozen `/rc/` tester remains tied to its published candidate until a new
candidate is explicitly packaged; main-branch UI changes do not replace RC bytes.

## Release candidate: wallet testers start here

**[Open the testnet-only RC website](https://just-payment-processing.pages.dev/rc/)** ·
[Tester instructions](TESTER_GUIDE.md) · [Known limitations](RELEASE_NOTES.md) ·
[Download RC 2.0.0-rc.1](https://github.com/BlueFootedPig/just-payment-processing/releases/tag/v2.0.0-rc.1)

This tester website installs the frozen release package. Wallet combinations are
awaiting real-world verification; use test tokens only. No private keys or seed
phrases are requested. [Report a wallet result](https://github.com/BlueFootedPig/just-payment-processing/issues/new?template=wallet-test.yml).


Just Payment facilitates direct wallet payments for businesses of any size. Customers pay directly from existing wallets on Algorand, Solana, Polygon, or Ethereum. Every confirmed payment returns a transaction reference and receipt; Algorand/Solana can also carry a public receipt reference on-chain.

Created by **bluefootedpig** · [MIT license](LICENSE) · [Older v0.1.0 archive](https://github.com/BlueFootedPig/just-payment-processing/releases/tag/v0.1.0) · **[Donate to support development](DONATE.md)**

Donation wallet (Algorand): `VJVQKGORMMHVVA2W3OEODQTRNY6YQ73MRZYUYJVT3YHO3C6VVJK7YHQLBM`. MainNet USDC donations are pending recipient opt-in; see the donation guide before sending tokens. Try the [published transfer demo](https://just-payment-processing.pages.dev/).

Think of it as the digital version of paying from your wallet and keeping the sales receipt: the customer approves a payment in their own wallet, the merchant receives the funds, and the checkout returns a transaction reference linked to the sale. Algorand and Solana also support public note/memo references; EVM receipts remain in the checkout result. Customers and merchants can later use the transaction ID to inspect the payment and its receipt.

The module connects an existing wallet; it does not create wallets or hold funds or private keys. The merchant supplies the receiving address, accepted assets, prices, and receipt. The customer's wallet signs the transfer.

## Quick start: two parameters to test

From a clone of this repository:

```sh
npm ci
npm start -- --port 3000
```

Open `http://localhost:3000/` for the minimal transfer page. It starts in Testnets; Live networks is an explicit choice and transfers real funds. Choose a blockchain, destination, and USDC amount. Your sending wallet connects in checkout.
For the two-parameter API, install the current source into your app (Node 22+):

```sh
npm install "git+https://github.com/BlueFootedPig/just-payment-processing.git#main"
```

```js
import { JustPayment } from 'just-payment-processing';
import 'just-payment-processing/style.css';

// Call from a button click. Only a receiving address and chain are required.
JustPayment.openTestCheckout('YOUR_RECEIVING_ADDRESS', 'polygon');
```

| Chain parameter | Default test network | Default payment |
| --- | --- | --- |
| `algorand` | TestNet | 1.00 test USDC |
| `solana` | Devnet | 1.00 test USDC |
| `polygon` | Amoy | 1.00 test USDC |
| `ethereum` | Sepolia | 1.00 test USDC |

Defaults include the public RPC, supported wallets, token identifier/decimals,
and a unique test invoice. Each chain owns these defaults. This API always uses
test networks; it never defaults to Mainnet or sends without wallet approval.
It configures a test payment, but does not create or fund wallets: the payer
needs test USDC and fee currency (ALGO/SOL/POL/ETH). Use separate payer and
receiver accounts; Algorand receivers need TestNet USDC opt-in.

React apps can spread `createTestCheckoutConfiguration(address, chain)` into
`PaymentPopup`, alongside their usual `isOpen`/`onClose` UI state. For real
payments or multiple chains, use `JustPayment.init(options)` with explicit
networks, receiving addresses, assets and prices. Branding, receipts, callbacks,
RPCs and wallet preferences remain configurable. Pin a tested commit for a
repeatable installation; the example follows main for initial evaluation.
The repository is the current source; the v0.1.0 archive is an older API.

Architecture, SOLID boundaries and domain naming conventions are described in
[the design guide](docs/ARCHITECTURE.md).

## Configure all at once, by section, or by field

All three forms use the same checkout settings. Only `init` opens immediately;
`configure` and the setters preserve the current open/closed state. Methods
return the client so setup calls can be chained.

```ts
import { JustPayment, createPolygonStablecoinPayment } from 'just-payment-processing';
const assets = [createPolygonStablecoinPayment('USDC', '1.00', 'amoy')];

// Whole configuration: replaces previous settings. No blank Algorand address is needed.
JustPayment.configure({
  polygon: { merchantWalletAddress: recipient, network: 'amoy', assets },
  theme: { preset: 'light' }
});

// One section: merges its supplied fields, preserving other settings.
JustPayment.configureSection('polygon', { assets });
JustPayment.configureSection('branding', { merchantName: 'My shop' });

// One root field, or one field within a section.
JustPayment.setConfigurationField('rememberWallet', false);
JustPayment.setConfigurationField('polygon', 'merchantWalletAddress', recipient);
JustPayment.setConfigurationField('theme', 'preset', 'dark').open();
```

Object sections include `polygon`, `ethereum`, `solana`, `branding`,
and `theme`, plus object sections defined by extension modules. Algorand's
existing receiving-address/network/assets fields remain at the root. Arrays
such as assets/wallets are replaced, never appended or recursively merged.
Receipts and callbacks are set as whole fields. Set an optional field/chain
section to `undefined` to clear it; an empty asset/wallet array disables those
choices. `configure({})` resets to an empty checkout. Calling `init(options)`
replaces settings and opens checkout, as before.

You can build a chain section field by field. A built-in chain appears only when
it has a receiving address, supported configured assets and compatible wallets;
incomplete sections show no payment option. Filling a section does not silently
create tokens, wallets or a production price. Keep using the two-parameter test
helper for a ready-made test setup. Settings changed during an active payment
apply to the next checkout; the approved order stays fixed. Treat supplied
nested values as immutable; live wallet providers retain their identity.

## Separate core and UI adapters

`just-payment-processing/core` exports the framework-neutral client/renderer
contract, blockchain registry/configuration, transaction builders and verification
functions. It does not import React or initialize a browser global.
`just-payment-processing/react` supplies optional checkout UI adapters,
`PaymentForm`, `CheckoutFrame`, and `PaymentPopup`. Import
`just-payment-processing/style.css` when using the supplied UI.

Use `new JustPaymentClient(yourRenderer, yourChainRegistry)` from the core
entry to build your own UI. Or implement `PaymentChainCheckoutAdapterProps`
and register your own payment adapter with the supplied React UI. The original
package-root imports remain supported. The demo lives in `src/demo` and is
not a library entry point. No hosted service is required by the module.

## Published transfer demo

**[Open Just Payment](https://just-payment-processing.pages.dev/)** — deployed through the hosting repository’s existing Cloudflare credentials.

The default page is a minimal transfer utility with a destination input,
blockchain selector, amount, and Testnets/Live networks choice. The sender is
the wallet account selected during checkout, never a typed sender address.
Live mode is labeled before opening checkout; payment still requires wallet
approval. The page cannot verify recipient ownership. It retains pending
checkouts on close and does not offer reset while submission is unresolved.

Donate opens this same control in donation mode, using the documented
Algorand receiving address and native ALGO on Mainnet. Native ALGO does not
require a USDC opt-in. No EVM or Solana donation address has been assumed.

`.github/workflows/deploy-demo.yml` automatically tests, audits, builds and
publishes pushes to `main` to the isolated Cloudflare Pages project
`just-payment-processing`. It uses repository Actions secrets
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, provisioned from the
existing hosting setup. Missing credentials fail the run; publication is never
silently skipped. Manual reruns use **Publish transfer demo** on `main`.

Each build includes `/deployment.json` with the source repository, commit SHA
and branch. After deployment, Actions verifies the live revision and landing
page before reporting success. Deployments run serially and target only the
payment Pages project. The published hostname is
`https://just-payment-processing.pages.dev`; the theme builder is at
`?mode=branding`, and legacy `?mode=test` links open the transfer page.

## What it can do

### Match your shop in a few settings

Open the appearance builder with `npm start -- --port 3000`, then visit
`http://localhost:3000/?mode=branding`. Choose your shop name, logo, color,
theme, font, and corner shape. The preview cannot connect a wallet or make a
payment. Select the generated JSON to copy it into your integration.

Both React `PaymentPopup` and the JavaScript `JustPayment.init` / `configure`
API accept the same optional fields:

```ts
branding: { merchantName: 'Little Shop', logoUrl: '/images/shop-logo.png' },
theme: { preset: 'light', primaryColor: '#176342', corners: 'rounded', font: 'system' }
```

Keep your existing receiving addresses, assets, and callbacks; add these two
fields to the same options object. Appearance never enables another payment
method. With no theme configuration, Warm leather is the
default. Presets are `classic`, `light`, `dark`, and `leather`; corners are `rounded`,
`square`, or `pill`; fonts are `system`, `sans`, or `serif`.

Brand color accepts opaque hex colors (`#RGB` or `#RRGGBB`); button text is
automatically black or white for at least 4.5:1 contrast. Status colors remain
separate from merchant colors. Logo URLs must be HTTPS or root-relative;
merchant images are loaded without a referrer and broken images are hidden.
Host logos on your own site when possible. The module does not upload images
or load custom fonts. CSS tokens are scoped to each checkout, shared across
all chain adapters, and frozen with order details while a payment is pending.

This follows the limited branding controls in [Stripe Checkout](https://docs.stripe.com/payments/checkout/customization/appearance)
and [Toast Online Ordering](https://support.toasttab.com/en/article/Customizing-Your-Toast-Online-Ordering-Page),
with scoped tokens inspired by [Salesforce styling hooks](https://developer.salesforce.com/docs/platform/lwc/guide/create-components-css-custom-properties.html).

### Payment capabilities

- Accept ALGO and configured Algorand Standard Assets (ASAs), including USDC, EURQ, and USDQ.
- Accept Solana USDC and USDT on Mainnet, plus USDC and merchant-supplied test mints on Devnet.
- Offer Pera and Exodus wallet adapters through TxnLab `use-wallet`.
- Connect or restore a wallet session and continue to payment approval from one checkout action.
- Submit the signed transaction and wait for confirmation.
- Attach a plain-text receipt reference or compact JSON receipt to the transaction's note.
- Show a readable receipt preview with total, optional nonzero sales tax, subtotal, memo, and item breakdown.
- Return the transaction ID, chain, network, asset details, and serialized receipt to the merchant.
- Remember public wallet preferences locally, with an option to disable that memory.
- Integrate through a React component or a browser controller with a React renderer.

Algorand checkout supports TestNet and MainNet. Solana checkout supports Mainnet and Devnet. The included Algorand demo is locked to TestNet. Wallet, device, browser, and production combinations need their own end-to-end validation.

The module does not calculate exchange rates or tax, manage inventory or delivery, provide a hosted sale lookup service, or automate refunds.

## How the payment and receipt fit together

1. The merchant creates a sale reference and fixes the order amount and terms.
2. Checkout receives the merchant's address, supported asset amounts, and receipt.
3. The customer chooses a supported asset and wallet, then clicks **Continue to wallet**.
4. Checkout restores the wallet session or asks the customer to connect.
5. The customer separately approves the payment in their wallet. Connecting a wallet alone does not authorize payment.
6. The signed transfer is submitted to the selected chain, with the receipt attached in the chain's supported transaction data.
7. After confirmation, checkout displays the transaction ID and invokes `onPaymentComplete`.
8. The merchant verifies the payment and stores its reference against the order.

The confirmed record shows the payment and the receipt data attached to it. The receipt can describe the goods, quantities, or services promised; it does not prove that those goods were delivered or enforce those promises.

## Download and install

The current tester candidate is `2.0.0-rc.1`; `0.1.0` remains an older archive. Source is maintained at [BlueFootedPig/just-payment-processing](https://github.com/BlueFootedPig/just-payment-processing). A public npm listing is not assumed to exist yet.

For application integrations, install a published, versioned GitHub release archive or a fixed release tag. Do not depend on `main` or another moving branch: those refs can change after you build. Prerelease consumers should pin the exact prerelease version. The repository is public, so consumers can still clone `main`; release guidance cannot hide that branch.

### Install a downloaded module

Download a release's `just-payment-processing-0.1.0.tgz` file, then install it into your application:

```sh
npm install ./downloads/just-payment-processing-0.1.0.tgz
npm install react react-dom
```

React and ReactDOM 18 or later are peer dependencies. An existing React application can use its installed compatible versions. The default popup needs a browser and React even when you call it from plain JavaScript.

Import the package stylesheet once:

```ts
import 'just-payment-processing/style.css';
```

### Build a module from source

Use a Node.js version compatible with the pinned build tools; Vite 7 requires Node 20.19+ or 22.12+. From this module's directory:

```sh
npm ci
npm run build
npm pack
```

`npm pack` builds the library through the `prepack` script and produces a tarball whose filename uses the version in `package.json`. The tarball includes the compiled module, TypeScript declarations, CSS, package metadata, and this README. Install it into another application using the local-file command above.

To obtain the standalone source first:

```sh
git clone https://github.com/BlueFootedPig/just-payment-processing.git
cd just-payment-processing
```

If you obtained the module inside a larger repository instead, run the build commands inside its `just-payment-processing` subdirectory.

## Quick start: React

Replace the placeholder address with an Algorand receiving address you control. This example charges **5.00 TestNet USDC**, including zero sales tax.

```tsx
import { useState } from 'react';
import { PaymentPopup, type PaymentResult } from 'just-payment-processing';
import 'just-payment-processing/style.css';

export default function Checkout() {
  const [isOpen, setIsOpen] = useState(false);
  const [payment, setPayment] = useState<PaymentResult | null>(null);

  return (
    <>
      <button onClick={() => setIsOpen(true)}>Pay with Crypto</button>
      <PaymentPopup
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        merchantWalletAddress="YOUR_MERCHANT_ALGORAND_ADDRESS"
        network="testnet"
        rememberWallet={true}
        assets={[{
          symbol: 'USDC',
          name: 'USD Coin',
          amount: '5.00',
          decimals: 6,
          assetIds: { testnet: 10458941 }
        }]}
        receipt={{
          invoiceNumber: 'SALE-1001',
          memo: 'Thank you for your purchase.',
          currency: 'USD',
          total: '5.00',
          salesTax: '0.00',
          subtotal: '5.00',
          items: [
            { sku: 'APPLES', description: 'Apples', quantity: 2, total: '3.50' },
            { sku: 'BREAD', description: 'Bread', quantity: 1, total: '1.50' }
          ]
        }}
        onPaymentComplete={result => {
          setPayment(result);
          setIsOpen(false);
          // Send this reference to your order system for independent verification.
          // This callback alone must not authorize fulfillment.
        }}
      />
      {payment && (
        <p>Payment confirmed on {payment.transaction.network}.
          Reference: {payment.transaction.id}</p>
      )}
    </>
  );
}
```

Generate a unique sale reference for each real order; the fixed reference above is just an example. Closing this popup does not disconnect the wallet or reverse a submitted payment.

## Merchant configuration

| Option | Meaning |
| --- | --- |
| `merchantWalletAddress` | Required receiving address. No merchant private key is needed by checkout. |
| `assets` | Accepted assets with an explicit amount for each. Omitted or empty means there are no payable options. |
| `network` | Algorand `testnet` or `mainnet`; set explicitly to restrict Algorand checkout. |
| `solana` | Optional Solana checkout config with its own merchant address, assets, `network` (`mainnet-beta` or `devnet`), and optional `rpcUrl`. |
| `receipt` | Plain string or JSON object. A basic payment receipt is generated if omitted. |
| `rememberWallet` | Defaults to enabled. Set `false` to stop checkout from writing its own wallet preference data. |
| `mode` | `payment` (default) or `donation`. Donation mode provides an editable amount and mandatory acknowledgment. |
| `donationDefaultAmount` | Initial amount in donation mode; defaults to `'5.00'`. Amounts are units of the selected asset. |
| `onPaymentComplete` | Called with `PaymentResult` after transaction confirmation. Async work returned by your callback is not awaited. |
| `isOpen`, `onClose` | React component visibility controls. The controller manages these itself. |

### Accepted assets and amounts

```ts
const assets = [{
  symbol: 'USDC',
  name: 'USD Coin',
  amount: '5.00',
  decimals: 6,
  assetIds: {
    testnet: 10458941,
    mainnet: 31566704
  }
}];
```

These Algorand USDC IDs are published by [Circle](https://www.circle.com/multi-chain-usdc/algorand). Asset IDs identify tokens on a specific network; matching a token's name or symbol is not sufficient verification.

An asset without an ID for the selected network is hidden. The customer checkout has no network selector. Configure one network per chain; if an advanced Algorand asset list contains both TestNet and MainNet IDs, set `network` explicitly. For a TestNet-only integration, set `network: 'testnet'` and supply only TestNet IDs. Algorand USDC has an included TestNet ID; EURQ and USDQ are MainNet-only in the built-in registry. For a merchant-deployed test ASA, supply its TestNet ID in `assetIds.testnet`.

ALGO uses asset ID `0` and six decimals:

```ts
const algoOption = {
  symbol: 'ALGO',
  amount: '1.00',
  decimals: 6,
  assetIds: { testnet: 0 }
};
```

Prefer decimal strings. Each asset's `amount` is the actual amount charged in that asset, already including applicable tax. Checkout converts it to atomic units using `decimals`. It does not fetch prices, calculate conversions, or validate that your receipt totals reconcile. If offering multiple tokens, supply the correct amount for each; receipt line prices remain the merchant's supplied values.

### Solana stablecoins and test mode

Configure Solana independently from Algorand. The merchant supplies the amount for each accepted asset; checkout does not look up rates or convert currencies.

```tsx
<PaymentPopup
  isOpen={isOpen}
  onClose={() => setIsOpen(false)}
  merchantWalletAddress="YOUR_MERCHANT_ALGORAND_ADDRESS"
  network="testnet"
  assets={[{
    symbol: 'USDC', amount: '5.00', decimals: 6,
    assetIds: { testnet: 10458941 }
  }]}
  solana={{
    merchantWalletAddress: 'YOUR_MERCHANT_SOLANA_ADDRESS',
    network: 'devnet',
    assets: [{
      symbol: 'USDC', name: 'USD Coin', amount: '5.00', decimals: 6,
      mint: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'
    }]
  }}
  receipt={{ invoiceNumber: 'SALE-1001', total: '5.00' }}
  onPaymentComplete={result => console.info(result)}
/>
```

Solana USDC and EURC use Circle's published Mainnet and Devnet mints. USDT, EURCV and BRZ are Mainnet-only in the bundled catalog. See the [current asset matrix and precision rules](docs/ACCEPTED_PAYMENTS.md). Custom Mainnet mints require explicit `custom: true`; a matching ticker alone never makes an unknown mint a default. Devnet assets have no financial value.

The helper `createSolanaStablecoinPayment('USDC', '5.00', 'devnet')` selects the published Devnet USDC mint. For a merchant-controlled USDT test token, pass its test mint as the fourth argument. `createAlgorandStablecoinPayment('EURQ', '5.00', { testnet: YOUR_TEST_ASA_ID })` similarly adds a merchant-controlled Algorand test ASA ID. Set the selected network explicitly and use the wallet on that same network; the Solana Devnet payment link must be opened with a wallet switched to Devnet.

### Receipts, sales tax, and display

The JSON receipt is serialized without removing internal fields and attached to the payment. Algorand stores it in the transaction note; Solana records it as a memo instruction. Only selected fields are shown in the readable preview:

| Receipt field | Display behavior |
| --- | --- |
| `invoiceNumber` | Sale/receipt reference shown to the customer. Recommended for order lookup. |
| `memo` | Customer-facing note above the item list, after the payment summary. |
| `subtotal` | Optional items subtotal shown beneath tax. |
| `salesTax` | Optional decimal amount. Shown beneath the total when numeric and nonzero; zero or absent tax is hidden. |
| `items` | List of item objects. Shows `description` (or `name`), `quantity`, and `total`. |
| `total`, `currency`, `sku`, other metadata | Preserved in JSON. The displayed payment total comes from the selected asset's `amount` and `symbol`. |

Display order: **total to pay → sales tax when nonzero → items subtotal → memo/reference → items**. Supplied zero tax remains in the JSON even though its row is hidden. If tax is omitted entirely, no tax field is added automatically.

For a taxable order with a 5.00 subtotal and 0.40 tax, set the selected asset amount to `'5.40'`, receipt `total` to `'5.40'`, `salesTax` to `'0.40'`, and `subtotal` to `'5.00'`. The merchant determines the applicable tax; checkout only displays the supplied amount.

Algorand notes allow at most **1024 UTF-8 bytes**, not 1024 characters. `encodeReceiptNote` rejects oversized payloads. For larger orders, put an opaque sale reference in the note and keep the full receipt in the merchant's order system. See [Algorand's transaction reference](https://dev.algorand.co/concepts/transactions/reference/).

**Transaction notes are public.** Fields hidden by the preview, including SKU and merchant metadata, remain visible on-chain if supplied. Do not include personal details, credentials, private order access tokens, or sensitive purchase details. Use an opaque reference when appropriate.

## Browser controller integration

For a non-React host page with a JavaScript bundler, the supplied controller can mount the default React popup:

```ts
import { JustPayment } from 'just-payment-processing';
import 'just-payment-processing/style.css';

export function openCheckout() {
  JustPayment.init({
    merchantWalletAddress: 'YOUR_MERCHANT_ALGORAND_ADDRESS',
    network: 'testnet',
    assets: [{
      symbol: 'USDC', amount: '5.00', decimals: 6,
      assetIds: { testnet: 10458941 }
    }],
    receipt: { invoiceNumber: 'SALE-1001', total: '5.00' },
    onPaymentComplete(result) {
      // Store sale ID + result.transaction + result.asset + result.receipt.
      // Verify independently before fulfilling an order.
      console.info('Transaction reference:', result.transaction.id);
    }
  });
}
```

Call `openCheckout()` from your page's final Pay action. `init(options)` configures and opens checkout. `configure(options)` replaces the complete configuration without changing whether it is open. `open()`, `close()`, and `destroy()` manage its lifecycle.

The default renderer also registers `window.JustPayment` when loaded in a browser. The UMD build requires React/ReactDOM globals and its CSS; install through a bundler unless you are deliberately configuring those script dependencies. Do not treat the UMD file as a standalone wallet application.

`JustPaymentClient` accepts a custom renderer for advanced integrations. It manages popup configuration and visibility; a custom renderer must provide its own checkout UI and connect the required payment behavior. The existing wallet transaction flow lives in `PaymentPopup`.

## Donation mode

Individuals and companies can use `mode: 'donation'` with their own receiving address. It is opt-in; ordinary checkout remains a fixed-price payment.

```ts
import { JustPayment } from 'just-payment-processing';
import 'just-payment-processing/style.css';

export function openDonation() {
  JustPayment.init({
    mode: 'donation',
    donationDefaultAmount: '5.00',
    merchantWalletAddress: 'YOUR_DONATION_ALGORAND_ADDRESS',
    network: 'testnet',
    assets: [{
      symbol: 'USDC', name: 'USD Coin', amount: '5.00', decimals: 6,
      assetIds: { testnet: 10458941 }
    }],
    receipt: { invoiceNumber: 'DONATION-1001', memo: 'Support our work' },
    onPaymentComplete(result) {
      // Store the donation reference and show it to the donor.
      console.info(result.transaction.id);
    }
  });
}
```

The same `mode` and `donationDefaultAmount` options are available on the React `PaymentPopup` component. Generate a fresh reference for each contribution.

The donor sees a **Donation mode** badge, an editable amount initialized to 5, a Donation recipient label, and a **Donate [amount] [asset]** button. Before connecting/signing, they must check:

> I understand this is a donation and do not expect a refund or any gift in return.

The checkbox starts unchecked, resets when the amount, asset, network, or wallet changes, and is required again when checkout reopens. Amounts must be positive and fit the asset's precision. The Donate button is disabled during processing and after a successful contribution to prevent accidental resubmission.

With USDC, a default of 5 means **5 USDC**, a USD-denominated token. Other assets use their own token units; the module does not convert a dollar amount to ALGO or another token.

The serialized receipt preserves supplied metadata and adds `type: 'donation'`, the selected `amount`, `total`, `asset`, `assetId`, `decimals`, the acknowledgment text, and `acknowledgedNoRefundOrGift: true` after consent. Donation amount/total fields override stale merchant values so the note describes the actual signed amount. Donation preview omits purchase-item and sales-tax rows. These acknowledgments record the donor's stated expectations; the module does not adjudicate disputes or establish a legal refund waiver.

For this project's donation wallet and the included donation page, see [DONATE.md](DONATE.md). GitHub's rendered README cannot run an interactive JavaScript payment control. A README can display the wallet and link to this donation guide; once a static donation page is hosted, its link can open the live module.

## Payment results and sale references

`onPaymentComplete` receives this structure (IDs below are placeholders):

```json
{
  "chain": "algorand",
  "network": "testnet",
  "transaction": {
    "chain": "algorand",
    "network": "testnet",
    "id": "CONFIRMED_ALGORAND_TRANSACTION_ID",
    "label": "Algorand transaction ID"
  },
  "asset": {
    "chain": "algorand",
    "network": "testnet",
    "id": 10458941,
    "symbol": "USDC",
    "name": "USD Coin",
    "amount": "5.00",
    "decimals": 6
  },
  "receipt": "{\"invoiceNumber\":\"SALE-1001\",\"total\":\"5.00\"}"
}
```

`receipt` is a serialized string, not a nested object. Parse it as JSON only when you supplied a JSON receipt; plain-text references are also supported.

Keep two references together:

- **Sale ID:** merchant-generated identifier such as `SALE-1001`, used to find the order and what was promised.
- **Transaction ID plus chain/network:** blockchain reference used to retrieve the actual confirmed transfer and attached receipt.

Store both references with the expected receiving address, expected asset ID and amount, order details, and fulfillment/refund status. Show the transaction reference and sale ID on the customer's receipt or order page. The callback does not separately return the sender or receiving address; retrieve them from the confirmed transaction during verification.

### Looking up a sale or receipt later

If the customer has a sale ID, your merchant order system should map it to the transaction reference. This module does not implement that database or a sale-search page. Arbitrary JSON fields are not automatically searchable by sale ID in a blockchain explorer. Indexer note-prefix filters are not a general JSON-field search service.

If the customer has a transaction ID:

1. Select the correct network in an Algorand explorer, such as [Lora](https://lora.algokit.io/).
2. Look up the transaction ID and confirm it was confirmed on that network.
3. Inspect the sender, receiving address, asset ID, and amount.
4. Read or decode the transaction note and compare the sale reference and item details with the merchant's order.
5. Contact the selling merchant with the sale and transaction references if an item or service is missing.

An application can retrieve the record through an Indexer as well. With the installed Algorand SDK:

```ts
import algosdk from 'algosdk';

export async function readTestnetReceipt(transactionId: string) {
  const indexer = new algosdk.Indexer('', 'https://testnet-idx.algonode.cloud', '');
  const response = await indexer.lookupTransactionByID(transactionId).do();
  const transaction = response.transaction;
  const noteText = transaction.note
    ? new TextDecoder().decode(transaction.note)
    : '';
  return { transaction, noteText };
}
```

This example returns the original note text, which may contain JSON or a plain reference. SDK v3 exposes decoded note bytes; raw REST JSON represents the note as Base64. Indexers can lag behind confirmation, so retry a recent lookup before assuming the payment is missing. See [Algorand transaction lookup](https://dev.algorand.co/reference/rest-api/indexer/operations/lookuptransaction/).

### Merchant verification before fulfillment

Treat the browser callback as a notification to check a payment. Before releasing goods or access, verify against a trusted node/indexer and your authoritative order record:

- Correct chain/network and a confirmed transaction.
- Correct receiving address and token asset ID.
- Exact amount in atomic units: 5.00 USDC with six decimals is 5,000,000 units.
- Receipt reference matches the expected sale; public receipt text alone is not proof of an authorized order.
- The transaction has not already been used to pay another order or trigger fulfillment twice.

A self-transfer is useful for TestNet signing tests; it does not demonstrate a separate customer's payment reaching a merchant. A confirmed payment proves the recorded transfer, not delivery or entitlement by itself.

If submission succeeded but confirmation timed out or the browser closed, inspect the account's recent transactions before asking the customer to pay again. The current failure callback/UI is not a payment reconciliation service. Wallet and node errors do not always mean a transaction was never submitted.

## Refunds and merchant responsibility

**The selling merchant or sales agent is responsible for honoring the sale, delivering what was promised, and handling refunds under the agreed sale terms.** The module supplies payment and receipt references for that conversation; it does not adjudicate disputes or guarantee that a merchant honors a refund.

The normal checkout transfer has no built-in reversal, refund, escrow, or chargeback workflow. A refund is a separate transaction authorized by the merchant using their own wallet. Record that refund transaction against the original sale and payment reference, and give its reference to the customer. An optional refund note can identify the original transaction and sale; this is a convention your application implements, not an API provided here.

Never put the merchant's seed phrase or private key in the checkout configuration to automate refunds. Asset issuer controls, such as freeze or clawback capabilities on some ASAs, are separate from this module and do not provide a customer refund guarantee.

## Run the TestNet demo

From this module's source directory:

```sh
npm ci
npm start -- --port 3000
```

Open the URL printed by Vite, normally `http://localhost:3000` with this command. If that port is occupied, Vite may select another one.

1. Set the demo's receiving address in `src/App.tsx` to an account you control; the included address is development configuration, not a shared payment service.
2. Switch the payer wallet to Algorand TestNet. In Pera, use Settings → Developer Settings → Node Settings → TestNet.
3. Fund the payer with test ALGO from the [Algorand TestNet dispenser](https://dispenser.testnet.aws.algodev.network/). Accounts need ALGO for fees and minimum balance requirements.
4. For TestNet USDC, opt both receiving accounts into asset `10458941` as needed, then fund the payer through [Circle's faucet](https://faucet.circle.com/) with **Algorand Testnet** selected. MainNet balances and opt-ins do not carry over.
5. Choose Crypto → Pay → USDC/Pera → Continue to wallet. Approve a new connection if requested, then review and approve the payment separately.
6. Check the transaction ID, network, receiving address, asset ID, amount, and receipt note independently.

A self-transfer can exercise signing and notes with one account; its token balance stays unchanged, with ALGO spent on the fee. Use two accounts to verify that the merchant's balance actually increases.

Before release, also exercise rejected connections, rejected signatures, insufficient balances, missing receiver opt-ins, repeated clicks, reloads, stale wallet sessions, and interrupted network/confirmation responses.

## Node configuration and MainNet

Pass `network` explicitly to your component/controller for merchant integrations. The demo in `src/App.tsx` sets `network="testnet"`, so changing an environment default alone does not switch it to MainNet.

The library defaults to public AlgoNode endpoints for each configured network. When building this package from source, optional Vite environment overrides are:

```dotenv
REACT_APP_ALGORAND_NETWORK=testnet
REACT_APP_ALGOD_SERVER=https://testnet-api.algonode.cloud
REACT_APP_ALGOD_PORT=
REACT_APP_ALGOD_TOKEN=
```

The retained `REACT_APP_` names are read through Vite's `import.meta.env`. They are build-time values for the published library: setting them in a consuming application's runtime environment does not reconfigure an already built tarball. Restart the dev server or rebuild after changing them. Node overrides apply across network configurations, so use a node that matches the network you permit. These frontend values are public; never embed a secret API token.

For MainNet, explicitly select `mainnet`, use the correct MainNet asset ID, verify the merchant's opt-in, and repeat end-to-end checks with appropriately small amounts. MainNet transfers involve real assets. The project does not claim a production security audit or universal wallet/browser certification.

## Share through GitHub or npm

For a GitHub release:

1. Retain the included MIT `LICENSE`, copyright notice, and matching `package.json` metadata.
2. If publishing a standalone repository, place this module's source and package files at its root. Include the lockfile, README, maintainer notes, and license; exclude `node_modules`, credentials, and unrelated project files.
3. Run `npm ci`, `npm test`, `npx tsc --noEmit`, and `npm run build`. Review `npm audit` before release.
4. Run `npm pack --dry-run` and inspect the included files, then run `npm pack`.
5. Tag the version and attach the generated `.tgz` to the GitHub release. Consumers can download it and install it using the local-file installation above.

Use a release tarball for installation into another application. The source repository can be cloned and built using the commands above. A source download is not the same as the compiled installable tarball.

For an npm release, first choose an available package name or scope, update package name/version/repository/license metadata and all matching import examples, then publish from this directory using your npm account. Only after publication should consumers use `npm install just-payment-processing` (or your chosen scoped name). Uploading source to GitHub does not automatically create an npm package.

See [npm's installation documentation](https://docs.npmjs.com/cli/install/) for tarball installation behavior. This README describes the release process; it does not indicate that a release has already been published.

## License and contributor guidance

MIT licensed. Copyright (c) 2026 **bluefootedpig**. See [LICENSE](LICENSE) for the terms. Dependencies have their own licenses and notices. Donations are voluntary and are not required to use the module under its license.

Architecture, product constraints, and maintenance guidance are preserved in `MAINTAINERS.md` in the source repository. That contributor-only file is not included in the installable tarball.


## Multi-chain stablecoin checkout

The checkout preserves the existing Algorand props and adds optional Solana and Polygon configurations. Solana uses the Solana Pay transfer-request URL: the payer's compatible wallet signs and sends a direct SPL-token transfer to the merchant. The request includes the exact amount, canonical mint, unique reference, and a compact public memo. Checkout polls Solana RPC for a finalized transaction and checks the reference, memo, recipient-owned token balance delta, mint, and exact amount before calling `onPaymentComplete`.

The canonical stablecoin registry is exported as `ALGORAND_STABLECOINS` and `SOLANA_STABLECOINS`. Use the helpers to build asset options with exact decimal-string amounts:

```tsx
import {
  PaymentPopup,
  createAlgorandStablecoinPayment,
  createSolanaStablecoinPayment,
  type PaymentResult
} from 'just-payment-processing';

// This merchant price list offers $5 in Algorand USDC or €7 in Algorand EURQ.
const algorandStablecoins = [
  createAlgorandStablecoinPayment('USDC', '5.00'),
  createAlgorandStablecoinPayment('EURQ', '7.00')
];

// Solana may be configured with one option or several.
const solanaStablecoins = [
  createSolanaStablecoinPayment('USDC', '5.00'),
  createSolanaStablecoinPayment('USDT', '5.00')
];

<PaymentPopup
  merchantWalletAddress="YOUR_ALGORAND_MERCHANT_ADDRESS"
  assets={algorandStablecoins}
  solana={{
    merchantWalletAddress: 'YOUR_SOLANA_MERCHANT_ADDRESS',
    assets: solanaStablecoins
  }}
  receipt={{ invoiceNumber: 'SALE-1002', total: '5.00', currency: 'USD' }}
  isOpen={isOpen}
  onClose={onClose}
  onPaymentComplete={(result: PaymentResult) => {
    // Persist chain + network + transaction ID and verify against the order
    // before fulfillment. The browser callback is not an order ledger.
    console.info(result.chain, result.network, result.transaction.id);
  }}
/>
```

The browser controller accepts the same optional `solana` object in `JustPayment.init()` and `configure()`. Existing Algorand-only runtime configuration remains supported. Since this 2.0 API adds Solana results to `PaymentResult`, TypeScript integrations that assume every result is Algorand should narrow on `result.chain`. Each `assets` array is the merchant's price list for that chain: configure one supported token or several, and supply the exact amount to charge in each token. For example, the merchant can offer `5.00` USDC or `7.00` EURQ on Algorand. The selected option and checkout total show the supplied token amount. The `receipt.currency` field describes the merchant's order/invoice metadata; it does not filter payment choices or trigger conversion. This module performs no exchange-rate or market-price lookup.

Algorand USDC uses Circle's published identifiers; Quantoz EURQ (ASA 2768422954) and USDQ (ASA 2768603795) are Mainnet-only defaults when their peg is requested. Solana's reviewed issuer catalog now includes USDC, USDT, EURC, EURCV and BRZ, each with its own identifier and decimals. No method is enabled until the merchant supplies a receiving wallet and payment option. See the [issuer policy](docs/ACCEPTED_PAYMENTS.md).

Solana support currently targets Mainnet Beta. The payer wallet must support Solana Pay and have SOL for fees; creating a receiving token account may also require rent. The browser uses the public MainNet RPC unless `rpcUrl` is supplied, so a merchant can provide a suitable RPC endpoint. RPC polling can be rate limited or temporarily unavailable. A timeout does not prove that a transaction failed: inspect the wallet and chain before asking a customer to pay again. Merchants must independently verify the transaction and deduplicate the chain/network/transaction ID before fulfilling an order. This frontend does not provide an invoice database or server-side reconciliation.

The Solana Pay memo and Algorand transaction note are public chain data. Use a short, non-sensitive invoice reference; do not place personal or confidential order details on-chain. Stablecoin tickers and issuer identifiers do not guarantee peg stability, liquidity, redemption access, or wallet support. Confirm current issuer status and merchant receiving-wallet compatibility before enabling an asset for real payments.

## Polygon PoS stablecoin checkout

Polygon uses the same popup and payment form as Algorand and Solana. Include `polygon` alongside either existing configuration to offer a chain selector, or configure Polygon alone. Each chain lists only the assets the merchant explicitly enables. Native POL is for network fees, not a checkout payment option.

```tsx
import { PaymentPopup, JustPayment, createPolygonStablecoinPayment } from 'just-payment-processing';

const polygon = {
  network: 'mainnet' as const, // JavaScript: omit `as const`
  merchantWalletAddress: 'YOUR_POLYGON_0x_RECEIVING_ADDRESS',
  assets: [
    createPolygonStablecoinPayment('USDC', '5.00'),
    createPolygonStablecoinPayment('USDT', '5.00'),
    createPolygonStablecoinPayment('EURQ', '7.00'),
    createPolygonStablecoinPayment('DAI', '5.00')
  ]
};

// React: add polygon={polygon} to an existing checkout, or use Polygon alone:
<PaymentPopup merchantWalletAddress="" assets={[]} polygon={polygon}
  receipt={{ invoiceNumber: 'SALE-1003' }}
  isOpen={isOpen} onClose={onClose} onPaymentComplete={handlePayment} />;

// JavaScript controller: the same configuration is accepted by init/configure.
JustPayment.init({
  merchantWalletAddress: '', assets: [], polygon,
  receipt: { invoiceNumber: 'SALE-1003' },
  onPaymentComplete: handlePayment
});
```

The amounts above are independent merchant prices, not exchange-rate equivalents. Use decimal strings, including for DAI's 18 decimal places. One configured token is sufficient. Existing Algorand and Solana settings continue to work without a Polygon configuration. Consumers of `PaymentResult` should narrow on `result.chain`, which now also includes `polygon`.

### Earlier explicit Mainnet contract examples

| Configuration symbol | Checkout asset | Decimals | Contract |
| --- | --- | --- | --- |
| USDC | Native USD Coin | 6 | `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` |
| USDT | Tether USD (USDT0) | 6 | `0xc2132D05D31c914a87C6611C10748AEb04B58e8F` |
| EURQ | Quantoz Euro | 6 | `0xd571edb2ef29df10fcd6200fd6d0ed2389983db3` |
| DAI | Dai (Polygon PoS bridged) | 18 | `0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063` |

These earlier explicit-contract examples remain compatible. The [current issuer-default matrix](docs/ACCEPTED_PAYMENTS.md) also includes BRZ and JPYC. Polygon's USDT0 helper retains the `USDT` key, and DAI is labeled PoS bridged; neither enters the issuer-native peg defaults. Noncanonical Mainnet contracts require explicit `custom: true`; token symbols alone never establish identity.

### Amoy test mode

Set `polygon.network` to `amoy` (chain ID 80002) and build test assets for that network. Mainnet is chain ID 137. The helper supplies Circle's Amoy USDC address; it never substitutes a Mainnet contract for a missing test asset.

```ts
const polygonTest = {
  network: 'amoy' as const,
  merchantWalletAddress: 'YOUR_AMOY_0x_RECEIVING_ADDRESS',
  assets: [createPolygonStablecoinPayment('USDC', '5.00', 'amoy')]
};
// Circle Amoy USDC: 0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582

// For the other tokens, supply a real deployed Amoy test contract explicitly:
// createPolygonStablecoinPayment('USDT', '5.00', 'amoy', YOUR_TEST_USDT_CONTRACT)
// createPolygonStablecoinPayment('EURQ', '7.00', 'amoy', YOUR_TEST_EURQ_CONTRACT)
// createPolygonStablecoinPayment('DAI', '5.00', 'amoy', YOUR_TEST_DAI_CONTRACT)
```

No issuer test contracts for USDT0, EURQ, or DAI are bundled. Custom Amoy tokens are labeled as test assets, require the corresponding decimal precision, and are not represented as issuer-backed assets. The payer needs test POL and test tokens; see [Circle's faucet](https://faucet.circle.com/). Wallets must have the selected network configured.

### Wallet and completion behavior

Polygon connects to the selected MetaMask, Coinbase Wallet, or Rabby EIP-1193 provider when Pay is clicked. EIP-6963 discovery and named legacy providers are supported; a missing named wallet never silently falls back to another wallet. A host may instead pass an already connected EIP-1193 provider as `polygon.walletProvider`, including a provider from its own wallet connection UI. There is no built-in WalletConnect QR flow. Modern browsers with native BigInt support are required. The merchant supplies a receiving address usable on Polygon; an Algorand or Solana address cannot be reused here.

The adapter requests the configured wallet network and sends a direct ERC-20 `transfer`. It does not request allowances, custody tokens, provision wallets, or perform price lookups. The payer needs POL for gas. `polygon.rpcUrl` can override the default public RPC; it must support browser CORS, the configured network, transaction/receipt queries, and the `finalized` block tag. Public endpoints may rate limit.

Before reporting completion, checkout independently checks the RPC network, finalized canonical block, transaction success, sender, recipient, token contract, exact transfer calldata and amount, and the matching Transfer event. After a transaction hash is returned, RPC errors retry confirmation without resubmitting the transfer. Wallet transaction replacements are not automatically followed. Closing and reopening the popup preserves monitoring while the component remains mounted. Reloading the page or destroying the component ends monitoring; pending state is not persisted. If a wallet response is interrupted or confirmation stalls, inspect the wallet transaction before starting another payment.

Standard ERC-20 transfers have no memo field. Polygon keeps the merchant receipt in the checkout/result only; it does not embed invoice data on-chain. `onPaymentComplete` returns `chain: 'polygon'`, the network, transaction hash, Transfer log index, contract, exact token amount, and serialized receipt. The merchant must store its invoice association, independently verify payment, and deduplicate chain/network/hash/log-index before fulfillment. A browser callback is not a durable order ledger.
## Algorand USDQ

The built-in Algorand registry supports USDC, EURQ, and USDQ. USDQ is optional: add it explicitly to the merchant price list to show it in the existing checkout form. The helper works with both React `assets` and JavaScript controller `assets` configuration.

```ts
const assets = [
  createAlgorandStablecoinPayment('USDC', '5.00'),
  createAlgorandStablecoinPayment('USDQ', '5.00'),
  createAlgorandStablecoinPayment('EURQ', '7.00')
];
// A single entry is also valid. Each amount is supplied by the merchant.

// For a merchant-deployed test token (not issuer-backed USDQ):
// createAlgorandStablecoinPayment('USDQ', '5.00', { testnet: YOUR_TEST_ASA_ID })
// Set network: 'testnet' explicitly when using that test asset.
```

Mainnet USDQ uses ASA `2768603795`, with six decimals. The identifier is published in [Quantoz's token register](https://www.quantoz.com/tokens/); its name, symbol, and decimals were also read from Algorand Mainnet on December 5, 2026. No official TestNet USDQ asset is bundled, so USDQ is hidden on TestNet unless the merchant supplies a test asset ID.

Quantoz's [integration guide](https://docs.ai.quantozpay.com/hackathon/guide/#whitelisting-requirement) states that both sender and receiver addresses must be KYC-whitelisted for Algorand EURQ and USDQ. Wallet preparation, issuer onboarding, asset opt-in, and account eligibility are handled outside this module. Checkout performs the configured ASA payment through the existing Algorand adapter, with no onboarding, currency conversion, or additional screen.

## Reactive payment choices and EVM wallets

### Blockchain modules and independent checkout clients

Each blockchain implements `PaymentChainDefinition<TConfiguration>` and owns
its configured routes, wallet/asset compatibility, selected payment configuration,
configuration snapshot, preferences, and optional transaction explorer links.
Native terms stay inside the chain: Algorand ASAs and signed transactions,
Solana token mints and transfer requests, and EVM token contracts and transfers.
Transaction signing and finality verification remain in the existing adapters.

`src/chains/createPaymentChainCheckoutRegistry.ts` is the single composition
point for built-in chains. `registerPaymentChain(chain, adapter)` connects a
domain definition to its React checkout adapter. The popup consumes that
interface and has no blockchain switch. Domain contracts and `PaymentChainRegistry`
do not import React. Adapter component identity and selected configuration stay
stable while an in-flight payment is monitored.

The default checkout still supports multiple configured blockchains at once.
Registration makes an implementation available; it does not enable an asset or
network that the merchant has not configured. Existing React props and
`JustPayment.init` options remain supported.

```ts
import { createJustPaymentClient, createPaymentChainCheckoutRegistry } from 'just-payment-processing';

const paymentChains = createPaymentChainCheckoutRegistry();
const shopCheckout = createJustPaymentClient(paymentChains);
// Existing options can contain Algorand, Solana, Polygon and Ethereum together.
shopCheckout.init(merchantPaymentOptions);
shopCheckout.close(); // Pending payment monitoring survives closing the popup.
// Call shopCheckout.destroy() only when finished with this client.
```

Each factory call creates a separate registry and renderer. For a restricted
client, construct `new PaymentChainCheckoutRegistry()` and call
`registerPaymentChain(new PolygonPaymentChain(), PolygonChainCheckout)`, for
example. Pass that registry to `createJustPaymentClient(registry)` or the React
`PaymentPopup` prop `paymentChains={registry}`. Create registries outside React
render or retain them with `useState`/`useMemo`; do not recreate them during
wallet approval.

Extensions add their chain's configuration through TypeScript declaration
merging of `InitOptions` and their typed result through `PaymentChainResultMap`.
Implement the chain definition and checkout adapter, then register that pair;
the shared selectors and client renderer do not need new chain-specific branches.
Wallet provider objects stay live by identity; registered chains copy their own
mutable configuration, and checkout copies its common order/branding data.
Unregistered chain settings are not interpreted or copied by another chain.

Only configured assets valid for their network appear. Empty configurations show an empty state. Wallet and asset lists place the selected route first, followed by a disabled divider and the other configured routes. Selecting an option on another route changes the chain/network automatically. Cross-route asset selection chooses that route's first supported wallet. Manual chain selection preserves compatible choices where possible. Automatically changed fields show blue borders and inline “Changed to …” labels; manually changing a field clears its label.

Polygon and Ethereum both support MetaMask, Coinbase Wallet, and Rabby, in that default order. These connect existing wallets to real chain transactions. The module never creates accounts or holds keys. This integration supports browser-injected providers; it does not include a Coinbase SDK mobile bridge or WalletConnect QR connector. Algorand uses its own wallet protocol through Pera/Exodus; EVM is the shared execution environment used by Ethereum and Polygon, not an extra wallet.

Use the optional EVM configuration field `wallets: ['coinbase', 'rabby']` to restrict/reorder those choices. An empty array disables the route. The explicit `injected` choice supports another unambiguous injected provider. Supplying `walletProvider` uses the host's provider and displays “Connected wallet”. Wallet discovery metadata is self-reported by extensions; install trusted wallets.

Ethereum configuration is optional, using the same shape as Polygon:

```tsx
import { createEthereumStablecoinPayment, type EvmWalletType } from 'just-payment-processing';
const ethereum = {
  network: 'sepolia' as const,
  merchantWalletAddress: 'YOUR_SEPOLIA_RECEIVING_ADDRESS',
  assets: [createEthereumStablecoinPayment('USDC', '1.00', 'sepolia')],
  wallets: ['metamask', 'coinbase', 'rabby'] as EvmWalletType[]
};
// Pass ethereum to PaymentPopup or JustPayment.init.
```

Ethereum's reviewed catalog includes USDC, USDT, USDS, EURC, EURQ, EURCV, BRZ and JPYC. Sepolia includes issuer-published USDC and EURC test deployments. See the [current matrix and custom-token policy](docs/ACCEPTED_PAYMENTS.md). ETH pays gas. EVM payments use direct token transfers without allowance approvals. Before sending, checkout checks the RPC chain, wallet chain, selected account and token decimals. Completion checks the finalized transfer against the expected sender, recipient, contract and amount. Algorand also checks that the signed transaction matches the request before submitting it.

Choices and order details are held fixed during signing/submission/confirmation. Ambiguous submissions stay locked to discourage duplicate payments. A fresh page cannot recover that state: inspect the wallet and blockchain before retrying. Merchant-side verification and transaction deduplication remain necessary before fulfillment.

## Receiver-address test page

Run `npm start -- --port 3000`, then open `http://localhost:3000/?mode=test` (or Vite's actual port). Enter receiving addresses and a test USDC amount; blank addresses omit those chains. The page offers only Algorand TestNet, Solana Devnet, Polygon Amoy, and Ethereum Sepolia. It uses the same checkout component as the library. Reuse existing test wallets across branches and deployments; fund them with the appropriate test tokens and fee currency. No seed phrases belong in this form.

The page displays the confirmed transaction and explorer link. It is a local/static test harness, not a deployed service or automated wallet signer. See [TESTING.md](TESTING.md) for the manual acceptance matrix and remaining real-wallet validation.

### Cloudflare publishing ownership

Normal payment publishing now runs directly from this repository after each
`main` push. Its Actions secrets use the same existing Cloudflare account and
credential as the hosting repository; no manual cross-repository dispatch is
needed. Secret rotation must update both repositories. Credential values are
never committed, embedded in the site, or printed in workflow logs.

The hosting repository's **Publish Just Payment demo** workflow remains a manual
fallback for a reviewed full payment commit SHA. Both target the separate
`just-payment-processing` Pages project. Normal updates should use the payment
repository workflow so the published revision is stamped and verified.

## Use the payment lifecycle with your own UI

Create the lifecycle through its chain module. Protocol rules, default nodes,
timers, finality verification and result construction are already wired:

```ts
import { PolygonPaymentChain, createPolygonStablecoinPayment } from 'just-payment-processing/core';

const chain = new PolygonPaymentChain();
const asset = createPolygonStablecoinPayment('USDC', '1.00', 'amoy');
const service = chain.createPaymentLifecycle({
  merchantWalletAddress: recipient, network: 'amoy', assets: [asset]
}); // MetaMask by default; pass 'coinbase' or 'rabby' as the second argument.
const unsubscribe = service.subscribeToPaymentState(() => {
  renderPaymentState(service.getPaymentState());
});
await service.startPayment({ asset, receipt: 'Test invoice' });
unsubscribe();
service.dispose();
```

Recipient/network belong to the lifecycle configuration, not individual payment
requests. Optional RPC URLs and live wallet providers remain configurable.
Algorand's factory accepts its configuration plus `{ wallet: yourWalletConnection }`;
Solana's factory supplies default reference generation, RPC and wallet navigation.
Services run independently of React. The React entry supplies
`usePaymentLifecycle(service, onPaymentComplete)` and shared form/frame components.
Appearance and merchant callbacks remain outside protocol execution.

Optional `PaymentTraceDecorator` wraps an existing service using the same
`PaymentLifecycleContract`. It records safe asset inputs, lifecycle transitions
and transaction references to a host-supplied sink; it excludes receipt contents,
credentials, raw wallet payloads and raw exception messages. Trace sink failures
cannot change settlement. Events can seed isolated mock-based unit tests; they
must never be automatically replayed against a real chain. Public transaction
information still needs appropriate access and retention controls.

Disposing stops monitoring, not the blockchain transaction. A timed-out or
ambiguous submission must be reconciled before another payment is attempted.
See [the design guide](docs/ARCHITECTURE.md) for chain extension and decorator rules.

Migration from the earlier headless API: use `chain.createPaymentLifecycle`
instead of supplying node/clock/protocol function bags. `EvmPaymentService` is
now an internal abstract base; Polygon and Ethereum expose concrete services.
The merchant checkout setup API remains unchanged.

## Warm leather and alternative presets

Warm leather is the default. The blue themes remain available presets. Compare **Warm leather**
preset on the [transfer demo](https://just-payment-processing.pages.dev/?theme=leather)
or the [checkout appearance preview](https://just-payment-processing.pages.dev/?mode=branding&theme=leather).
Use the Appearance selector to switch back to blue. The demo passes that choice
to transfer and donation checkout; Testnets remains the initial network mode.

```ts
JustPayment.configureSection('theme', { preset: 'leather' });
// Or: <PaymentPopup ... theme={{ preset: 'leather' }} />
```

Warm ivory, espresso text and saddle-brown actions provide the leather-inspired
palette. It has no contrasting brand accent; status messages retain their own
accessible colors and labels. See [brand themes](docs/BRANDING.md) for saved
palettes, contrast targets and preview behavior.

## QR payment requests and sender selection

The transfer page collects the receiver and amount. Review transfer opens checkout,
where the sending wallet selects its account and approves the transaction. A typed
source address is not authorization. Solana checkout offers **Scan with phone wallet**
alongside opening a wallet link. Its lifecycle creates one immutable Solana Pay URI
and monitors the same unique reference for finalized settlement. QR encoding runs
locally; no external QR service receives payment data. Donation consent applies to
both delivery methods. Choices lock before displaying the code; scanning alone
does not approve or confirm payment. Use a Solana Pay-compatible wallet on the
displayed network (including Devnet for tests). The URI does not enforce network
selection in the wallet. Timed-out codes are hidden; saved requests cannot be
revoked, so inspect the wallet before any retry and pay a request only once.

Pera's Algorand connector supplies its own connection QR where available.
Ethereum/Polygon currently use browser providers and have no built-in mobile
WalletConnect QR bridge. The shared form only exposes QR actions supplied by
the chain adapter; it never manufactures a generic address-only payment code.
Test both approval delivery methods, matching receiver/mint/amount/reference/memo,
wrong-network wallets, rejection, close/reopen, timeout and duplicate clicks.
Automated tests do not certify physical phone scans or funded payments.

Merchant branding remains primary in the checkout header. A compact, theme-aware
**Powered by Just Payment** footer with a small JP wallet mark remains visible
when merchants supply their own name or logo. Logos retain their aspect ratio
within a 128px-wide, 40px-high header area.

Appearance resolution is **preset first, merchant customization last**. Omitting
a preset uses Warm leather. Explicit `primaryColor`, `corners`, and `font` values
override the chosen preset. Switching presets in the customization page retains
those values; **Use preset color** clears only the custom color. The public name
is Just Payment; `just-payment-processing` remains the installation/package name.
