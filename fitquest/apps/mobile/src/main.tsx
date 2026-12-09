import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import './styles.css';

/**
 * HashRouter (not BrowserRouter) is deliberate: inside the Android WebView the
 * app is served from file:///android_asset, where path-based routing 404s.
 */
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </React.StrictMode>,
);
