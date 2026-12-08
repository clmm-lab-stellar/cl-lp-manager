#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Mechanical part of the claims audit (ENGINEERING section 4 step 9, GATES G-NOVELTY).
# Fails on claim words in anything a person reads: READMEs, pitch/demo docs, drafts, web sources.
# A line may opt out with the marker `claims-ok:` and a reason (e.g. quoting a rival's own words).
# The human read of every new string still happens; this only catches the obvious.
set -euo pipefail
cd "$(dirname "$0")/.."
shopt -s nullglob globstar

files=(README.md packages/*/README.md packages/*/PITCH.md packages/*/DEMO.md drafts/**/*.md
       packages/*/drafts/**/*.md packages/*/web/src/**/*.tsx packages/*/web/index.html)
[ -f web/package.json ] && files+=(web/src/**/*.tsx web/index.html)

# Claim patterns (case-insensitive). "first" only in claim forms ("first-ever", "first to", "first and only").
# Lines that negate the claim ("never a guarantee", "until audited", "do not call it the first") pass.
pattern='(\bfirst[- ]ever\b|\bfirst to\b|\bfirst (and|or) only\b|\bthe first (tool|project|platform|scanner|product)\b|\bnovel\b|\b(?<!un)audited\b|\bis safe\b|\bare safe\b|\bguarantee[sd]?\b|\brisk[- ]free\b|\bworld[- ]class\b|\brevolutionary\b|\bunique\b)'
negation='\b(no|not|never|until|unaudited|without|do not|don.t)\b'
hits=$(grep -nPiH "$pattern" "${files[@]}" | grep -v 'claims-ok:' | grep -viP "$negation" || true)
if [ -n "$hits" ]; then
  echo "FAIL: claim words found (fix the wording, or mark a quoted line with 'claims-ok: <reason>'):"
  echo "$hits"
  exit 1
fi
echo "claims check ok (${#files[@]} files)"
