// The licences come from the packages themselves, so they always match the versions in the game.
import three from '../../node_modules/three/LICENSE?raw';
import gabarito from '../../node_modules/@fontsource-variable/gabarito/LICENSE?raw';

const safe = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Licence files break lines for wide screens. Join them up so they fit a phone. */
const flow = (s: string) => s.replace(/\r/g, '').replace(/([^\n-])\n(?=[^\n-])/g, '$1 ');
const USED = [{ name: 'Three.js', what: 'draws the 3D street', text: three }, { name: 'Gabarito', what: 'the lettering', text: gabarito }];
export const credits = () => `<div class="sp"></div><div class="panel news"><h2 data-h tabindex="-1">Credits</h2><p>Stall Street is an original game. It’s built with the help of this free, open-source work.</p>${USED.map(u => `<details><summary><b>${u.name}</b>, ${u.what}</summary><pre>${safe(flow(u.text.trim()))}</pre></details>`).join('')}<button class="go pin" data-do="news">Back</button></div>`;
