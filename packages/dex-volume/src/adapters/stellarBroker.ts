// SPDX-License-Identifier: Apache-2.0
// StellarBroker (multi-source swap router: Stellar DEX + Soroban AMMs). Not listed on DefiLlama (2026-11-03).
// No public data source was found (DLA-007, PRIOR-ART.md / SOURCES.md):
//  - the router contract (stellar-broker/router-contract, MIT) publishes no contract events (src/lib.rs has no
//    events().publish), so there is no swap event to index;
//  - the router's mainnet address is not published in the client or README;
//  - api.stellar.broker exposes a quote websocket and a status JSON, no volume or history endpoint
//    (GET /stats, /api/stats, /statistics, /volume, /v1/stats -> 404 on 2026-11-03);
//  - routed fills land on venues already counted (SDEX, Aquarius, Soroswap, Phoenix, Sushi), so an
//    aggregator listing would need `doublecounted` handling anyway.
import { CHAIN_STELLAR, NotAvailable, type SimpleAdapter } from "../harness/types.ts";

export const stellarBroker: SimpleAdapter = {
  slug: "stellarbroker",
  version: 1,
  chains: [CHAIN_STELLAR],
  start: "2025-03-11",
  doublecounted: true,
  fetch() {
    return Promise.reject(new NotAvailable("DLA-007", "no public StellarBroker volume source; see src/adapters/stellarBroker.ts header"));
  },
  methodology: { Volume: "Not implemented: no public, verifiable source of StellarBroker routed volume was found." },
  sources: [],
};
