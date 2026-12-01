// Herramienta: Viento (NSR-10 B.6.4, procedimiento simplificado).
import { h, clear, field, grid, card, note, stat, dataTable, toast } from '../../core/ui.js';
import { Docx } from '../../core/export/docx.js';
import { download, MIME } from '../../core/export/download.js';
import { n } from '../../core/fmt.js';
import { windPressures } from './calc.js';
import { ZONES, ZONE_DESC, SPEEDS, IMPORTANCE } from './data.js';

const KEY = 'st-viento-v1';
export default {
  mount(host) {
    const inp = { V: 100, exposure: 'B', group: 'II', Kzt: 1, h: 6, theta: 0, L: 10, B: 8, project: '' };
    try { Object.assign(inp, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* ignorar */ }
    const out = h('div');
    const calc = () => {
      try { localStorage.setItem(KEY, JSON.stringify(inp)); } catch (e) { /* ignorar */ }
      const r = windPressures(inp);
      const rows = [];
      r.cases.forEach((c) => ZONES.forEach((z, i) => { if (c.kase === 2 && !(i >= 4 && i < 8)) return; rows.push([r.cases.length > 1 ? `Caso ${c.kase}` : '', z, { t: ZONE_DESC[z], tone: 'txt' }, n(c.ps10[i], 2), n(r.factor, 2), { t: n(c.ps[i], 2), tone: c.ps[i] < 0 ? 'warn' : '' }]); }));
      clear(out).append(
        ...r.warnings.map((w) => note(w, 'bad')),
        h('div', { class: 'stats' }, stat('λ', n(r.lambda, 2), '', `exposición ${inp.exposure}, h = ${n(inp.h, 1)} m`), stat('I', n(r.I, 2)), stat('Kzt', n(inp.Kzt, 2)), stat('λ·Kzt·I', n(r.factor, 3)), stat('Dimensión a', n(r.a, 2) + ' m', '', 'ancho de zonas de extremo'),
          stat('Presión máx.', n(Math.max(...r.cases.flatMap((c) => c.ps)), 2) + ' kN/m²', 'warn'), stat('Succión máx.', n(Math.min(...r.cases.flatMap((c) => c.ps)), 2) + ' kN/m²', 'warn')),
        card('Presiones de diseño ps = λ · Kzt · I · ps10', dataTable(['Caso', 'Zona', 'Ubicación', 'ps10 [kN/m²]', 'λ·Kzt·I', 'ps [kN/m²]'], rows, { scroll: true }), note(r.minLoad.text + ' Presión positiva = hacia la superficie; negativa = succión.'),
          h('p', { class: 'formula' }, 'ps = λ · Kzt · I · ps10')),
        card('Cortante horizontal orientativo (viento perpendicular a la cumbrera)', h('div', { class: 'stats' }, stat('Altura de alero he', n(r.base.he, 2) + ' m'), stat('Proyección vertical cubierta', n(r.base.hr, 2) + ' m'), stat('Vw', n(r.base.V, 1) + ' kN', 'warn', 'ancho L perpendicular al viento')),
          note('Suma de presiones horizontales en zonas A, B, C y D sobre la proyección vertical del edificio. Es una estimación; el reglamento exige además verificar el caso de torsión (Fig. B.6.4-2, nota 5).')));
    };
    const F = (l, k, o = {}) => field(l, inp, k, { ...o, onChange: calc });
    const memo = () => {
      const r = windPressures(inp), d = new Docx();
      d.title('Memoria de cálculo - Viento NSR-10 B.6.4'); d.para(inp.project || 'Proyecto', true);
      d.para('Procedimiento simplificado (Método 1) para el sistema principal de resistencia de fuerza de viento: ps = λ · Kzt · I · ps10.');
      d.heading(1, 'Datos'); d.table([['Dato', 'Valor'], ['Velocidad básica V', n(inp.V, 0) + ' km/h'], ['Exposición', inp.exposure], ['Grupo de uso / I', `${inp.group} / ${n(r.I, 2)}`], ['Kzt', n(inp.Kzt, 2)], ['Altura media h', n(inp.h, 2) + ' m'], ['Ángulo de cubierta θ', n(inp.theta, 1) + '°'], ['Dimensiones L × B', `${n(inp.L, 2)} × ${n(inp.B, 2)} m`]], [3, 2]);
      d.heading(1, 'Factores'); d.table([['Factor', 'Valor'], ['λ (altura y exposición)', n(r.lambda, 3)], ['I', n(r.I, 2)], ['λ·Kzt·I', n(r.factor, 3)], ['a', n(r.a, 2) + ' m']], [3, 2]);
      d.heading(1, 'Presiones'); const rows = [['Caso', 'Zona', 'ps10', 'ps [kN/m²]']];
      r.cases.forEach((c) => ZONES.forEach((z, i) => { if (c.kase === 2 && !(i >= 4 && i < 8)) return; rows.push([String(c.kase), z, n(c.ps10[i], 2), n(c.ps[i], 2)]); })); d.table(rows);
      d.para(r.minLoad.text); d.para(`Cortante horizontal orientativo Vw = ${n(r.base.V, 1)} kN.`);
      for (const w of r.warnings) d.bullet(w);
      d.para('Valores de ps10 y λ transcritos de las figuras B.6.4-2/B.6.4-3; verificar contra el texto oficial. Factor de importancia según Tabla B.6.5-1 (verificar).');
      download('memoria_viento.docx', d.bytes(), MIME.docx);
    };
    host.append(h('div', { class: 'tool-head' }, h('h1', {}, 'Viento (NSR-10 Título B)'), h('p', { class: 'lead' }, 'Procedimiento simplificado B.6.4 para edificios bajos (h ≤ 18 m, cubierta plana o a dos aguas con θ ≤ 45°).')),
      card('Sitio y entorno (B.6.3 / B.6.5)', grid(F('Proyecto', 'project', { type: 'text' }),
        F('Velocidad básica V', 'V', { type: 'select', options: [...SPEEDS.map((v) => [v, `${v} km/h`])] }), F('Exposición', 'exposure', { type: 'select', options: [['B', 'B · urbana / suburbana'], ['C', 'C · campo abierto'], ['D', 'D · plano sin obstrucciones']] }),
        F('Grupo de uso', 'group', { type: 'select', options: Object.keys(IMPORTANCE).map((g) => [g, `${g} (I = ${IMPORTANCE[g].toFixed(2)})`]) }), F('Factor topográfico Kzt', 'Kzt', { step: 0.05, min: 1 }))),
      card('Geometría (B.6.4)', grid(F('Altura media h', 'h', { unit: 'm', step: 0.5 }), F('Ángulo de cubierta θ', 'theta', { unit: '°', step: 1 }), F('Longitud L (perpendicular al viento)', 'L', { unit: 'm' }), F('Fondo B (en dirección del viento)', 'B', { unit: 'm' }))),
      out, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => { try { memo(); } catch (e) { toast(e.message, 'bad'); } } }, 'Descargar memoria (.docx)')));
    calc();
  },
};
