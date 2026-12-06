import React from 'react';
import ReactDOM from 'react-dom/client';

// See ADR-004: keep CSS import order (tokens, bundle, legacy-aliases, app)
import './styles/design-system/tokens.css';
import './styles/design-system/bundle.css';
import './styles/legacy-aliases.css';
import './styles/app.css';
import { SN } from './lib/songnodes';
import App from './App';

SN.prefs.init();

// See ADR-005: suppress native context menu on canvas for graph menu
document.addEventListener('contextmenu', (e) => {
  if (e.target instanceof HTMLCanvasElement) e.preventDefault();
});

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
