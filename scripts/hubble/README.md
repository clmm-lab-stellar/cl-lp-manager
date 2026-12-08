<!-- SPDX-License-Identifier: Apache-2.0 -->
# Hubble captures (run by the user)

Hubble is SDF's public BigQuery copy of Stellar ledger data (`crypto-stellar.crypto_stellar`). Queries cost money and need a Google Cloud login, so **agents never run them** (GATES G-PAID-API, G-SECRETS). You run each query once; its result is recorded as a fixture with its query text, date and bytes billed, and every test replays the fixture offline.

## One-time setup (yours)
1. A Google Cloud project with the BigQuery API on (billing, or the free BigQuery sandbox).
2. The `bq` command: install the Google Cloud CLI and run `gcloud auth login`. Nothing from this login is stored in the repository.

## Each query
```
Q=scripts/hubble/queries/ustry-usdc-book-yieldblox.sql
bq query --use_legacy_sql=false --dry_run < "$Q"          # free: prints bytes it would scan
bq query --use_legacy_sql=false --format=json --max_rows=100000 < "$Q" > /tmp/hubble-result.json
```
Then hand `/tmp/hubble-result.json` and the dry-run byte count back; the recorder (LLR-007) writes `fixtures/hubble/<name>.json` plus its provenance block.

## Queries
| File | Question | Used by |
|---|---|---|
| `queries/ustry-usdc-book-yieldblox.sql` | USTRY/USDC SDEX book at the first YieldBlox incident ledger (61340263) | M4 first check: does Hubble's book match the recorded one? Then M8 history |
