# Deliver Once

Did a reader split one payment or pay twice? Deliver Once shows a bookshop how to handle both cases with a single reading pass.

[Try the app](https://deliver-once-kyuminkim.vercel.app/) · [Watch the English demo](https://deliver-once-kyuminkim.vercel.app/pitch.mp4) · [Read the captions](media/captions.en.srt) · [Check the files](deployments/walkthrough.json)

## Interactive edition

Open the book, repeat the notice, add a payment and try removing the receipt.

Check signed lists verifies saved Hinkal chain and token responses. BNB USDC decimals matched two public node observations. A synthetic credit unlocked one order and failed on a second. A hardware attestation mismatch keeps live payments disabled. No mainnet payment or settlement occurred.

[Film and reproduction](media/README.md) · [Browser capture](media/capture.json) · [Media checks](media/qc.json) · [Submission links](submission/links.json)

## Technical record

The notes below preserve earlier experiments and their limitations. Some controls had different names in those builds. Use the interactive edition above for the current walkthrough.

## Earlier browser test

Check signed list verifies captured Hinkal chain and token data against two public BNB observations. USDC metadata matched. A synthetic credit can unlock one order only. A second order stays closed. The hardware claim differs from the reference, so live payments remain disabled. No mainnet payment was made.

## Trial notes · 26 December 2026

**Check signed lists** verifies the saved Hinkal chain and token responses, compares BNB metadata from two providers and decodes a synthetic credit. Repeating the same credit issues one pass. Missing proof issues none. The hardware claim still differs from the reference. Live payment stays disabled. No mainnet settlement occurred.


[Interactive demo](https://deliver-once-kyuminkim.vercel.app/) · [English pitch](https://deliver-once-kyuminkim.vercel.app/pitch.mp4) · [Sponsor integration](https://github.com/openai-lover/deliver-once/blob/c52fa49299b1c9a40f5e1ed299898b7ad262fe0c/server/hinkal.ts) · [Release checks](deployments/release.json)

**Two deposits can settle once.** A digital report shop needs to distinguish combined deposits, duplicate status checks and separate overpayments while limiting the public link between a reader and a merchant.

[Replay the order](https://deliver-once-kyuminkim.vercel.app/) · [Pitch and publication status](submission/links.json) · [Pinned Hinkal client](https://github.com/openai-lover/deliver-once/blob/967f796f539a4e26171540db69bff695938d4af2/server/hinkal.ts) · [Attestation result](evidence/public/attestation.json)

1. Compare the direct transfer line with the illustrated Hinkal route.
2. Choose **Replay this order**. Two deposits settle into one credit. The same update changes nothing. A separate payment opens one review while the shop keeps one pass.
3. Choose **Remove receipt proof**. A payout status without a confirmed credit cannot release the report. **Inspect evidence** shows a separate, real public endpoint check.

**Payment evidence pending.** No Live partner key was available. No real quote, transfer address, deposit, payout or BNB mainnet settlement was attempted. The BNB mainnet entry requirement is unmet. The hosted demonstration is a static simulation. The sample report is original and freely readable.

## Reproduce

Use Node 25.9.0 or a compatible Node 24.12+ installation and npm 11.

```sh
npm ci --ignore-scripts
npm run lint
npm test
npm run verify:case
npm run build
npm run preview
```

The read-only verifier recomputes the local case from integer inputs and compares an absent receipt, a wrong order, an incorrect chain and a changed identifier. Only the fixture can report verified. The public client ships a synthetic model. Server credentials, real transaction mappings and device keys are excluded.

### Public Hinkal endpoint

The [original observation](evidence/public/attestation.json) at 10:26 UTC on December 25, 2026, checked the Google signature, freshness and release digest. The hardware claim was GCP_AMD_SEV. [Hinkal's guide](https://hinkal.io/docs/hinkal-api-description-attestation) names GCP_AMD_SEV_SNP. [Google's current claim reference](https://docs.cloud.google.com/confidential-computing/confidential-space/docs/reference/token-claims) lists GCP_AMD_SEV and omits that SNP string. The client keeps the exact-match requirement until the discrepancy is resolved. This observation alone cannot determine the physical configuration or establish a security issue.

A [later verification](evidence/public/public-route.md) at 11:10 UTC checked the signed production digest and build commit with Sigstore, the expected GitHub Actions workflow and the signed Rekor entry. The running instance reported the same digest. Its attested P-256 key validated the nonce-bound bodies of three public GET requests. Modified bodies and a changed release artifact failed verification. The hardware check still returned a hold.

The [signed catalog observation](evidence/public/public-route.json) listed chain 56 and 50 BNB entries. Excluding native BNB, [49 of 49 token contracts](evidence/public/catalog.json) returned matching decimal precision at finalized block 141398253. The general catalog cannot establish partner availability for a particular order.

Run these independently with Node 25.9.0 and npm 11.12.1. The release reader uses Sigstore 4.1.0 bundled with that npm release. The first two commands return a nonzero status on a hardware mismatch. The third reads the saved catalog and compares it with the current finalized chain.

```sh
node server/check.ts
node server/public-route.mjs
node server/catalog.ts
```

No partner key is needed for these checks. The records omit raw JWTs and instance keys. A new service release, an unavailable trust root or network failure can prevent reproduction.

### Partner integration boundary

The [official partner address guide](https://hinkal.io/docs/hinkal-api-description-partner-transfer-address) and [key requirements](https://hinkal.io/docs/hinkal-partner-api-keys) specify a server-only Live secret. The adapter checks a release pin and attestation before a preview-only POST to /partner/transfer-quote or a GET to /partner/transfer-address/status for an existing, authorized quote. The transport uses the fixed API host, refuses redirects and checks the signed response and nonce. It also checks a signature over the ordered quote fields. Actual partner response compatibility, key rotation, partner-specific token support, minimums, fees, regional eligibility, screening, terms and transaction latency remain unverified. Keep partner credentials out of this demo. Resolve the hardware discrepancy and verify the current release before a private integration.

An operator would configure the private environment described in .env.example only on the merchant server. The adapter restricts the case to BNB Smart Chain 56 and the same allowlisted ERC-20 on both sides, with the receive-exact mode and one merchant-selected integer net amount. Existing signed terms must agree with the stored order. The operator must separately verify the selected asset, decimals, shop, safe refund destination and fees. No real address creation, signing for funds, recovery or automatic refund function is exposed.

## Three separate responsibilities

| Component | Role | Limits |
| --- | --- | --- |
| Hinkal | Reduce direct wallet-to-store linkage while permitting authorized status checks. | The provider and store retain information. Public amounts and timing can still correlate. |
| Reconciler | Check paid-out records, unique payer references, chain, asset, final receipt and one exact merchant credit. | A missing hash, conflicting log, incomplete evidence or unknown environment blocks settlement. |
| Local SQLite ledger | Record independent credits, one right per order, one review per extra credit, and single-use signed challenges. | File enforcement is a service module. The free example is intentionally public. |

The ledger persists a single entitlement when the credit and assignment are reconciled in one transaction. First collection, status and repeated opening require Ed25519 device signatures over the service, order, action, expiry and nonce. A backup key must be registered at order creation. Both keys lost means manual review. The proof of access remains distinct from the number of file opens.

A repeated observation of the same chain, payout hash and log index leaves the right unchanged. An unrelated order cannot claim the credit. Multiple inputs with one payout count once. Returned excess is excluded. A stuck, refunded, processing, expired or insufficient deposit cannot create a new right. A late completion can settle an in-window deposit. Late unlisted funds need a separate authorized stuck-balances review. Aggregate balances belonging to a shared refund destination cannot establish order ownership.

## Local verification and boundaries

A 20-worker test exercises SQLite concurrency and restart. Device replay, wrong-key, recovery, missing receipts, reverse ordering and separate payout cases run without network access. In [the local timing run](evidence/public/performance.json), 30 warmed batches of 100 in-memory ingests had a 5.69 ms median and 10.95 ms p95 with no failed batches. Run `node server/bench.ts` to repeat. This measures local accounting only. The public 27-second reveal is replay timing.

Before handling real money, implement an authenticated merchant deployment and secure key storage, validate independently controlled refund and payout destinations, confirm regional and fee requirements with the provider, and reconcile one explicitly approved mainnet order with restricted evidence. A standard payment processor can also prevent duplicate delivery. This demonstration separates that store function from Hinkal's payment route.

**Credits.** KYUMIN KIM, with Codex assistance for engineering, synthetic testing, English copy, original cover design and media preparation. [Prior work](PREEXISTING.md). Original project material is available for review. No separate open-source license has been granted for that material. Dependency licenses remain in effect, including [viem](https://github.com/wevm/viem) under MIT and [Sigstore JS](https://github.com/sigstore/sigstore-js) under Apache-2.0. The cover and field notes were made for this demo.

## Reproducibility

[Browser measurements](evidence/browser/README.md) · [Video and captions](media/README.md) · [Review decisions](review/decisions.md) · [Submission evidence](submission/requirements.md)

The historical release record describes an earlier build. For current file hashes use the [walkthrough manifest](deployments/walkthrough.json).

## Check the signed lists, then a simulated payout

Click **Check signed lists**. The first check verifies the original P-256 signature over the [public Hinkal chain catalog](evidence/public/signed-chains.json), the captured nonce and the chain 56 listing. One extra byte invalidates the signature. The key fingerprint is pinned to this capture. The browser does not establish current freshness or rerun the hardware attestation.

The second check uses an **invented** binary ERC-20 Transfer event. The browser and the operator adapter share the [same event decoder](src/credit.ts). Two synthetic deposits support one payout. Replaying the same credit yields one simulated pass. Removing the receipt or subtracting one unit yields zero. A separate SQLite test consumes the same packets. The catalog signature authenticates only the catalog. It cannot authenticate a transfer, a merchant or a quote.

On 26 December 2026 the public reader checked release provenance, the Google signature and binding of the instance key to the reported image before saving the chain-list response. The hardware field again read GCP_AMD_SEV, outside the GCP_AMD_SEV_SNP policy. The reader returned exit code 1, and the payment gate stayed closed. No partner key, quote, payout or user data was used. The snapshot includes an ephemeral **public verification key**, a public challenge and a chain list. No attestation JWT is retained.

Run `node --test tests/signed.test.ts` offline. For independent current checks, run `node server/public-route.mjs`. The optional `--record-public-signature` replaces the snapshot only after the signed public responses verify. The pinned fingerprint in the browser must be independently reviewed for any different public key. The hardware hold remains mandatory.

### A signed token list and a reused credit

**Check signed lists** verifies the saved [chain](https://api.hinkal.io/supported-chains) and [token](https://api.hinkal.io/supported-tokens) responses with the same pinned P-256 public key. Both nonces must match their recordings and a one-byte change must fail. Two BNB Chain RPC providers reported identical USDC metadata, contract code hashes and block hash at [block 141,571,194](https://bscscan.com/block/141571194). The signed BNB token entry matches [the contract](https://bscscan.com/address/0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d), including 18 decimals. The RPC observations are separate from the signed bodies.

The browser uses that contract address to decode a **fabricated** transfer, then reattributes the same credit to a different order with a matching reference throughout its packet. Either packet passes reconciliation on its own. The shared attribution rule gives the first order one test pass and blocks the second. The SQLite test confirms the same result after an attempted duplicate. No merchant address, deposit or order was queried on chain.

Run `npm run verify:case` offline or `node server/capture-tokens.ts` for a fresh read-only comparison against the pinned key. A key rotation requires independent validation before updating the pin. Catalog membership does not establish a partner route, authorization, a live quote or settlement. The hardware policy remains on hold.
