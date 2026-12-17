# ADIN Web3 Gas Calculator

**Wei, gwei and ETH in simple words — with exact maths.** What will this transaction really cost? Is this address copied correctly? One offline page answers both, and never rounds a number behind your back.

![ADIN Web3 Gas Calculator preview](screenshot.png)

## The problem

Ethereum money has three names for the same thing — wei, gwei, ETH — differing by billions. Wallets show gas fees in gwei, contracts count in wei, people think in ETH and dollars. One misplaced zero is a 10× mistake, and normal calculators quietly round: `0.1 + 0.2` style float errors are unacceptable when the number is money. Add EIP-1559's three fee numbers (base, tip, cap) and a copied address with one letter's case flipped, and beginners lose real funds to arithmetic, not malice.

## What it does

- **Convert units** — wei, kwei (babbage), mwei (lovelace), gwei (shannon), szabo, finney, ETH, kether. All maths is exact integer (`BigInt`) arithmetic: 1.5 ETH is exactly 1,500,000,000 gwei and exactly 1,500,000,000,000,000,000 wei. Amounts smaller than 1 wei are refused with an explanation, because wei cannot be split. Shows the hex form too.
- **Gas fee** — presets for common jobs (send ETH = 21,000 units, token transfer, swap, NFT mint…), modern EIP-1559 mode (base fee + tip, capped by your max fee, with expected fee, worst case, and refund shown separately; warns when your cap is below the base fee and the transaction would sit stuck) and old-style single gas price. Dollar value uses only the ETH price **you** type — the tool invents no prices and fetches nothing.
- **Can I afford it?** — send amount + fee checked against your balance together (the classic failure: the send fits, send + fee doesn't), with exact leftover or shortfall.
- **Reverse budget** — "my fee budget is $2" → the highest gas price in gwei that stays inside it.
- **Check an address** — full EIP-55 checksum verification with a from-scratch Keccak-256 implementation. Catches a single flipped letter case, explains all-lowercase/all-uppercase addresses (valid format, no typo protection), and flags the zero address.
- **Learn + quiz** — base fee, tip, cap, and why failed transactions still cost gas, in plain language, plus a generated 5-question quiz.

## How to use

Open `index.html` in any browser. That's it — one file, works fully offline, no account, no network calls, nothing you type leaves your device. Works on phone and computer.

## Tests

The pure logic core (unit conversion, EIP-1559/legacy fees, USD maths, budget reverse, affordability, Keccak-256, EIP-55 validation, quiz generator) lives inside `index.html` between `CORE-START`/`CORE-END` markers and is tested by extracting it:

```
node tests/run-tests.js
# 90/90 tests passed
```

Tests cover textbook values (1 ETH = 10^18 wei, 21,000 × 20 gwei = 0.00042 ETH, 1 ETH hex = `0xde0b6b3a7640000`), EIP-1559 cap/refund/stuck cases, tiny fees never displayed as a lying `$0.00`, Keccak-256 known-answer vectors (empty string and `"abc"`), all four official EIP-55 example addresses plus a one-letter-flip rejection, and the quiz generator across 50 seeds.

## Honest status

- Educational tool — **not financial advice**. It calculates; it does not tell you whether a transaction is a good idea.
- Gas presets are typical values. Real contract calls vary; always check the fee your wallet shows before signing.
- A valid checksum means the address was copied cleanly — it does **not** mean it belongs to the person you intend. Compare first/last characters with the source.
- No live prices, no network, no wallet connection — by design. You supply the ETH price.

## License

MIT — see [LICENSE](LICENSE).

Built by ADIN — adin-company.netlify.app
