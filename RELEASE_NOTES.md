# Just Payment 2.0.0-rc.1

Experimental testnet wallet evaluation candidate. This release is feature-frozen;
feedback should focus on wallet interoperability, incorrect payment details,
false confirmations, duplicate submissions and installation failures.

## Included

- Configured-only multi-chain checkout: Algorand, Solana, Polygon and Ethereum.
- Pera/Exodus integrations and EVM MetaMask/Coinbase Wallet/Rabby browser providers.
- Solana Pay wallet links and locally generated payment QR requests.
- Framework-neutral chain lifecycles, optional React UI, typed results and callbacks.
- Whole/section/field configuration; Warm leather default and blue presets.
- Merchant branding with compact Just Payment attribution and updated browser icons.
- Sender-wallet approval and finalized-payment checks; pending order snapshots,
  duplicate-click locks and close/reopen behavior.

## Known limitations

- Funded wallet and physical phone tests are pending community evidence; passing
  automated tests does not certify wallet/network combinations.
- EVM mobile WalletConnect QR, automatic transaction-replacement following and
  recovery of pending frontend state after reload are not implemented.
- Solana wallets must be on the requested network themselves. A saved payment
  request cannot be revoked; verify status before retrying an ambiguous attempt.
- Public RPC availability, wallet network support, token opt-in and issuer
  eligibility may affect testing. Token and native fee balances are both needed.
- Backend order verification, persistence, fulfillment, tax, exchange conversion
  and refunds belong to the host application. No keys or funds are held by this module.
- Manual screen-reader, device and zoom acceptance remains outstanding.

## Tester handoff

Test website: https://just-payment-processing.pages.dev/rc/

Instructions: [TESTER_GUIDE.md](TESTER_GUIDE.md)

Report: https://github.com/BlueFootedPig/just-payment-processing/issues/new?template=wallet-test.yml

The website and release archive share the SHA-256 recorded in
`release/candidate.json` and `release/SHA256SUMS`. The frozen archive is
installed into a separate consumer with no aliases to repository source.
