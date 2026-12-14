import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './app/App';
import { captureInstallPrompt } from './lib/install';
import { registerServiceWorker } from './app/sw-register';

captureInstallPrompt();
registerServiceWorker();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
