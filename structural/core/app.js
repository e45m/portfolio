// Punto de entrada: portada con tarjetas y enrutado por hash (#/<herramienta>).
import { TOOLS } from './registry.js';
import { h, clear, store } from './ui.js';

const app = document.getElementById('app'), crumbs = document.getElementById('crumbs');
let current = null;

function theme(v) { if (v) { document.documentElement.dataset.theme = v; store.set('st-theme', v); } return document.documentElement.dataset.theme; }
theme(store.get('st-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
document.getElementById('theme').onclick = () => theme(theme() === 'dark' ? 'light' : 'dark');

function landing() {
  document.title = 'Herramientas estructurales';
  clear(crumbs);
  clear(app).append(h('div', { class: 'landing' },
    h('h1', {}, 'Herramientas estructurales'),
    h('p', { class: 'lead' }, 'Cálculo y diseño según la NSR-10. Todo se ejecuta en tu navegador: los datos no salen de tu equipo.'),
    h('div', { class: 'cards' }, TOOLS.map((t) => h('a', { class: 'tool-card', href: '#/' + t.id },
      h('span', { class: 'ico' }, t.icon), h('h2', {}, t.title), h('p', {}, t.desc), h('div', { class: 'tags' }, t.tags.map((x) => h('span', { class: 'tag' }, x))))))));
}

async function route() {
  const id = location.hash.replace(/^#\/?/, '').split('/')[0];
  if (current && current.destroy) { try { current.destroy(); } catch (e) { /* ignorar */ } }
  current = null;
  if (!id) return landing();
  const t = TOOLS.find((x) => x.id === id);
  if (!t) return landing();
  document.title = t.title + ' · Herramientas estructurales';
  clear(crumbs).append(h('a', { href: '#/' }, 'Herramientas'), h('span', {}, ' / '), h('strong', {}, t.title));
  clear(app).append(h('p', { class: 'note' }, 'Cargando ' + t.title + '…'));
  try {
    const mod = await t.load();
    const host = h('div', { class: 'tool' });
    clear(app).append(host);
    current = (await (mod.default || mod).mount(host, { tool: t })) || null;
  } catch (e) {
    console.error(e);
    clear(app).append(h('div', { class: 'note bad' }, 'No se pudo cargar la herramienta: ' + e.message + '. Si abriste el archivo con doble clic, sírvelo desde un servidor (los módulos JS no funcionan con file://).'));
  }
}
addEventListener('hashchange', route);
route();
