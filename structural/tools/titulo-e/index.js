// Herramienta: Verificación NSR-10 Título E (casas de uno y dos pisos), independiente del diseño del Título D.
import { h, clear, field, grid, card, note, stat, dataTable, editTable, toast } from '../../core/ui.js';
import { Docx } from '../../core/export/docx.js';
import { download, MIME } from '../../core/export/download.js';
import { n } from '../../core/fmt.js';
import { checkTitleE, defaultInput } from './calc.js';

const KEY = 'st-titulo-e-v1';
const st = (s) => (s === 'OK' ? 'OK' : s === 'FAIL' ? 'NO' : 'N/A');
export default {
  mount(host) {
    let inp = defaultInput();
    try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) inp = { ...inp, ...o }; } catch (x) { /* ignorar */ }
    const out = h('div');
    const rows = (r) => r.items.map((it) => [{ t: it.text, tone: 'txt' }, it.value, it.limit, { t: st(it.status) + (it.verify ? ' *' : ''), tone: it.status === 'OK' ? 'ok' : it.status === 'FAIL' ? 'bad' : '' }]);
    const calc = () => {
      try { localStorage.setItem(KEY, JSON.stringify(inp)); } catch (x) { /* ignorar */ }
      const r = checkTitleE(inp);
      clear(out).append(
        h('div', { class: 'stats' }, stat('Resultado', r.ok ? 'Cumple' : 'No cumple', r.ok ? 'ok' : 'bad'), stat('Ítems que no cumplen', String(r.nFail), r.nFail ? 'bad' : 'ok'), stat('Por contrastar (*)', String(r.nVerify), 'warn'), stat('Alcance', r.applicable ? 'Dentro' : 'Fuera', r.applicable ? 'ok' : 'warn')),
        r.applicable ? '' : note('El proyecto excede el alcance del Título E (pisos o grupo de uso); la verificación es solo informativa.', 'warn'),
        card('Verificación NSR-10 Título E', dataTable(['Ítem', 'Valor', 'Límite', 'Estado'], rows(r), { scroll: true }), h('p', { class: 'help' }, '* Valor por contrastar con el texto oficial del reglamento.')));
    };
    const F = (l, k, o = {}) => field(l, inp, k, { ...o, onChange: calc });
    const memo = () => {
      const r = checkTitleE(inp), d = new Docx();
      d.title('Verificación NSR-10 Título E'); d.para(inp.project || 'Proyecto', true);
      d.para(r.applicable ? 'El proyecto está dentro del alcance básico del Título E.' : 'El proyecto excede el alcance del Título E (pisos o grupo de uso); la verificación es solo informativa.');
      d.table([['Ítem', 'Valor', 'Límite', 'Estado'], ...r.items.map((it) => [it.text, it.value, it.limit, st(it.status) + (it.verify ? ' *' : '')])], [8, 3, 3, 2]);
      d.para('OK / NO = cumple / no cumple. * Valor por contrastar con el texto oficial del reglamento.');
      download('verificacion_titulo_e.docx', d.bytes(), MIME.docx);
    };
    const wallCols = [{ key: 'id', label: 'Muro', type: 'text' }, { key: 'dir', label: 'Dir', type: 'select', options: ['X', 'Y'] }, { key: 'L', label: 'L [m]', type: 'number' },
      { key: 'openArea', label: 'Área aberturas [m²]', type: 'number' }, { key: 'minGap', label: 'Sep. mín. entre aberturas [m]', type: 'number' }, { key: 'minEdge', label: 'Dist. mín. a extremos [m]', type: 'number' }];
    host.append(h('div', { class: 'tool-head' }, h('h1', {}, 'Verificación Título E'), h('p', { class: 'lead' }, 'Verificación simplificada de viviendas de mampostería de uno y dos pisos (NSR-10 Título E). Es independiente del diseño del Título D.')),
      card('Proyecto', grid(F('Proyecto', 'project', { type: 'text' }), F('Aa', 'Aa', { step: 0.01 }), F('Grupo de uso', 'group', { type: 'select', options: [[1, 'I'], [2, 'II'], [3, 'III'], [4, 'IV']] }),
        F('Número de pisos', 'nStories', { step: 1, min: 1 }), F('Viviendas', 'dwellings', { step: 1, min: 1 }), F('Área en planta por piso', 'area', { unit: 'm²' }))),
      card('Muros y materiales', grid(F('Altura de entrepiso mayor', 'storyH', { unit: 'm' }), F('Espesor efectivo t', 't', { unit: 'm', step: 0.01 }), F('Mortero', 'mortarMPa', { unit: 'MPa' }), F('Concreto (confinamiento y cimentación)', 'fcConc', { unit: 'MPa' }),
        F('Corona: ancho', 'coronaB', { unit: 'm', step: 0.01 }), F('Corona: alto', 'coronaH', { unit: 'm', step: 0.01 }))),
      card('Muros', editTable(wallCols, inp.walls, { onChange: calc, newRow: () => ({ id: 'M' + (inp.walls.length + 1), dir: 'X', L: 3, openArea: 0, minGap: 9, minEdge: 9 }), help: 'Sin aberturas o con una sola: use 9 en las distancias.' })),
      out, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => { try { memo(); } catch (x) { toast(x.message, 'bad'); } } }, 'Descargar verificación (.docx)')));
    calc();
  },
};
