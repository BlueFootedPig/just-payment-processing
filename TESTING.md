# Checkout acceptance plan

## Automated verification

Run `npx tsc --noEmit`, `npm test`, `npm run build`, and `npm audit`.
The suite covers route selection, configured-only assets, wallet discovery, provider ambiguity, direct EVM transfer construction/verification, pending checkout state, and Algorand signing with an ephemeral test key and mocked RPC. Automated tests do not demonstrate funded transactions on live test networks.

## Test setup

Run `npm start -- --port 3000` and open `http://localhost:3000/?mode=test` (use the port Vite prints). Choose a blockchain and enter its destination address. The page starts in Testnets. Select Live networks only for an intentional real transfer. Use a different payer and receiver. Reuse the same test wallets across branches; accounts belong to the blockchain, not the website branch. Connection permissions may need approval on a new website origin.

Fund the payer with test USDC and the network's fee currency. Opt Algorand recipients into TestNet USDC. Configure wallets for the selected test network. Record browser/wallet version, chain/network, receiver, asset identifier, exact amount, transaction ID and observed result for each run. Never record seed phrases.

| Network | Wallet coverage | Fee currency |
| --- | --- | --- |
| Algorand TestNet | Pera, Exodus where TestNet is available | Test ALGO |
| Solana Devnet | A wallet that supports Solana Pay transfer links on Devnet | Test SOL |
| Polygon Amoy | MetaMask, Coinbase Wallet, Rabby | Test POL |
| Ethereum Sepolia | MetaMask, Coinbase Wallet, Rabby | Test ETH |

If a wallet does not expose the required test network or link support, record that combination as unsupported rather than treating a mocked test as certification.

## Acceptance cases

1. Configure one chain, several chains, no chains, missing assets and invalid network assets. Only valid configured routes appear; no default payment is invented.
2. Select each chain. Compatible wallets/assets appear first. The divider cannot be selected. Other configured routes remain visible with route labels.
3. Select a wallet below the divider. Chain/network changes, the requested wallet remains selected, and compatible assets are preserved or defaulted.
4. Select an asset below the divider. Chain/network changes and the first supported wallet is selected. Blue borders and inline change labels identify affected fields. Manually change a highlighted field to clear its label.
5. Configure an EVM wallet allowlist and verify ordering, exclusion, empty-list behavior, and host-supplied provider behavior. Install multiple extensions: choosing Coinbase or Rabby must never open MetaMask instead. Missing or ambiguous providers should fail clearly.
6. Approve a small test payment in each supported wallet/network combination. Independently inspect the explorer: correct network, successful/finalized transaction, payer, receiver, token ID/contract, and exact amount. Verify receiver balance increases (accounting for unrelated activity), callback data matches, and Algorand/Solana receipt references are present.
7. Reject connection, network switch, and signature separately. Check insufficient token balance, insufficient gas, missing Algorand opt-in, wrong RPC network, and account changes during approval. No false success or wrong-recipient payment is acceptable.
8. Double-click Pay and attempt selector/donation changes during approval. Close/reopen while pending. Only one transfer is submitted, and the original order/amount remains fixed.
9. Interrupt RPC after submission. Confirmation can recover without resending. An ambiguous send response stays locked. Inspect the wallet before any fresh attempt; a page reload is not evidence that payment failed.
10. Test narrow/mobile layout, keyboard selection, disabled divider, readable labels and visible focus. For mobile wallets, verify actual injected-browser/link support; there is no built-in EVM QR bridge.
11. Merchant integration: independently verify and deduplicate the transaction against an authoritative order before fulfillment. Reloads and repeated browser callbacks must not fulfill twice.

## Execution status

Accessibility implementation verified with automated focus-entry, two-way Tab
wrapping, Escape, opener restoration, stacked-client and preview-isolation tests.
The browser check at 320×640 confirmed stacked fields, wrapping recipient text,
scrollable checkout, Tab/Shift+Tab focus wrapping and Escape returning to Pay.
Status updates are atomic polite live regions; donation errors are associated
with their input. Close/buttons have 44px targets and reduced-motion is honored.
Manual NVDA/VoiceOver speech output, physical mobile keyboards/devices, and
OS/browser zoom combinations still need human acceptance checks; these checks
are not an accessibility certification.

Real wallet approvals and funded testnet payments remain to be performed by a tester with those wallets. No Mainnet transactions are part of this plan. The transfer page is published at https://just-payment-processing.pages.dev/. The hosting repository workflow deploys a reviewed payment commit to this separate Cloudflare Pages project.

The minimal transfer page replaces the old mock merchant checkout. Test Testnets/Live networks independently, review the destination and selected network before approval, and confirm that Donate targets only the documented Algorand address using native ALGO. The UI and configuration tests do not substitute for funded wallet tests.

Payment lifecycle services are additionally exercised in a Node environment
without React/DOM: immutable request snapshots, single submission, signature
identity checks, node/network mismatch, uncertain submission locking, finality
lookup retries, Solana finalized matching/timeout, disposal during connection,
and observer/preference failures. React tests verify StrictMode reattachment,
service replacement/disposal, and exactly-once completion notifications.

Chain lifecycles are created through `createPaymentLifecycle`, with fixed
protocol wiring owned by the concrete chain. Tests use protected overrides or
mocked external adapters; production consumers do not supply clocks or protocol
functions. Decorator tests cover interface substitution/stacking, sequenced
safe-input/state/output fixtures, synchronous and asynchronous sink failures,
unchanged exception propagation, disposal and duplicate-submission protection.
Recorded fixtures are exercised against an in-memory payment implementation only.


Configuration tests cover equivalent whole/section/field setup, fluent calls,
replacement versus merge semantics, array replacement, optional-field clearing,
visibility preservation, live/circular provider identity, extension-module
sections and compile-time field/value constraints. They also cover prototype
key rejection, staged chain readiness, snapshots containing other incomplete
chains, and client updates during pending approval that apply only to the next
checkout. No funded wallet is needed for these checks.


Automatic publishing runs the unit suite, TypeScript, dependency audit and
production builds before deployment. Verify `/deployment.json` matches the
Actions commit SHA and the payment repository; the workflow checks this and the
landing page after publication. Missing credentials or mismatched live revisions
must fail Actions. These deployment checks do not send blockchain transactions.

Appearance checks cover Warm leather alongside preserved blue presets: text,
status, button and field-boundary contrast; light native-control color scheme;
merchant override isolation; customization overrides surviving preset changes and explicit preset-color reset;
shareable demo URLs; appearance flowing into checkout; and no theme changes
while checkout is active. A theme URL must never enable Live networks.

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

Default theme checks cover implicit Warm leather, invalid-preset fallback,
explicit blue selection and preset-first/user-override-last behavior for primary
color, font and corners. Appearance changes do not change payment configuration.

## Frozen RC consumer verification

The `/rc/` website is built from `tester-site/`, which installs the committed
release tarball through its own package.json and lockfile. `npm run verify:rc`
checks SHA-256, package exports, declaration dependencies and installed file
identity, then runs the installed core with no browser globals. The tester app
must pass its own TypeScript and Vite build. This proves packaged consumption,
not funded wallet or phone compatibility. Community results are collected through
TESTER_GUIDE.md and the wallet-test issue form. The original source demo remains
separate. Both the source revision and RC package identity are checked after deployment.

## Peg configuration and issuer defaults

`AcceptedPayments.test.ts` checks the USD/EUR/BRL/JPY intersection across configured chains, issuer-only defaults, explicit symbol/include/exclude settings, staged configuration, immutable snapshots, testnet mapping, duplicate wallets, conflicting prices, unsupported pegs and custom-token opt-in. Solana settlement tests use EURCV with two decimals and reject a six-decimal interpretation. React tests exercise the minimal props and automatic chain switching. The source transfer demo uses the new configuration. New asset deployment identifiers were checked against issuer sources; several decimals were verified through public chain RPC. Automated checks do not certify funded wallet approvals or Token-2022 support in every Solana Pay wallet.
