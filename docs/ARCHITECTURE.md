# Just Payment architecture and conventions

Just Payment is the product name; `just-payment-processing` remains the package
and repository name. It is a browser checkout module for independent merchants,
not a custodial wallet or a required hosted payment service. Algorand, Solana,
Polygon and Ethereum can be configured together in a single checkout.

## Setup principles

- The test entry point is `JustPayment.openTestCheckout(receiverAddress, chain)`.
  Those are the only required parameters. `createTestCheckoutConfiguration`
  exposes the same defaults for React and other integrations.
- Each blockchain owns its test defaults through
  `createTestCheckoutConfiguration(receiverAddress)`: test network, public RPC
  defaults, supported wallets, and exactly 1.00 test USDC. The registry adds a
  unique test invoice. Unknown chains or invalid addresses fail explicitly.
- This convenience entry point never selects Mainnet. Payers still need a
  funded test wallet, fee currency, and wallet approval; Algorand receivers need
  the relevant ASA opt-in. Configuration does not provision wallets or funds.
- Advanced configuration remains available through `init`/`configure`. Explicit
  merchant configuration governs real payment methods and prices. Registrations
  alone do not enable assets. Appearance settings do not alter payment rules.

## Boundaries

`PaymentChainDefinition<TConfiguration>` is the framework-neutral blockchain
contract. Each implementation owns routes, compatible wallets/assets, payment
configuration, snapshots, preferences and explorer URLs. Shared EVM behavior is
encapsulated in `EvmPaymentChain`; framework-neutral payment services own signing and finality monitoring,
using injected chain infrastructure adapters. A common interface must not discard native payment semantics.

`createPaymentChainCheckoutRegistry` is the built-in composition point. Each
`registerPaymentChain(definition, adapter)` joins the domain implementation to
the React adapter. The popup consumes the interface and contains no per-chain
dispatch branches. Shared form and theme components apply to all chains.

`createJustPaymentClient` creates independent renderer and registry state.
Registries should be retained through the checkout lifecycle. The client
forwards configuration without enumerating blockchain fields. Extensions can
augment `InitOptions` and `PaymentChainResultMap` without modifying the popup.

Pending payments retain the selected adapter and copied order configuration
through close/reopen. A chain copies its own mutable data while retaining live
provider identity. Unregistered chain settings are ignored. Destroying the
client or reloading the page ends frontend monitoring.

## Naming and encapsulation

- Types, interfaces and classes use PascalCase; methods and functions use
  camelCase. Keep names descriptive: `registerPaymentChain`,
  `getConfiguredPaymentRoutes`, `createPaymentConfiguration`,
  `captureChainConfiguration`, `getTransactionExplorerUrl`.
- Avoid vague public operations such as `register`, `process` or `handle` when
  the domain operation can be named. Use established blockchain vocabulary:
  Algorand ASA/signed transaction, Solana mint/transfer request, EVM token
  contract/transfer, transaction receipt and finality.
- Use one class per file, focused modules, injected dependencies and the
  smallest useful interfaces. Keep UI, configuration, signing/submission,
  confirmation, and client lifecycle responsibilities separate.
- Add a new chain's implementation and registration rather than introducing
  conditionals throughout checkout. Preserve typed results and compatibility
  with existing merchants. Add defaults deliberately; never silently substitute
  a token, network or receiving address for a production payment.

## Verification

Checkout accessibility is encapsulated in `useCheckoutDialog`: focus enters the
named dialog, Tab/Shift+Tab stay inside, Escape invokes close, and focus returns
to the opener. The top dialog controls focus when multiple clients are open;
background branches are inert and scrolling is restored on cleanup. This UI
lifecycle does not cancel or resubmit pending payments. Appearance previews
do not activate modal behavior. Controls have visible focus and touch targets;
validation descriptions and atomic live status updates support assistive tools.

Run TypeScript, unit/integration tests, demo/library builds and the dependency
audit as described in `MAINTAINERS.md`. Test defaults for every supported chain,
multi-chain selection, provider snapshots, extension typing, independent clients
and pending-payment behavior. Mocked tests do not certify live wallet payments.

## Distribution and reference site

The package publishes independent core and React entry points. Core has no React
imports or global browser initialization; it exports chain configuration and
transaction functions. React supplies the shared form/frame and chain UI adapter
contract. Pure Algorand transaction construction and Solana transfer-request/verification
helpers live under src/chains. RPC and wallet integrations live under
src/adapters; legacy helper import paths re-export the pure implementations. The reference transfer site lives under src/demo and is built
separately. It defaults to test networks, requires an explicit Live selection,
and uses wallet-selected senders. Donation recipients belong only to demo
configuration, never module defaults. Cloudflare publication uses the isolated
just-payment-processing Pages project with GitHub repository secrets.

## Payment lifecycle independent of UI

Application services in `src/core/payments` own each attempt:

- `AlgorandPaymentService` restores/connects a wallet, prepares/signs a native
  transaction, checks its identity, submits it and waits for confirmation.
- `SolanaPaymentService` opens a Solana Pay transfer request and monitors
  finalized signatures, checking reference, memo, mint and recipient balance delta.
- `EvmPaymentService` submits a token transfer and polls its finalized receipt.
  Lookup retries never submit the transfer again.

`PaymentLifecycle` supplies `startPayment`, `getPaymentState`,
`subscribeToPaymentState` and `dispose`. State uses payment phases and
transaction references. Services snapshot selected amounts and receipt data
before awaiting external approval. Confirmed and unresolved attempts stay
locked; a rejected pre-submission attempt may be retried. Subscribers and wallet
preference persistence cannot change settlement. Disposal stops follow-up work
and notifications; it cannot reverse an already submitted transaction.

Dependencies are injected: `AlgorandWalletConnection`,
`AlgorandNodeGateway`, `SolanaNodeGateway`,
`EvmPaymentDependencies` and `PaymentClock`. Browser navigation, node SDK
construction and system timers live in infrastructure adapters. Algorand chain
preferences use `AlgorandWalletPreferences`; the React composition root
injects browser storage while headless callers can supply their own preferences.

React uses `usePaymentLifecycle` to observe state and notify the merchant.
Its components own selection/input presentation and inline validation, not
submission loops or confirmation polling. Closing a pending popup keeps its
service mounted; destroying its adapter disposes it. StrictMode cleanup does
not dispose an immediately reattached service. Merchant callback failures leave
a confirmed payment confirmed and never trigger another submission.

Configuration contracts are separated into `CheckoutPaymentConfiguration`,
`CheckoutAppearanceOptions`, `CheckoutWalletPreferenceOptions` and
`CheckoutCompletionCallbacks`. `InitOptions` composes these interfaces
for backwards compatibility. Services receive chain-specific payment requests
without UI branding or merchant callbacks. Domain names include
`PaymentSelection`, `PaymentSelectionField` and
`PaymentSelectionNotices`; UI controllers use chain-specific names.

Node-environment tests exercise these services with injected wallets, RPCs and
clocks, without React, a DOM, funded accounts or network requests. Existing
checkout integration tests continue to verify callback delivery, frozen orders,
close/reopen, donation consent and duplicate submission prevention.
