# Checking the public Hinkal API

**Payments remain on hold.** At 11:10 UTC on December 25, 2026, the API reported GCP_AMD_SEV. [Hinkal's attestation guide](https://hinkal.io/docs/hinkal-api-description-attestation) names GCP_AMD_SEV_SNP. [Google's Confidential Space claim reference](https://docs.cloud.google.com/confidential-computing/confidential-space/docs/reference/token-claims) lists GCP_AMD_SEV among the hwmodel values and omits that SNP string. The exact-match policy remains unchanged. This discrepancy requires clarification before the client can trust that hardware condition. The reported claim alone does not establish the physical configuration or a service vulnerability.

## Checks performed

1. The [public reader](../../server/public-route.mjs) verified the [pinned Hinkal production release](https://github.com/Hinkal-Protocol/Hinkal-API-Enclave/tree/40ad1e8351160ccc60bb9f1226fddcc09ade7da0/production). It converted the legacy cosign data to a Sigstore 0.1 bundle and verified the original digest file bytes using Sigstore 4.1.0, its trusted roots, a fixed GitHub Actions workflow identity, the GitHub OIDC issuer and Rekor's signed entry timestamp. The signed file contains the image digest and build commit. A modified artifact failed verification. This verifies the publisher's statement. The build itself was not reproduced.
2. The [live check](public-route.json) validated Google's RS256 signature, issuer, timing, fresh nonce, key binding, secure boot, debug setting and matching image digest. It used the attested P-256 key to verify the signed raw responses to three public GET requests. Modified bodies failed. The raw signed responses, instance key and JWT were discarded.
3. [Supported chains](https://hinkal.io/docs/hinkal-api-api-reference-supported-chains) included chain 56. [Supported tokens](https://hinkal.io/docs/hinkal-api-api-reference-supported-tokens) included 50 BNB entries. The [independent contract check](catalog.json) excluded native BNB and matched the other 49 decimal values at [finalized block 141398253](https://bscscan.com/block/141398253). That observation does not authorize a transfer or demonstrate partner quote availability.

## Reproduction

From the repository root with Node 25.9.0, npm 11.12.1 and installed project dependencies, run these checks separately.

```sh
node server/public-route.mjs
node server/catalog.ts
```

The first command uses Sigstore 4.1.0 from npm's own distribution or a locally installed copy. It refreshes trust material in an isolated temporary directory and observes the live service against the pinned release. A hardware mismatch returns exit code 1. An unavailable service, changed release or other failed check can instead return inconclusive. The second command checks the saved catalog against the current finalized block and includes the input file's SHA-256 digest.

[Partner transfer addresses](https://hinkal.io/docs/hinkal-api-description-partner-transfer-address) require a [Live secret key](https://hinkal.io/docs/hinkal-partner-api-keys). Test credentials cannot supply that proof. No partner key, real quote, transfer address, deposit, payout or BNB mainnet settlement was used. The product replay remains synthetic.
