import '@fontsource-variable/gabarito';
import './ui/styles.css';
import { App } from './ui/app';

const start = () => { const app = new App(document.querySelector('#scene')!, document.querySelector('#ui')!); if (location.hash === '#test') (window as any).app = app; };
// The price boards are drawn with the game's font, so wait for it briefly.
Promise.race([document.fonts.load('800 40px "Gabarito Variable"', '£1.20'), new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(start);
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { /* not allowed here: still playable online */ });
