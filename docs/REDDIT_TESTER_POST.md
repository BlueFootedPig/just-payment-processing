# Suggested title

Looking for wallet testers: Just Payment, an open-source direct crypto checkout (testnets only)

# Draft post

I built Just Payment, an open-source checkout that connects an existing wallet
and prepares a direct payment. It doesn't hold funds or private keys.

I've frozen the first release candidate and would appreciate independent wallet
compatibility feedback. The test page installs the actual RC package, and only
uses Algorand TestNet, Solana Devnet, Polygon Amoy and Ethereum Sepolia.

Test page: https://just-payment-processing.pages.dev/rc/

You need your own test wallet, 1 test USDC, a little test fee currency and a
separate receiving address. No real funds or seed phrases are requested. Choose
a network, enter the receiver, review checkout, then approve in your wallet.
Solana also has a phone QR option if your wallet supports Solana Pay on Devnet.

I'm looking for successful transfers, wallet connection/signature rejections,
incorrect network/token details, duplicate-payment problems and mobile QR issues.
Real-wallet combinations are not certified yet; that's the purpose of this test.

Instructions and known limits:
https://github.com/BlueFootedPig/just-payment-processing/blob/main/TESTER_GUIDE.md

Report results (or attach the JSON report downloaded from the page):
https://github.com/BlueFootedPig/just-payment-processing/issues/new?template=wallet-test.yml

GitHub/release:
https://github.com/BlueFootedPig/just-payment-processing/releases/tag/v2.0.0-rc.1

Please use test tokens only, inspect any report before posting, and never share
private keys or recovery phrases. Successes and unsupported-wallet reports are
both helpful. Thanks for trying it.

---
Before posting, read the community's rules about self-promotion and testing
requests. Disclose that you are the developer. This draft has not been posted.
