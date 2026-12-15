import * as React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import registerServiceWorker from './registerServiceWorker';

createRoot(document.getElementById('container') as HTMLElement).render(<App />);
registerServiceWorker();
