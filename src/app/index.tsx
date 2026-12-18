import { createRoot } from 'react-dom/client';

import { registerServiceWorker } from './lib';
import { initTheme } from './model';
import { App } from './ui/App';

import './styles/global.scss';

initTheme();

createRoot(document.getElementById('container') as HTMLElement).render(<App />);
registerServiceWorker();
