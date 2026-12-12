import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { escapeLineInAppBrowser } from './platform';

escapeLineInAppBrowser();

createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);
