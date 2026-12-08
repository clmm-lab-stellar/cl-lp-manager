// SPDX-License-Identifier: Apache-2.0
import { useEffect } from 'react';
import { BookOpen, ClockCounterClockwise, Gauge } from '@phosphor-icons/react';
import { AppShell, GateBadge } from './ui/kit';
import { href, useRoute } from './lib/route';
import { demo } from './lib/data';
import { Overview } from './views/Overview';
import { PoolView } from './views/PoolView';
import { Backtest } from './views/Backtest';
import { Method } from './views/Method';

export function App() {
  const route = useRoute();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.view, route.view === 'pool' ? route.pool : '']);

  const nav = [
    { label: 'Fleet', href: href.overview, active: route.view === 'overview' || route.view === 'pool', icon: <Gauge aria-hidden /> },
    { label: 'Backtest', href: href.backtest, active: route.view === 'backtest', icon: <ClockCounterClockwise aria-hidden /> },
    { label: 'Method and limits', href: href.method, active: route.view === 'method', icon: <BookOpen aria-hidden /> },
  ];

  return (
    <AppShell
      project={{ name: 'Lending Risk Lab', code: 'LRL', family: 'Markets and liquidity data', href: href.overview }}
      gates={
        <>
          <GateBadge kind="mainnet-read-only" />
          <GateBadge kind="unaudited" />
          <GateBadge
            kind="gate"
            gateId="G-VALUE"
            state="closed"
            description="G-VALUE is closed: this tool never signs or submits a transaction. See docs/GATES.md."
          />
        </>
      }
      nav={nav}
      footer={
        <span className="tabular">
          Data: recorded mainnet capture, ledger {demo.capture.ledger?.toLocaleString('en-US') ?? 'unknown'}, {demo.capture.finishedAt.slice(0, 10)}
        </span>
      }
    >
      {route.view === 'overview' && <Overview />}
      {route.view === 'pool' && <PoolView pool={route.pool} asset={route.asset} />}
      {route.view === 'backtest' && <Backtest />}
      {route.view === 'method' && <Method />}
    </AppShell>
  );
}
