// SPDX-License-Identifier: Apache-2.0
// Adapters and drafts: what each adapter reads and counts, what each upstream draft is and what was (not) run,
// the draft files themselves, and the open tickets. Draft text is bundled from drafts/ by `pnpm demo:data`.
import { DataTable, GateNotice, PageHeader, StatusLabel, type Column, type Status } from '../ui/kit';
import { DATA, type Venue } from '../lib/data';

function draftStatus(v: Venue): { status: Status; label: string; detail: string } {
  if (!v.draft) return { status: 'skipped', label: 'No draft', detail: 'No public data source, so there is nothing to submit. A question for the team is drafted instead (not sent).' };
  if (v.draft.kind === 'horizon')
    return {
      status: 'pass',
      label: 'Runs on fixtures',
      detail: 'Upstream-shaped draft runs here through local shims on the recorded Horizon pages and returns exactly what the local adapter returns (test/drafts.test.ts). Upstream test runner not run (project rule: no third-party code is executed).',
    };
  return {
    status: 'unknown',
    label: 'SQL never run',
    detail: 'Upstream-shaped draft queries Dune (stellar.history_contract_events). It type-checks; the SQL has never run because there is no Dune account (DLA-010). The event decoding it mirrors is tested on live RPC data.',
  };
}

export function Adapters() {
  const open = DATA.tickets.filter((t) => !t.status.startsWith('DONE'));
  const done = DATA.tickets.length - open.length;
  const ticketCols: Column<(typeof open)[number]>[] = [
    { key: 'id', header: 'Ticket', mono: true, cell: (t) => <span className="whitespace-nowrap">{t.id}</span>, sortValue: (t) => t.id },
    { key: 'title', header: 'Title', cell: (t) => t.title },
    { key: 'status', header: 'Status', cell: (t) => <span className="text-ink-2">{t.status}</span>, hideOnMobile: true },
  ];
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Adapters and drafts"
        lede="Five adapters, four upstream PR drafts. Nothing has been submitted to DefiLlama; the user decides what to post."
      />

      <GateNotice tone="neutral" title="Drafts are files, not submissions (gate G-OUTREACH).">
        The files below follow the layout of DefiLlama/dimension-adapters at commit c0bbb1a8 (read through the GitHub API, 2026-11-03). Local shim modules that make
        them type-check here are never part of a PR. This project is not affiliated with DefiLlama.
      </GateNotice>

      <section aria-labelledby="adapters" className="flex flex-col gap-4">
        <h2 id="adapters" className="text-xl font-semibold tracking-tight text-ink">
          Adapters
        </h2>
        <ul role="list" className="flex flex-col divide-y divide-line rounded-md border border-line bg-surface">
          {DATA.venues.map((v) => {
            const d = draftStatus(v);
            return (
              <li key={v.slug} className="grid grid-cols-1 gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:gap-8">
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-base font-semibold text-ink">{v.name}</h3>
                  <p className="text-xs text-ink-3">{v.kind}</p>
                  <p className="font-mono text-xs text-ink-2">{v.slug}</p>
                  <div className="mt-1 flex flex-col gap-1">
                    <StatusLabel status={v.status === 'works' ? 'pass' : 'skipped'} label={v.status === 'works' ? 'Adapter works' : 'Stub (DLA-007)'} />
                    <StatusLabel status={d.status} label={d.label} />
                  </div>
                </div>
                <div className="flex min-w-0 flex-col gap-3 text-sm">
                  <p className="max-w-prose text-ink-2">{v.methodology}</p>
                  <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-[8rem_minmax(0,1fr)]">
                    <dt className="text-ink-3">Reads</dt>
                    <dd className="text-ink-2">{v.sources.length > 0 ? v.sources.join('; ') : 'No public source found'}</dd>
                    <dt className="text-ink-3">Start date</dt>
                    <dd className="tabular text-ink-2">
                      {v.start}
                      {v.slug === 'stellar-dex' || v.slug === 'stellar-amm' ? ' (oldest full day public Horizon still serves; history source open in DLA-016)' : ''}
                    </dd>
                    <dt className="text-ink-3">Upstream draft</dt>
                    <dd className="text-ink-2">{d.detail}</dd>
                    {v.draft && (
                      <>
                        <dt className="text-ink-3">Files</dt>
                        <dd className="font-mono text-ink-2 break-all">{[...v.draft.files, v.draft.pr].join(', ')}</dd>
                      </>
                    )}
                    {v.doublecounted && (
                      <>
                        <dt className="text-ink-3">Note</dt>
                        <dd className="text-ink-2">Router volume lands on venues already counted, so a listing would be marked double-counted.</dd>
                      </>
                    )}
                  </dl>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="drafts" className="flex flex-col gap-3 border-t border-line pt-8">
        <h2 id="drafts" className="text-xl font-semibold tracking-tight text-ink">
          Draft files
        </h2>
        <p className="max-w-prose text-sm text-ink-2">Exact file contents as committed under drafts/. Open one to read it.</p>
        <div className="flex flex-col gap-2">
          {DATA.drafts.map((f) => (
            <details key={f.path} className="group rounded-md border border-line bg-surface open:bg-surface">
              <summary className="flex cursor-pointer list-none flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-md px-4 py-3 hover:bg-sunken">
                <span className="min-w-0 text-sm font-medium text-ink">{f.title}</span>
                <span className="font-mono text-xs text-ink-3">
                  {f.path}, {f.lines} lines
                </span>
              </summary>
              <pre className="max-h-[32rem] overflow-auto border-t border-line bg-sunken px-4 py-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-ink-2">
                {f.text}
              </pre>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="tickets" className="flex flex-col gap-3 border-t border-line pt-8">
        <h2 id="tickets" className="text-xl font-semibold tracking-tight text-ink">
          Open work
        </h2>
        <DataTable
          caption={`${open.length} open tickets, ${done} done (TASKS.md)`}
          columns={ticketCols}
          rows={open}
          rowKey={(t) => t.id}
          initialSort={{ key: 'id', dir: 'asc' }}
        />
      </section>
    </div>
  );
}
