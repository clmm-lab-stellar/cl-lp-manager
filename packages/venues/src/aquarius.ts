// SPDX-License-Identifier: Apache-2.0
// Aquarius AMM. Only the public API base is shared: lending-risk lists every pool (discovery, then re-reads
// reserves on-chain) and cl-backtest lists concentrated pools and their history, through different HTTP
// clients and fixture formats (README.md, "Not merged").

/** Aquarius public AMM API (OpenAPI at https://amm-api.aqua.network/api/schema/). */
export const AQUA_API = "https://amm-api.aqua.network";
