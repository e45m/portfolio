// Herramienta: ganchos estándar y longitudes de desarrollo / traslapo (NSR-10 C.12). Unidades: mm y MPa.
import { h, clear, field, grid, card, note, dataTable, toast, store } from '../../core/ui.js';
import { svgViewer } from '../../core/viewer.js';
import { toSvg, toDxf } from '../../core/draw/drawing.js';
import { Docx } from '../../core/export/docx.js';
import { download, MIME } from '../../core/export/download.js';
import { n } from '../../core/fmt.js';
import { defaultInput, anchorTable } from './calc.js';
import { hooksSketch } from './sketch.js';
import { BARS } from '../../core/rc/strip.js';

const KEY = 'st-anclajes-v1';
export default {
  mount(host) {
    const S = { a: defaultInput(), sel: 3, project: '' };
    try { const o = JSON.parse(store.get(KEY) || 'null'); if (o) { Object.assign(S.a, o.a); if (o.sel != null) S.sel = o.sel; if (o.project != null) S.project = o.project; } } catch (e) { /* ignorar */ }
    const out = h('div'), skBox = h('div');
    const head = ['Barra', 'db mm', 'Gancho 180°', 'Gancho 90°', 'Estribo 90°', 'Estribo 135°', 'ld/db inf.', 'ld inf. mm', 'ld/db sup.', 'ld sup. mm', 'ld/db gral', 'ld gral mm'];
    const row = (t) => [t.name, n(t.db, 1), n(t.h180, 1), n(t.h90, 1), n(t.e90, 1), n(t.e135, 1), n(t.rBot, 1), n(t.ldBot, 0), n(t.rTop, 1), n(t.ldTop, 0), n(t.rGen, 1), n(t.ldGen, 0)];
    const draw = () => {
      store.set(KEY, JSON.stringify(S));
      const T = anchorTable(S.a);
      clear(out).append(card('Extensiones rectas de ganchos (mm) y longitudes de desarrollo (mm)', h('div', { class: 'tablewrap scroll' }, h('table', { class: 'data' }, h('thead', {}, h('tr', {}, head.map((x) => h('th', {}, x)))),
        h('tbody', {}, T.map((t, i) => h('tr', { class: i === S.sel ? 'sel' : '', style: { cursor: 'pointer' }, onclick: () => { S.sel = i; draw(); } }, row(t).map((c) => h('td', {}, c))))))),
        note('Las extensiones son longitudes rectas después de la curva; no incluyen el diámetro de doblez. Pulse una fila para ver el croquis de la barra.')),
      card('Criterios', dataTable(['Concepto', 'Expresión'], [['Gancho 180°', '4·db, mín. 65 mm'], ['Gancho 90°', '12·db'], ['Estribo 90°', '6·db (hasta #5), 12·db (#6 y mayores)'], ['Estribo 135°', '6·db, mín. 75 mm'],
        ['Desarrollo simplificado', 'ld/db = fy·ψt·ψe / (2.1·λ·√f\'c); 1.7 en lugar de 2.1 desde #7'], ['Desarrollo general', 'ld/db = fy·ψt·ψe·ψs / (1.1·λ·√f\'c·c), c = (cb+Ktr)/db ≤ 2.5, Ktr = 40·Atr/(s·n)'], ['ψs', '0.8 hasta #6, 1.0 desde #7'], ['Límites', 'ψt·ψe ≤ 1.7; ld ≥ 300 mm']], { scroll: true })));
      clear(skBox);
      const t = BARS[S.sel], d = hooksSketch(t.db, t.name);
      skBox.append(svgViewer(toSvg(d), { height: '340px' }), h('div', { class: 'actions' }, h('button', { class: 'btn small', type: 'button', onclick: () => download(`croquis_ganchos_${t.name.replace('#', 'N')}.dxf`, toDxf(d), MIME.dxf) }, 'Descargar DXF')));
    };
    const F = (l, k, o = {}) => field(l, S.a, k, { ...o, onChange: draw });
    const memo = () => {
      const T = anchorTable(S.a), a = S.a, d = new Docx();
      d.title('Memoria de cálculo - ganchos y longitudes de desarrollo'); if (S.project) d.para(S.project, true);
      d.heading(1, 'Datos');
      d.table([['Dato', 'Valor'], ['fy', `${a.fy} MPa`], ["f'c", `${a.fc} MPa`], ['ψt inferiores / superiores', `${a.psiTbottom} / ${a.psiTtop}`], ['ψe', String(a.psiE)], ['λ', String(a.lambda)], ['cb', `${a.cb} mm`], ['Atr', `${a.Atr} mm²`], ['s / n', `${a.s} mm / ${a.n}`], ['ψt, ψe (general)', `${a.psiTgen}, ${a.psiEgen}`]], [3, 2]);
      d.heading(1, 'Resultados');
      d.table([head, ...T.map(row)], new Array(12).fill(1));
      d.para('Extensiones rectas después de la curva. ld mínimo 300 mm; ψt·ψe ≤ 1.7.');
      download('memoria_anclajes.docx', d.bytes(), MIME.docx);
    };
    host.append(h('div', { class: 'tool-head' }, h('h1', {}, 'Ganchos y desarrollo'), h('p', { class: 'lead' }, 'Extensiones de ganchos estándar, doblado de estribos y longitudes de desarrollo y traslapo de barras (NSR-10 C.12).')),
      card('Materiales', grid(F('Proyecto', 'project', { type: 'text' }), F('fy', 'fy', { unit: 'MPa' }), F("f'c", 'fc', { unit: 'MPa' }))),
      card('Ecuación simplificada (C.12.2.2)', grid(F('ψt barras inferiores', 'psiTbottom', { step: 0.1 }), F('ψt barras superiores', 'psiTtop', { step: 0.1 }), F('ψe (epóxico)', 'psiE', { step: 0.1 }), F('λ (concreto liviano)', 'lambda', { step: 0.05 }))),
      card('Ecuación general (C.12.2.3)', grid(F('cb', 'cb', { unit: 'mm' }), F('Atr (estribos en s)', 'Atr', { unit: 'mm²' }), F('s (separación)', 's', { unit: 'mm' }), F('n (barras desarrolladas)', 'n', { step: 1 }), F('ψt', 'psiTgen', { step: 0.1 }), F('ψe', 'psiEgen', { step: 0.1 }))),
      out, card('Croquis de ganchos', skBox),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => { try { memo(); } catch (e) { toast(e.message, 'bad'); } } }, 'Descargar memoria (.docx)')));
    draw();
  },
};
