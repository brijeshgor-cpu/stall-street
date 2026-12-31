import '@fontsource-variable/gabarito';
import './ui/styles.css';
import { App } from './ui/app';
import { ambience, cue } from './ui/sound';
import { playDay, type Match } from './sim/match';
import { forecast, offerFor } from './sim/weather';

/** For automated tests: a seed and day with this crowd and offer. */
const findDay = (crowd: string, offer: string, temp?: string) => { for (let seed = 1; ; seed++) for (let day = 3; day < 8; day++) if (forecast(seed, day).crowd === crowd && offerFor(seed, day)?.id === offer && (!temp || forecast(seed, day).temp === temp)) return { seed, day }; };

const start = () => { const app = new App(document.querySelector('#scene')!, document.querySelector('#ui')!); if (location.hash === '#test') { (window as any).app = app; (window as any).find = findDay; (window as any).tryDay = (m: Match) => playDay(m, m.you.next).result.stalls[0].moment; (window as any).sounds = { cue, ambience }; } };
// The price boards are drawn with the game's font, so wait for it briefly.
Promise.race([document.fonts.load('800 40px "Gabarito Variable"', '£1.20'), new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(start);
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { /* not allowed here: still playable online */ });
