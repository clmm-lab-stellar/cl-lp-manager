-- SPDX-License-Identifier: Apache-2.0
-- LLR-007, first Hubble capture: the USTRY/USDC SDEX book as it stood at the first YieldBlox
-- incident ledger (61340263, 2026-02-22). For each offer on the pair, take its last change at or
-- before that ledger; keep it if that change did not delete it.
-- Column names follow SDF's Hubble docs for `offers` and must be confirmed with a dry run first
-- (`bq query --dry_run` reports bytes scanned and costs nothing).
-- Amounts in Hubble are floats; pricen/priced are exact integers.
DECLARE target_ledger INT64 DEFAULT 61340263;

WITH changes AS (
  SELECT
    offer_id, seller_id, selling_asset_code, selling_asset_issuer, buying_asset_code, buying_asset_issuer,
    amount, pricen, priced, price, deleted, ledger_sequence, closed_at,
    ROW_NUMBER() OVER (PARTITION BY offer_id ORDER BY ledger_sequence DESC) AS rn
  FROM `crypto-stellar.crypto_stellar.offers`
  WHERE closed_at <= TIMESTAMP('2026-02-23')
    AND ledger_sequence <= target_ledger
    AND (
      (selling_asset_code = 'USTRY' AND selling_asset_issuer = 'GCRYUGD5NVARGXT56XEZI5CIFCQETYHAPQQTHO2O3IQZTHDH4LATMYWC'
        AND buying_asset_code = 'USDC' AND buying_asset_issuer = 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN')
      OR
      (buying_asset_code = 'USTRY' AND buying_asset_issuer = 'GCRYUGD5NVARGXT56XEZI5CIFCQETYHAPQQTHO2O3IQZTHDH4LATMYWC'
        AND selling_asset_code = 'USDC' AND selling_asset_issuer = 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN')
    )
)
SELECT * EXCEPT (rn)
FROM changes
WHERE rn = 1 AND NOT deleted AND amount > 0
ORDER BY selling_asset_code, price;
