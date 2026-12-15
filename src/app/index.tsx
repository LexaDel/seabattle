import * as React from 'react';
import { createRoot } from 'react-dom/client';

import { registerServiceWorker } from './lib';
import { App } from './ui/App';

import './styles/global.scss';

createRoot(document.getElementById('container') as HTMLElement).render(<App />);
registerServiceWorker();
