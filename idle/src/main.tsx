import { createRoot } from 'react-dom/client';
import { App } from './ui/App.tsx';
import './ui/style.css';
import { registerWorker } from './ui/pwa.ts';

createRoot(document.getElementById('root')!).render(<App />);

if (import.meta.env.PROD) addEventListener('load', registerWorker);
