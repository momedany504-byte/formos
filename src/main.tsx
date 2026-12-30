import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';
import { applyDir } from './i18n/dirManager';
import { useI18nStore } from './i18n/store';
import { registerSW } from './workers/registerSW';
import './styles/globals.css';
import './styles/print.css';

// Apply dir/lang before first paint (no reload on toggle afterwards).
applyDir(useI18nStore.getState().lang);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

registerSW();