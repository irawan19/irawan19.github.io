import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '../styles/index.css';
import { live, useGame } from '../stores/useGame';
import { App } from './App';
import { startRouter } from './router';

document.documentElement.lang = useGame.getState().lang;
startRouter();
if (import.meta.env.DEV) Object.assign(window, { __game: useGame, __live: live });

const mount = () => createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
// hologram textures are painted with these fonts, so wait briefly for them
const fonts = Promise.all(['500', '600', '700'].map((w) => document.fonts.load(`${w} 32px "Barlow Condensed"`)));
void Promise.race([fonts, new Promise((r) => setTimeout(r, 1500))]).then(mount, mount);
