# Just Payment architecture and conventions

## Accepted payments and issuer defaults

`payments` (peg/asset plus exact amount) and `wallets` (chain plus receiving
address) are the simple merchant configuration. `PaymentChainRegistry` delegates
expansion to each chain's `configureAcceptedPayments` method. It has no currency
or token switch statement. Modules own network mapping, identifiers, decimals,
issuer sources and default eligibility. `src/config/*` retains compatibility
exports; the actual catalogs live under `src/chains/<chain>/`.

The pure `selectAcceptedStablecoins` helper applies amount precision and
include/exclude rules to a chain's reviewed catalog. It is not an injected
token resolver, external discovery service or protocol pipeline. Adding a chain
means implementing this domain boundary inside that module and registering it
with its existing checkout adapter.

Only currently issuer-supported deployments qualify as defaults. Bridged,
deprecated, wrapped or ticker-matched assets require explicit merchant opt-in.
Do not infer support from an explorer or exchange listing. Record issuer sources,
verify network-specific identifiers and decimals, and update policy/tests when
support changes. See [accepted payments policy](ACCEPTED_PAYMENTS.md).

Normalization rejects duplicate recipients, conflicting prices, unsupported
payment entries and overlapping simple/advanced settings for the same chain.
Staged field-by-field configuration enables no routes until ready. The resolved
configuration feeds the existing lifecycle and snapshot boundary, preserving
provider identity and immutable selected amounts. No FX conversion, reserve
attestation or language-based asset selection is introduced. Custom EVM/Solana
identifiers require `custom: true`; they never enter automatic peg defaults.

Just Payment is the product name; `just-payment-processing` remains the package
and repository name. It is a browser checkout module for merchants of any size,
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
with chain-owned protocol wiring and runtime wallet/RPC configuration. A common interface must not discard native payment semantics.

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
  `captureChainConfiguration`, `createPaymentLifecycle`, `getTransactionExplorerUrl`.
- Avoid vague public operations such as `register`, `process` or `handle` when
  the domain operation can be named. Use established blockchain vocabulary:
  Algorand ASA/signed transaction, Solana mint/transfer request, EVM token
  contract/transfer, transaction receipt and finality.
- Group protocol behavior into coherent chain modules. Use concrete implementations
  and inheritance for fixed protocol behavior. Inject only meaningful runtime
  integrations; do not expose internal functions merely to make them replaceable.
  Keep React presentation separate from the chain's payment lifecycle.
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

Application services live with their owning blockchain in `src/chains/<chain>`:

- `AlgorandPaymentService` restores/connects a wallet, prepares/signs a native
  transaction, checks its identity, submits it and waits for confirmation.
- `SolanaPaymentService` opens a Solana Pay transfer request and monitors
  finalized signatures, checking reference, memo, mint and recipient balance delta.
- Concrete `PolygonPaymentService` and `EthereumPaymentService` own submission
  and result construction. Their internal abstract `EvmPaymentService` shares
  finality polling through inheritance. Lookup retries never resend.

`PaymentLifecycle` supplies `startPayment`, `getPaymentState`,
`subscribeToPaymentState` and `dispose`. State uses payment phases and
transaction references. Services snapshot selected amounts and receipt data
before awaiting external approval. Confirmed and unresolved attempts stay
locked; a rejected pre-submission attempt may be retried. Subscribers and wallet
preference persistence cannot change settlement. Disposal stops follow-up work
and notifications; it cannot reverse an already submitted transaction.

Each `PaymentChainDefinition` implements `createPaymentLifecycle`, alongside
its configuration/route methods. The chain creates a ready-to-use lifecycle;
React does not assemble submission, verification or result-building callbacks.
Recipient/network configuration is captured when the lifecycle is created and
cannot be changed by a payment request. Runtime wallet providers and public RPC
endpoints remain configurable, with built-in defaults wherever possible.
Algorand needs a live `AlgorandWalletConnection`; Solana optionally accepts a
host navigation bridge. System timers, reference generation, default nodes and
protocol rules are chain-owned implementation details, not public dependency bags.
Protected methods/members permit test subclasses without adding production DI.
Algorand preferences use an optional browser preference decorator and a
configuration-time `AlgorandWalletPreferences` reader; storage never determines settlement.

### Optional decorators

`PaymentLifecycleContract` defines `startPayment`, `getPaymentState`,
`subscribeToPaymentState` and `dispose`. Both a chain service and any decorator
implement this same interface. A decorator accepts an inner lifecycle and delegates
to it, so logging, observers or a future message-bus publisher can be layered
outside the chain without protocol hooks or a middleware framework.

`PaymentTraceDecorator` is opt-in. It records sequenced operation boundaries,
chain/network/recipient, selected asset ID/symbol/amount/decimals, payment phase,
lock/error/success flags and the transaction ID. This allowlist excludes receipts,
raw result objects, credentials, signing payloads and exception text. The events
contain public transaction information; hosts control retention and access and
should use synthetic data for shareable fixtures. Synchronous failures and
rejected promises from a trace sink cannot affect payment execution. Decorators
never retry or resubmit a payment. Recorded inputs can seed mock-only unit tests;
they are not a production replay mechanism. No logger or bus is required by default.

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

Node-environment tests exercise these services with test subclasses and mocked
external boundaries, without React, a DOM, funded accounts or network requests. Existing
checkout integration tests continue to verify callback delivery, frozen orders,
close/reopen, donation consent and duplicate submission prevention.

### Adding a chain module

Implement `PaymentChainDefinition<Configuration, Request, Runtime>` and keep its
configuration, protocol lifecycle, helpers and optional UI bridge in its chain
module. Provide `createPaymentLifecycle(configuration, runtime)` with defaults;
its result implements `PaymentLifecycleContract<Request, PaymentResult>`.
Augment `InitOptions` / `PaymentChainResultMap` for extension typing and register
the chain once (with its React bridge when using the supplied checkout UI).
No shared checkout switches, protocol callback pipelines, or new DI containers
are needed. A novel wallet protocol may require its own UI bridge; ordinary
chain behavior belongs inside the module, never in that bridge.

## Configuration update boundary

`JustPaymentClient` accepts `CheckoutConfigurationInput` for full `init` /
`configure` calls. The legacy flat `InitOptions` remains the complete renderer
contract; whole-input configuration supplies an empty Algorand receiving address
when omitted, so other chains need no placeholder. `init` replaces and opens;
`configure` replaces while retaining visibility. Both accept an empty object.

`configureSection(section, partialValues)` merges a single object section.
`setConfigurationField(field, value)` replaces a root field;
`setConfigurationField(section, field, value)` updates a section field.
These methods return the client and preserve visibility. There is no recursive
merge, dotted-path parser, injected configuration pipeline or per-chain setter
switch. Arrays, receipts and callbacks remain explicit replacement values.
`undefined` clears optional fields/sections. Whole configuration replacement
removes settings that were omitted.

`CheckoutConfigurationSection` and `CheckoutConfigurationSectionValues` derive
section and field types from `InitOptions`, including declaration-merged
extension modules. Updates create new root/section containers without mutating
previous containers or serializing live providers. Nested inputs should be
regarded as immutable; no arbitrary clone of external runtime objects is attempted.
Prototype-related field names are rejected before updates, preventing prototype
mutation through the new keyed setters. No deep object merge is performed.

Each chain owns its readiness behavior: missing receiving addresses or assets
yield no route. Capturing an order safely copies other staged/incomplete chain
sections as well. This readiness check does not provision or validate accounts.
The existing checkout snapshot and lifecycle locks isolate an active payment
from all three configuration update modes; later updates apply to a new checkout.

## Automatic Cloudflare publication

Pushes to payment `main` invoke `deploy-demo.yml` with read-only GitHub
permissions, no persisted checkout credentials, and production concurrency.
The job requires both repository Cloudflare Actions secrets, then runs tests,
TypeScript, a zero-vulnerability audit and production builds. Credentials exist
only in the steps that inspect or deploy the isolated payment Pages project.
Missing credentials fail the run instead of producing a misleading green build.

`write-demo-deployment.mjs` stamps `build/deployment.json` with the payment
repository, the full Actions commit SHA and production branch. Wrangler records
the same commit. `verify-demo-deployment.mjs` checks the live metadata and
landing page, allowing brief propagation delays without redeploying. The job
reports success only after the expected payment revision is reachable.

The existing hosting account's credentials were provisioned as payment repository
secrets through a one-time transfer encrypted to GitHub's destination public key.
The temporary transfer workflow and encrypted artifact are removed after use.
There is no persistent credential-copy service or cross-repository dispatch token.
Rotation requires updating both repositories. The storefront's manual payment
publishing fallback remains available; normal production publishing belongs to
this payment repository and never targets the storefront Pages project.

## Default brand theme and preset precedence

Warm leather is the default for checkout, the transfer page and appearance
previews. `DEFAULT_CHECKOUT_THEME_PRESET` is the single source of that choice.
The `classic`, `light` and `dark` blue palettes remain explicit presets.
Resolve the selected preset first, then apply validated merchant color, font and
corner customizations. Omitted/invalid presets fall back to leather; invalid
custom colors fall back to the selected preset's primary color. Independent
checkout instances must not mutate shared palette values.

The customization page preserves explicit overrides while changing presets;
**Use preset color** explicitly clears the primary-color override. The shared
`CHECKOUT_THEME_PRESETS` list supplies both selectors and
`checkoutThemeVariables` supplies page/checkout colors. See
[BRANDING.md](BRANDING.md) for palettes and public messaging. Icons are a
separate follow-up; compatibility globals and package names remain unchanged.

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

## Localization boundary

`src/localization/locales.ts` owns supported language identifiers and pure locale
resolution, and is available through the headless entry. React presentation uses
`PaymentLocalizationProvider` and a typed message catalog. No chain service,
transaction builder or payment observer depends on React or translation services.
Each checkout owns its language selection. Precedence is a customer's current
choice, merchant `locale`, an enclosing UI provider, then ordered browser
preferences and English fallback. Server rendering starts in English unless a
locale is supplied, avoiding browser globals during import or hydration mismatch.
Changing locale does not change the checkout adapter key or frozen payment request.
Language selectors remain usable during approval, while payment fields stay locked.

Owned English lifecycle diagnostics are mapped to translated templates only at
the presentation boundary; opaque external errors retain their original detail.
Identifiers and merchant receipt content are never run through interpolation.
Amounts use exact string/BigInt display formatting; locale decimal input is
normalized without rounding and still passes existing domain amount validation.
The UI never uses language or country to decide which assets are accepted.
Catalog tests require complete translations and matching placeholders in all six
non-English languages. Additional tests cover ordered detection, per-checkout
isolation, safety warnings and switching language during approval.

## Release candidate consumer boundary

The tester website under `tester-site/` is an independent application that imports
only the installed `just-payment-processing` package. It has no aliases to root
source. `release/` stores the frozen archive, checksum and candidate metadata;
CI installs it from the tester lockfile and verifies its bytes and headless entry.
The build is staged at `/rc/` beside the source demo. Candidate fixes require a
new version; ordinary main-branch changes do not rebuild or replace an already
published archive. The website offers chain-owned test defaults only, collects
receiver and network, and keeps optional test reports local until a tester shares
them. Live networks, donation actions and seed entry are absent.

## Customer checkout labels

The checkout shows Chain, Wallet and Asset, with chain-only asset/wallet labels and no network selector or Donation mode badge. The merchant fixes one network per chain; ambiguous multi-network configurations cannot proceed. Network identifiers remain in protocol requests, verification and relevant QR/transaction diagnostics. Donation consent and totals remain visible. The transfer demo keeps its live/test setup controls for testing.
