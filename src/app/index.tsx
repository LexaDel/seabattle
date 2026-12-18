import { createRoot } from 'react-dom/client';

import { initTheme, registerServiceWorker } from './lib';
import { App } from './ui/App';

import './styles/global.scss';

initTheme();

createRoot(document.getElementById('container') as HTMLElement).render(<App />);
registerServiceWorker();
