// SPDX-License-Identifier: Apache-2.0
// Gate badges shown in the header and the hero. Never hidden, never dismissable (DESIGN.md 1.3).
import { GateBadge } from '../ui/kit';

export function Gates() {
  return (
    <>
      <GateBadge kind="mainnet-read-only" />
      <GateBadge kind="unaudited" />
      <GateBadge
        kind="gate"
        gateId="G-OUTREACH"
        state="closed"
        label="Drafts not posted"
        description="Gate G-OUTREACH is closed: nothing has been submitted to DefiLlama. The upstream PR drafts are files for the user to review and post."
      />
      <GateBadge
        kind="not-yet-available"
        label="Dune SQL not run"
        description="The Sushi Stellar and Phoenix drafts query Dune. There is no Dune account here, so that SQL has never run (DLA-010)."
      />
    </>
  );
}
