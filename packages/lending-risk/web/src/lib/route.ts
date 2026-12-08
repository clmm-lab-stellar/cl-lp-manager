// SPDX-License-Identifier: Apache-2.0
// Hash routing (static build, any host path): #/, #/pool/<id>[/<asset>], #/backtest, #/method.
import { useSyncExternalStore } from 'react';

export type Route =
  | { view: 'overview' }
  | { view: 'pool'; pool: string; asset: string | null }
  | { view: 'backtest' }
  | { view: 'method' };

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'pool' && parts[1]) return { view: 'pool', pool: parts[1], asset: parts[2] ?? null };
  if (parts[0] === 'backtest') return { view: 'backtest' };
  if (parts[0] === 'method') return { view: 'method' };
  return { view: 'overview' };
}

function subscribe(cb: () => void): () => void {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '');
  return parseRoute(hash);
}

export const href = {
  overview: '#/',
  pool: (pool: string, asset?: string) => `#/pool/${pool}${asset ? `/${asset}` : ''}`,
  backtest: '#/backtest',
  method: '#/method',
};
