# Test Just Payment 2.0.0-rc.1

**Start here: https://just-payment-processing.pages.dev/rc/**

This is an experimental release candidate for testnet wallet evaluation. The
website installs the frozen RC archive, not the repository source. The package
version and SHA-256 are displayed under Package identity. There are no live
network or donation controls on this tester website. No successful real-wallet
compatibility claim is made until testers provide evidence.

## What you need

- An existing wallet configured for the network below, and a browser it supports.
- A different receiving address on that same network. You control both accounts.
- At least 1.00 **test USDC**, plus the network's **test fee currency**. Native
  fee tokens and test USDC are separate balances. Mainnet USDC is not test USDC.
- On Algorand, the receiving account must opt in to TestNet USDC first. On Solana,
  receiving the token can require account creation and extra test SOL fees.

| Network | Wallet path under evaluation | Fee token |
| --- | --- | --- |
| Algorand TestNet | Pera; Exodus if its installed version exposes TestNet | test ALGO |
| Solana Devnet | A Solana Pay-compatible wallet on Devnet; link or phone QR | test SOL |
| Polygon Amoy | MetaMask, Coinbase Wallet or Rabby browser provider | test POL |
| Ethereum Sepolia | MetaMask, Coinbase Wallet or Rabby browser provider | test ETH |

These are implementation targets, not a certified compatibility list. Mark a
combination unsupported if the wallet cannot expose its network or handle the
request. EVM phone WalletConnect QR is not included; use the browser provider.
Solana transfer-request URLs do not force the phone wallet onto Devnet: select
Devnet in the wallet before opening/scanning. Do not approve an unexpected
network, asset, amount or recipient.

## Run a test (about five minutes once funded)

1. Open the tester website. Pick the test network and paste your receiver address.
2. Click **Review test transfer**. Checkout prepares **1.00 test USDC**.
3. Choose your sending wallet, then **Continue to wallet**. The wallet supplies
   the source account. For Solana, **Scan with phone wallet** is also available.
4. Review the network, recipient, token and exact amount inside the wallet.
   Approve there. Scanning or connecting alone does not approve a payment.
5. Wait for confirmed settlement. Check the public transaction in that network's
   explorer and confirm the receiver's token balance increased by the exact amount.
6. Fill in wallet/version, outcome and notes below the form. Download the report.
7. Open **Submit the result on GitHub** and attach the report, public transaction
   reference and screenshots. A GitHub account is needed to submit an issue.

## Useful cases to report

- One successful payment and receipt/result with the correct amount and network.
- Reject connection or signature: no successful-payment result should appear.
- Insufficient test USDC or fee balance: clear failure without false success.
- Double-click the payment action; close and resume while approval is pending.
  There should not be a duplicate transfer or a change to the original amount.
- A phone QR scan using a compatible Solana wallet on Devnet.
- An unavailable network or interrupted response. Check the wallet and chain
  before retrying: a timeout or reload is not proof of failure.

Never post recovery phrases, private keys, API credentials or unreviewed wallet
screenshots. Reports include the receiver, public transaction metadata and browser
user-agent; inspect the JSON before sharing. No report is uploaded automatically.
Do not send real funds to help test this candidate. The website cannot create or
fund wallets, guarantee issuer eligibility, reverse payments or resolve disputes.

## Install the exact RC in your application

Use Node.js 22.12+ (Node 22 LTS recommended) and an existing React 18+ application:

```sh
npm install https://github.com/BlueFootedPig/just-payment-processing/releases/download/v2.0.0-rc.1/just-payment-processing-2.0.0-rc.1.tgz
```

```tsx
import { PaymentPopup, createTestCheckoutConfiguration } from 'just-payment-processing/react';
import 'just-payment-processing/style.css';
const options = createTestCheckoutConfiguration(receiverAddress, 'polygon');
// Render inside your React app. Manage isOpen and handleClose in your own UI.
<PaymentPopup {...options} isOpen={isOpen} onClose={handleClose} onPaymentComplete={console.log} />;
```

For another UI, import `JustPaymentClient` and the chain modules from
`just-payment-processing/core`. The core entry imports without browser globals.
Download SHA256SUMS from the same release and compare your archive's SHA-256.
The committed tester-site folder is a complete, independently installed React
consumer. Run `npm ci`, `npm run build` and `npm run dev` in that folder;
its development page is served under `/rc/`.
