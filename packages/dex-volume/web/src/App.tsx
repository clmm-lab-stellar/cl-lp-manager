// SPDX-License-Identifier: Apache-2.0
// defillama-adapters (DLA) investor demo. Four views behind hash routes so the static build works from any path.
import { useEffect, useState } from 'react';
import { BookOpenText, ChartBar, Broadcast, Scales } from '@phosphor-icons/react';
import { AppShell } from './ui/kit';
import { Gates } from './views/Gates';
import { Overview } from './views/Overview';
import { Method } from './views/Method';
import { LiveSample } from './views/LiveSample';
import { Adapters } from './views/Adapters';

type Route = 'overview' | 'method' | 'live' | 'adapters';
const ROUTES: Record<string, Route> = { '': 'overview', '#/': 'overview', '#/method': 'method', '#/live': 'live', '#/adapters': 'adapters' };

function useRoute(): Route {
  const read = () => ROUTES[window.location.hash] ?? 'overview';
  const [route, setRoute] = useState<Route>(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function App() {
  const route = useRoute();
  const nav = [
    { label: 'Overview', href: '#/', active: route === 'overview', icon: <ChartBar /> },
    { label: 'Method and cross-check', href: '#/method', active: route === 'method', icon: <Scales /> },
    { label: 'Live sample', href: '#/live', active: route === 'live', icon: <Broadcast /> },
    { label: 'Adapters and drafts', href: '#/adapters', active: route === 'adapters', icon: <BookOpenText /> },
  ];
  return (
    <AppShell
      project={{ name: 'defillama-adapters', code: 'DLA', family: 'Markets and liquidity data', href: '#/' }}
      gates={<Gates />}
      nav={nav}
      footer={<span>Not affiliated with DefiLlama.</span>}
    >
      {route === 'overview' && <Overview />}
      {route === 'method' && <Method />}
      {route === 'live' && <LiveSample />}
      {route === 'adapters' && <Adapters />}
    </AppShell>
  );
}
