import versions from '../versions.json';
export const VERSION = versions[0].version;
const day = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const news = () => `<div class="sp"></div><div class="panel news"><h2 data-h tabindex="-1">Version history</h2>${versions.map((v, i) => `<section><div class="row"><h3>${v.title}</h3>${i ? '' : '<span class="now">You have this</span>'}</div><span class="sm">Version ${v.version}, ${day(v.date)}</span><ul>${v.changes.map(c => `<li>${c}</li>`).join('')}</ul></section>`).join('')}<button class="link" data-do="credits">Credits and licences</button><button class="go pin" data-do="home">Back</button></div>`;
