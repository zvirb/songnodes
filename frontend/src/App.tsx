import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './shell/AppShell';
import { getAppRoutes } from './routes/registry';

const OAuthCallback = React.lazy(() => import('./components/OAuthCallback'));

const PageLoading: React.FC = () => (
  <main className="sn-page__main" id="main" tabIndex={-1} aria-busy="true">
    <div className="sn-loading-state" aria-busy="true" data-slow>
      <div className="sn-card sn-loading-state__tiles" style={{ minHeight: '120px' }}>
        <span className="sn-skel" style={{ '--w': '40%', '--h': '1.75rem' } as React.CSSProperties} />
        <span className="sn-skel" style={{ '--w': '70%' } as React.CSSProperties} />
      </div>
      <p className="sn-loading-state__msg" role="status">Loading page…</p>
    </div>
  </main>
);

const App: React.FC = () => {
  const routes = getAppRoutes();

  return (
    <BrowserRouter>
      <React.Suspense fallback={<PageLoading />}>
        <Routes>
          {/* See ADR-003: OAuth callbacks render outside AppShell for pop-up windows */}
          <Route path="/callback/spotify" element={<OAuthCallback />} />
          <Route path="/oauth/callback" element={<OAuthCallback />} />
          <Route path="/callback/:service" element={<OAuthCallback />} />
          <Route element={<AppShell />}>
            {routes.map((route, i) => {
              const suspended = <React.Suspense fallback={<PageLoading />}>{route.element}</React.Suspense>;
              if (route.path === '/') {
                return <Route key="index" index element={suspended} />;
              }
              let childPath = route.path;
              if (childPath.startsWith('/') && childPath !== '/') {
                childPath = childPath.slice(1);
              }
              return <Route key={route.path || i} path={childPath} element={suspended} />;
            })}
          </Route>
        </Routes>
      </React.Suspense>
    </BrowserRouter>
  );
};

export default App;
