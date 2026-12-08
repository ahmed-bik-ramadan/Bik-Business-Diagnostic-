import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {preload} from 'react-dom';
import App from './App.tsx';
import '@fontsource/noto-sans-arabic/arabic-400.css';
import '@fontsource/noto-sans-arabic/latin-400.css';
import './index.css';
import { clearBikStorage } from './services/analysisRecovery';

clearBikStorage('localStorage');

if (location.pathname === '/') {
  preload('/assets/fonts/alexandria-arabic-700-normal.woff2', {
    as: 'font',
    type: 'font/woff2',
    crossOrigin: 'anonymous',
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
