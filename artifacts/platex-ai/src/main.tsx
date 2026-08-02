import { createRoot } from 'react-dom/client';
import { setBaseUrl } from '@workspace/api-client-react';

import App from './App';
import './index.css';

/**
 * When running inside a Capacitor WebView (Android / iOS), there is no
 * local server, so relative API URLs like "/api/chat" would resolve to
 * "file:///api/chat" and fail. VITE_API_URL lets the Capacitor build
 * point all API calls at the deployed backend (e.g. https://api.platex.ai).
 *
 * In the standard Replit dev/web build this env var is not set, so
 * setBaseUrl is a no-op and relative URLs continue to work as-is.
 */
const apiBase = import.meta.env['VITE_API_URL'] as string | undefined;
if (apiBase) {
  setBaseUrl(apiBase);
}

createRoot(document.getElementById('root')!).render(<App />);
