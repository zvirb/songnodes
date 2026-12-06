/**
 * Graph module (/graph): the existing DJ interface (Play/Plan) inside the shell.
 * Phase 4 of design-system/19-songnodes-migration.md splits DJInterface into
 * GraphExplorerPage; until then it renders here at full height under AppHeader.
 */
import React, { useEffect } from 'react';
import { usePageHeader } from '../shell/AppShell';
import { useStore } from '../store/useStore';
import { useTokenRefresh } from '../hooks/useTokenRefresh';
import { QuickSearch } from '../components/QuickSearch';
import { readOAuthSessionTokens } from '../components/OAuthCallback';

const DJInterface = React.lazy(() => import('../components/DJInterface').then((m) => ({ default: m.DJInterface })));

/** Hydrates TIDAL tokens from sessionStorage (or migrates legacy localStorage) into the store. */
function useLegacyTokenMigration() {
  useEffect(() => {
    try {
      const store = useStore.getState();
      if (store.musicCredentials.tidal?.accessToken) return;
      const tokens = readOAuthSessionTokens('tidal');
      if (!tokens) return;
      store.credentials.updateCredentials('tidal', {
        ...tokens,
        isConnected: true,
        lastValidated: Date.now(),
      });
    } catch (error) {
      console.error('[Graph] Failed to hydrate OAuth session tokens:', error);
    }
  }, []);
}

const GraphPage: React.FC = () => {
  usePageHeader({ lead: 'Graph', title: 'Adjacency', current: 'graph' });
  useTokenRefresh();
  useLegacyTokenMigration();

  return (
    <main className="sn-graph-route sn-page-graph" id="main" tabIndex={-1}>
      <h1 className="sn-sr">Graph: Adjacency</h1>
      <React.Suspense
        fallback={
          <div className="sn-graph-route__loading" aria-busy="true">
            <span className="sn-spinner" aria-hidden="true" />
            <span>Loading the graph…</span>
          </div>
        }
      >
        <DJInterface />
      </React.Suspense>
      <QuickSearch />
    </main>
  );
};

export default GraphPage;
