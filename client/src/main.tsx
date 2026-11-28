import { createRoot } from 'react-dom/client';
import App, { OfflineNotice } from './app/App.tsx';
import FeedbackHost from './components/FeedbackHost.tsx';
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/service-worker.js', { scope: '/' }).catch(() => {});
}

const rootEl = document.getElementById('app');
if (rootEl) createRoot(rootEl).render(<><OfflineNotice /><FeedbackHost /><App /></>);
