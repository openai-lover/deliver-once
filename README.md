# Deliver Once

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

```sh
node server/check.ts
```

This live read does not require a partner key. It binds a fresh nonce to the public enclave response, verifies a Google RS256 signature from the published key set, checks the attested P-256 key, environment claims, time and digest from [the production release](https://github.com/Hinkal-Protocol/Hinkal-API-Enclave/tree/main/production). On December 25, 2026 at 10:26:11 UTC, the response reported GCP_AMD_SEV where [the reference](https://hinkal.io/docs/hinkal-api-description-attestation) described GCP_AMD_SEV_SNP. The program returned a nonzero exit as designed. The signed image provenance bundle was not independently verified. A hardware-policy mismatch is a reason to pause this client, not a finding about the security of the service. The [saved observation](evidence/public/attestation.json) omits the JWT and instance key. Repeating the check observes the current deployment.

### Partner integration boundary

The [official partner address guide](https://hinkal.io/docs/hinkal-api-description-partner-transfer-address) and [key requirements](https://hinkal.io/docs/hinkal-partner-api-keys) specify a server-only Live secret. The adapter checks a release pin and attestation before a preview-only POST to /partner/transfer-quote or a GET to /partner/transfer-address/status for an existing, authorized quote. The transport uses the fixed API host, refuses redirects and checks the signed response and nonce. It also checks a signature over the ordered quote fields. Actual partner response compatibility, key rotation, token support, minimums, fees, regional eligibility, screening, terms and transaction latency remain unverified. Do not supply operational keys until the independent release and hardware reviews are complete.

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

**Credits.** KYUMIN KIM, with Codex assistance for engineering, synthetic testing, English copy, original cover design and media preparation. [Prior work](PREEXISTING.md). Original project material is available for review. No separate open-source license has been granted for that material. Dependency licenses remain in effect, including [viem](https://github.com/wevm/viem) under MIT. The cover and field notes were made for this demo.

## Reproducibility

[Browser measurements](evidence/browser/README.md) · [Video and captions](media/README.md) · [Review decisions](review/decisions.md) · [Submission evidence](submission/requirements.md)

The signed-out checks in the release record cover a browser demonstration and playback. They cannot establish live settlement, sponsor approval or acceptance by the event. To reproduce the web release, check out the source commit recorded there, install with npm ci, run npm run build and copy media/pitch.mp4, media/captions.en.srt and media/thumbnail.png into dist. Serve dist over HTTPS with the repository's headers when provided. Keep the prior build for rollback.
