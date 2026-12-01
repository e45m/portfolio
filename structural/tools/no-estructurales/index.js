// Herramienta: Elementos no estructurales (NSR-10 A.9).
import { h, clear, field, grid, card, note, stat, dataTable, toast } from '../../core/ui.js';
import { Docx } from '../../core/export/docx.js';
import { download, MIME } from '../../core/export/download.js';
import { n } from '../../core/fmt.js';
import { ELEMENTS, SOILS } from './data.js';
import { seismicParams, elementForce, anchorCheck, elementById } from './calc.js';

const KEY = 'st-noestr-v1';
export default {
  mount(host) {
    const s = { project: '', Aa: 0.15, Av: 0.20, soil: 'D', group: 1, hn: 12 };
    const e = { id: 'equipo-r', ap: 1, Rp: 2.5, Wp: 10, hx: 12, zcg: 0.6, base: 0.8, n: 4, Tn: 8, Vn: 6, useAnchors: true };
    try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.assign(s, o.s); Object.assign(e, o.e); } catch (x) { /* ignorar */ }
    const out = h('div');
    const compute = () => {
      const sp = seismicParams(s), F = elementForce(sp, { ...e, hn: s.hn }), A = e.useAnchors ? anchorCheck(F, { ...e }) : null;
      return { sp, F, A };
    };
    const calc = () => {
      try { localStorage.setItem(KEY, JSON.stringify({ s, e })); } catch (x) { /* ignorar */ }
      const { sp, F, A } = compute();
      clear(out).append(
        ...F.warn.map((w) => note(w)),
        h('div', { class: 'stats' }, stat('as = Aa·Fa·I', n(sp.as, 3)), stat('Fa', n(sp.Fa, 2)), stat('I', n(sp.I, 2)), stat('Fp / Wp', n(F.coef, 3)), stat('Fp horizontal', n(F.Fp, 2) + ' kN', 'warn'), stat('Fp vertical (±)', n(F.Fv, 2) + ' kN')),
        h('p', { class: 'formula' }, 'Fp = as · ap · (1 + 2·hx/hn) / Rp · Wp     (0.75·as·Wp ≤ Fp ≤ 4·as·Wp)'),
        A ? card('Anclajes', h('div', { class: 'stats' }, stat('Cortante por anclaje V', n(A.V, 2) + ' kN'), stat('Tracción por anclaje T', n(A.T, 2) + ' kN'), stat('M volcante', n(A.Mo, 2) + ' kN·m'), stat('M estabilizante', n(A.Mr, 2) + ' kN·m'),
          stat('T/Tn + V/Vn', n(A.inter, 2), A.ok ? 'ok' : 'bad', A.ok ? 'cumple' : 'NO CUMPLE')), note(A.overturn ? 'El elemento vuelca sin anclajes: los anclajes toman el par de volcamiento.' : 'Estable sin tracción en los anclajes.', A.overturn ? 'warn' : 'ok')) : '',
      );
    };
    const pick = (id) => { const el = elementById(id); e.id = el.id; e.ap = el.ap; e.Rp = el.Rp; };
    const F = (l, o, k, op = {}) => field(l, o, k, { ...op, onChange: calc });
    const memo = () => {
      const { sp, F: f, A } = compute(), el = elementById(e.id), d = new Docx();
      d.title('Memoria de cálculo - Elementos no estructurales NSR-10 A.9'); d.para(s.project || 'Proyecto', true);
      d.heading(1, 'Datos'); d.table([['Dato', 'Valor'], ['Aa / Av', `${n(s.Aa, 2)} / ${n(s.Av, 2)}`], ['Perfil de suelo / grupo', `${s.soil} / ${s.group}`], ['Fa / I', `${n(sp.Fa, 2)} / ${n(sp.I, 2)}`], ['as = Aa·Fa·I', n(sp.as, 3)], ['Altura de la edificación hn', n(s.hn, 2) + ' m'],
        ['Elemento', el.name], ['ap / Rp', `${n(e.ap, 2)} / ${n(e.Rp, 2)}`], ['Peso Wp', n(e.Wp, 2) + ' kN'], ['Altura de anclaje hx', n(e.hx, 2) + ' m']], [3, 3]);
      d.heading(1, 'Fuerza sísmica'); d.para('Fp = as · ap · (1 + 2·hx/hn) / Rp · Wp, limitada entre 0.75·as·Wp y 4·as·Wp.');
      d.table([['Resultado', 'Valor'], ['Fp/Wp', n(f.coef, 3)], ['Fp horizontal', n(f.Fp, 2) + ' kN'], ['Fp vertical', n(f.Fv, 2) + ' kN']], [3, 2]);
      if (A) { d.heading(1, 'Anclajes'); d.table([['Resultado', 'Valor'], ['V por anclaje', n(A.V, 2) + ' kN'], ['T por anclaje', n(A.T, 2) + ' kN'], ['T/Tn + V/Vn', n(A.inter, 2) + (A.ok ? ' (cumple)' : ' (no cumple)')]], [3, 2]); }
      for (const w of f.warn) d.bullet(w);
      d.para('Valores de ap, Rp y límites de Fp tomados de forma aproximada de A.9.4-A.9.6; verificar contra el texto oficial.');
      download('memoria_no_estructurales.docx', d.bytes(), MIME.docx);
    };
    host.append(h('div', { class: 'tool-head' }, h('h1', {}, 'Elementos no estructurales (NSR-10 A.9)'), h('p', { class: 'lead' }, 'Fuerza sísmica de diseño de elementos arquitectónicos, mecánicos y eléctricos y verificación de sus anclajes.')),
      card('Amenaza y edificio', grid(F('Proyecto', s, 'project', { type: 'text' }), F('Aa', s, 'Aa', { step: 0.01 }), F('Av', s, 'Av', { step: 0.01 }),
        F('Perfil de suelo', s, 'soil', { type: 'select', options: SOILS.map((x) => [x, x]) }), F('Grupo de uso', s, 'group', { type: 'select', options: [[1, 'I'], [2, 'II'], [3, 'III'], [4, 'IV']] }), F('Altura de la edificación hn', s, 'hn', { unit: 'm' }))),
      card('Elemento', grid(field('Tipo de elemento', e, 'id', { type: 'select', options: ELEMENTS.map((x) => [x.id, x.name]), onChange: (v) => { pick(v); calc(); } }),
        F('ap', e, 'ap', { step: 0.5 }), F('Rp', e, 'Rp', { step: 0.5 }), F('Peso Wp', e, 'Wp', { unit: 'kN' }), F('Altura de anclaje hx', e, 'hx', { unit: 'm' })),
        note('ap y Rp se cargan del catálogo y pueden ajustarse. Verificar contra las tablas A.9.5-1 y A.9.6-1.')),
      card('Anclajes', grid(F('Verificar anclajes', e, 'useAnchors', { type: 'check' }), F('Altura del CG sobre la base', e, 'zcg', { unit: 'm' }), F('Base en dirección de la fuerza', e, 'base', { unit: 'm' }), F('Número de anclajes', e, 'n', { step: 1, min: 1 }),
        F('Tracción admisible Tn', e, 'Tn', { unit: 'kN' }), F('Cortante admisible Vn', e, 'Vn', { unit: 'kN' }))),
      out, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => { try { memo(); } catch (x) { toast(x.message, 'bad'); } } }, 'Descargar memoria (.docx)')));
    calc();
  },
};
