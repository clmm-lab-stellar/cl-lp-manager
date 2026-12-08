#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Runs every check in the repo, locally and in CI (ENGINEERING.md section 8). Offline: no network.
# A part is skipped only when nothing exists for it; anything that exists but is not wired in fails.
set -euo pipefail
cd "$(dirname "$0")/.."
shopt -s nullglob

echo "== shell syntax"
for f in scripts/*.sh scripts/*/*.sh .claude/hooks/*.sh; do bash -n "$f"; done

echo "== claims"
bash scripts/check-claims.sh

# Recorded demo data must regenerate byte-identical from fixtures (replay, no network).
# Runs first: lending-risk's schema test reads the out/report.json this writes.
echo "== Demo data regenerates unchanged"
pnpm --dir packages/lending-risk run demo:data
pnpm --dir packages/dex-volume run demo:data
pnpm --dir packages/cl-backtest/web run demo:data
git diff --exit-code -- 'packages/*/web/src/data' 'packages/*/web/public' \
  || { echo "FAIL: demo data changed when regenerated from fixtures"; exit 1; }

# TypeScript workspace packages (packages/*).
pkgs=(packages/*/package.json)
if [ ${#pkgs[@]} -gt 0 ]; then
  echo "== TypeScript packages"
  for p in "${pkgs[@]}"; do
    d=$(dirname "$p")
    jq -e '.scripts.check' "$p" >/dev/null || { echo "FAIL: $d has no 'check' script"; exit 1; }
    echo "-- $d"; pnpm --dir "$d" run check
  done
else
  echo "== TypeScript packages: none yet, skipped"
fi

# Per-module web apps (packages/<module>/web, each on its own lockfile, outside the workspace)
# and the console (web/) once it exists.
apps=(packages/*/web/package.json)
[ -f web/package.json ] && apps+=(web/package.json)
if [ ${#apps[@]} -gt 0 ]; then
  echo "== Web apps"
  for p in "${apps[@]}"; do
    d=$(dirname "$p")
    [ -d "$d/node_modules" ] || { echo "FAIL: $d has no node_modules; run 'pnpm --dir $d install --ignore-workspace --frozen-lockfile' first"; exit 1; }
    ran=0
    for s in typecheck test build; do
      if jq -e --arg s "$s" '.scripts[$s]' "$p" >/dev/null; then echo "-- $d: $s"; pnpm --dir "$d" run "$s"; ran=1; fi
    done
    [ "$ran" = 1 ] || { echo "FAIL: $d has no typecheck/test/build script"; exit 1; }
  done
else
  echo "== Web apps: none, skipped"
fi

# Soroban contracts: own workspace, own lockfile (TESTNET ONLY, retired; kept green).
if [ -f contracts/Cargo.toml ]; then
  echo "== Rust contracts (own workspace)"
  (cd contracts && cargo fmt --all -- --check \
    && nice cargo clippy -j 2 --all-targets --offline --locked -- -D warnings \
    && nice cargo test -j 2 --offline --locked)
else
  echo "FAIL: contracts/Cargo.toml missing"; exit 1
fi

echo "== all checks passed"
