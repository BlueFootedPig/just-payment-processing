# Accepted payments and receiving wallets

Declare alternatives once, then supply a receiving address for each chain.
The chain modules select the valid combinations. React `PaymentPopup` accepts
the same configuration as `JustPayment.init` and `configure`:

```ts
JustPayment.init({
  payments: [
    { peg: 'USD', amount: '50.00' },
    { peg: 'EUR', amount: '70.00' }
  ],
  wallets: [
    { chain: 'algorand', address: algorandReceivingAddress },
    { chain: 'solana', address: solanaReceivingAddress }
  ]
});
```

There is no placeholder Algorand address requirement. Individual setters work:
`setConfigurationField('payments', [...])` and
`setConfigurationField('wallets', [...])`. Missing sections enable no new routes.

**Mainnet is the default.** Add `environment: 'testnet'` for Algorand TestNet,
Solana Devnet, Polygon Amoy and Ethereum Sepolia. Modules own that mapping and
only select issuer-published test tokens automatically. The existing two-argument
`openTestCheckout(address, chain)` convenience API remains testnet-only with
exactly 1.00 test USDC.

Each entry is an alternative: pay 50 USD-pegged tokens **or** 70 EUR-pegged tokens,
not both. Amounts are merchant-set token quantities, not automatic FX conversions.
Pegs are intended reference currencies; the module does not assert that a token
trades at par or verify reserves. Language and accepted assets are independent.

## Default issuer-supported combinations

This is the mainnet catalog for the current source revision. Only requested pegs
or assets and supplied receiving chains are offered. Receiver opt-in, token
accounts, issuer restrictions and wallet compatibility may still apply.

| Chain | USD | EUR | BRL | JPY |
| --- | --- | --- | --- | --- |
| Algorand | USDC, USDQ | EURQ | — | — |
| Solana | USDC, USDT | EURC, EURCV | BRZ | — |
| Polygon | USDC | EURQ | BRZ | JPYC |
| Ethereum | USDC, USDT, USDS | EURC, EURQ, EURCV | BRZ | JPYC |

**Only current issuer-supported deployments qualify for automatic defaults.**
A matching symbol, bridge listing, explorer label, exchange listing or historical
deployment is insufficient. Never silently substitute a wrapped or bridged token.
The chain module owns identifiers, decimals, network support and issuer sources.

- Algorand USDT is deprecated by Tether and absent from defaults.
- Polygon USDT0 and PoS-bridged DAI retain explicit helpers but do not enter
  issuer-native peg defaults.
- EURC is not inferred on Algorand or Polygon.
- JPYC uses the current electronic-payment token, not older prepaid JPYC.
- BRZ uses the current issuer-listed Solana mint, not its legacy mint.
- EURCV uses **2 decimals on Solana**, versus 18 on Ethereum. Amounts are never
  rounded to fit. Excess-precision combinations are excluded; if no supplied
  chain can fulfill an entry, configuration fails clearly.
- No CNY/KRW asset is invented to match the selected language.

Defaults are compiled into a package version, never discovered through runtime
ticker searches. Review default changes when upgrading; pin the package and use
`include` to restrict a merchant policy to named assets.

## Restrictions and explicit assets

```ts
payments: [
  { peg: 'USD', amount: '50', include: ['USDC', 'USDT'], exclude: ['USDT'] },
  { asset: 'EURQ', amount: '70' }
]
```

Amounts are positive decimal strings with a period separator. Localized UI input
is normalized separately. Duplicate receiving chains, conflicting token prices
and unsupported entries are errors. An unavailable combination on one chain is
absent if another receiving chain can fulfill that entry.

## Custom tokens and advanced configuration

Advanced chain sections remain available. Algorand supports explicit ASAs. For an
EVM contract or Solana mint outside the catalog, set `custom: true`, its exact
identifier, amount and decimals:

```ts
JustPayment.init({
  ethereum: {
    merchantWalletAddress: ethereumReceivingAddress,
    network: 'mainnet',
    assets: [{
      symbol: 'MYUSD', name: 'Merchant token', custom: true,
      contract: merchantTokenContract, decimals: 6, amount: '50'
    }]
  }
});
```

This is merchant opt-in, not an issuer-support assertion. Custom assets never
enter peg defaults automatically. Existing amount, network, signing and settlement
checks still apply. Merchants must verify identifier, precision, token behavior,
restrictions and wallet compatibility. Solana Token-2022 assets require a compatible
Solana Pay wallet; funded wallet/QR testing remains necessary.

Simple wallets and advanced sections can coexist for **different** chains.
For custom assets on a chain, use its advanced section and omit that chain from
`wallets`. Configuring one chain in both forms is rejected to avoid ambiguous
recipient, network or price precedence.

## Issuer sources and maintenance policy

- Circle: [USDC](https://developers.circle.com/stablecoins/usdc-contract-addresses)
  and [EURC](https://developers.circle.com/stablecoins/eurc-contract-addresses) identifiers.
- Tether: [supported and deprecated protocols](https://tether.to/en/supported-protocols/).
- Quantoz: [EURQ/USDQ identifiers](https://www.quantoz.com/tokens).
- Transfero: [current BRZ deployments](https://transfero.com/brz-stablecoin).
- JPYC: [current issuer contracts](https://github.com/jpycoin).
- SG-FORGE: [EURCV issuer whitepaper](https://www.sgforge.com/wp-content/uploads/2025/10/EURCV-White-Paper_iXBRL_202510.html).
- Sky: [Ethereum chainlog](https://chainlog.skyeco.com/api/mainnet/active.json).

Before adding a default, confirm active issuer support, full network-specific
identifier, token program and decimals. Record its issuer URL in the chain module;
update this matrix and tests. Verify precision against the deployed token. If
issuer support ends, remove that deployment from defaults in the next release;
never silently substitute a different contract. Explicit merchant configuration
can remain available where the transfer implementation supports that asset.

## Customer checkout labels

The checkout shows Chain, Wallet and Asset, with chain-only asset/wallet labels and no network selector or Donation mode badge. The merchant fixes one network per chain; ambiguous multi-network configurations cannot proceed. Network identifiers remain in protocol requests, verification and relevant QR/transaction diagnostics. Donation consent and totals remain visible. The transfer demo keeps its live/test setup controls for testing.
