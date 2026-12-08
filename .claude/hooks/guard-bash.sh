#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# PreToolUse guard for Bash (ENGINEERING.md section 10).
# Blocks: commits/pushes, GitHub writes, publishing, dependency installs, cloning third-party
# code we may only read (DefiLlama, rivals), mainnet writes, and test runs piped without pipefail.
set -euo pipefail
cmd=$(jq -r '.tool_input.command // empty')
[ -z "$cmd" ] && exit 0

deny() {
  jq -n --arg r "$1" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'
  exit 0
}
has() { printf '%s' "$cmd" | grep -Eqi -- "$1"; }

has '(^|[^[:alnum:]_-])git([[:space:]]+[^;&|[:space:]]+)*[[:space:]]+(commit|push|tag)([[:space:]]|$)' \
  && deny "Agents do not commit, tag or push; the user does (CLAUDE.md)."
has '(^|[^[:alnum:]_-])gh[[:space:]]+(pr|issue|release|repo|gist)[[:space:]]+(create|comment|edit|merge|close|reopen|review|delete|fork|upload)' \
  && deny "No GitHub writes or outreach by agents (G-OUTREACH). Draft the text in drafts/ instead."
has '(^|[^[:alnum:]_-])gh[[:space:]]+api([[:space:]].*)?[[:space:]](-X|--method)[[:space:]]*(POST|PUT|PATCH|DELETE)' \
  && deny "No GitHub API writes by agents (G-OUTREACH)."
has '(^|[^[:alnum:]_-])(npm|pnpm|yarn|cargo)[[:space:]]+publish([[:space:]]|$)' \
  && deny "No package publishing by agents; release is the user's step."
has '(^|[^[:alnum:]_-])(pnpm|npm|yarn)[[:space:]]+(add|i|install)[[:space:]]+[^-[:space:]]' \
  && deny "New dependencies need a contract line and the user's approval (ENGINEERING.md section 9). Ask the Lead."
has '(^|[^[:alnum:]_-])(cargo[[:space:]]+(add|install)|npx[[:space:]]+-y)([[:space:]]|$)' \
  && deny "New dependencies or tools need the user's approval (ENGINEERING.md section 9)."
has '(^|[^[:alnum:]_-])git[[:space:]]+clone[[:space:]].*(defillama|damper|keel|peridot|yarv)' \
  && deny "Upstream and rival code is read through 'gh api .../contents' only, never cloned or run (G-OUTREACH, G-LICENCE)."
if has '(^|[^[:alnum:]_-])stellar[[:space:]]+(contract[[:space:]]+(deploy|invoke|upload|install|extend|restore)|tx[[:space:]]+(send|submit|sign)|keys[[:space:]]+fund)' \
   && ! has '--network[[:space:]=]+(testnet|local|futurenet)'; then
  deny "Stellar CLI writes are allowed only with an explicit --network testnet (G-VALUE, read-only mainnet)."
fi
has '(sendTransaction|submitTransaction|/transactions[[:space:]]*-X[[:space:]]*POST|-d[[:space:]]+.?tx=)' \
  && deny "Never submit a transaction (read-only mainnet). Simulation goes through the read-only fetcher."
if has '(cargo[[:space:]]+(test|nextest|clippy)|(pnpm|npm|yarn)[[:space:]]+(run[[:space:]]+)?(test|check|lint|replay)|node[[:space:]]+--test|scripts/(check|test|lint|replay)[^[:space:]]*\.sh|vitest|playwright[[:space:]]+test)' \
   && has '(^|[^|])\|([^|]|$)' && ! has 'pipefail'; then
  deny "Test or check command piped without 'set -o pipefail' hides failures (ENGINEERING.md principle 1). Prefix 'set -o pipefail;' or write full output to a log."
fi
exit 0
