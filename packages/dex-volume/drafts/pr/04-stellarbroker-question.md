# Draft question to the StellarBroker team (not sent)

Channel: the user's choice (GitHub issue on `stellar-broker/client` or the team's contact). Agents do not send it.

---

Hi, I'm looking at adding StellarBroker to DefiLlama's aggregator volume dashboard. DefiLlama prefers on-chain data that anyone can re-check. I couldn't find a public source for StellarBroker's routed volume:

- the router contract (`stellar-broker/router-contract`) doesn't publish contract events, and I couldn't find its mainnet address in the client or README;
- `api.stellar.broker` serves quotes and a status JSON, but I found no volume or history endpoint.

Would you consider one of these?

1. Publishing the router contract's mainnet address. Swaps could then be read from its invocations.
2. Emitting a `swap` event from the router (token in, amount in, token out, amount out). That is the easiest thing for indexers to track.
3. A daily stats endpoint (volume by token for a given UTC day, with history) that DefiLlama could read.

Classic SDEX legs that users sign directly would still need (3), or a way to identify StellarBroker transactions (for example a memo or source-account convention).

Thanks.
