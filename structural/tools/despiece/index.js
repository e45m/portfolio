// Herramienta: Despiece de refuerzo (viga, columna, zapata, escalera, peldaño en voladizo, muro en voladizo).
// Datos recibidos de otras herramientas: localStorage 'st-despiece-handoff' = JSON { type, params }.
//   type: 'viga' | 'columna' | 'zapata' | 'escalera' | 'peldano' | 'muro'; params: claves de defaults(type) en m (índices de barra: 0 = #3 … 7 = #10).
import { h, clear, field, grid, card, note, stat, dataTable, toast, store } from '../../core/ui.js';
import { svgViewer } from '../../core/viewer.js';
import { toSvg, toDxf } from '../../core/draw/drawing.js';
import { download, MIME } from '../../core/export/download.js';
import { n } from '../../core/fmt.js';
import { TYPES, defaults, run, withSchedule, scheduleCsv, markDims, markTotalM, markMassKg, totalMassKg, totalLengthM } from './calc.js';
import { nameOfDb, barDbIdx } from '../../core/rc/rebar-sketch.js';

const KEY = 'st-despiece-v1';
const BAR = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i, nameOfDb(barDbIdx(i))]);
// [clave, etiqueta, tipo]: m = metros, i = entero, b = barra
const FIELDS = {
  viga: [['L', 'Luz libre', 'm'], ['ap', 'Ancho del apoyo', 'm'], ['bw', 'Ancho bw', 'm'], ['h', 'Altura h', 'm'], ['rec', 'Recubrimiento', 'm'], ['n1', 'N.º barras inferiores', 'i'], ['i1', 'Barra inferior', 'b'], ['n2', 'N.º barras superiores', 'i'], ['i2', 'Barra superior', 'b'],
    ['n3', 'N.º bastones', 'i'], ['i3', 'Barra de bastones', 'b'], ['Lb', 'Longitud de bastón', 'm'], ['is', 'Barra de estribo', 'b'], ['s1', 'Separación en extremos', 'm'], ['s2', 'Separación en centro', 'm'], ['zs', 'Zona de extremos', 'm']],
  columna: [['H', 'Altura', 'm'], ['b', 'Ancho b', 'm'], ['h', 'Fondo h', 'm'], ['rec', 'Recubrimiento', 'm'], ['nb', 'Barras en cara b', 'i'], ['nh', 'Barras en cara h', 'i'], ['ib', 'Barra longitudinal', 'b'], ['lap', 'Empalme superior', 'm'], ['emb', 'Embebido', 'm'], ['is', 'Barra de estribo', 'b'], ['s1', 'Separación en zonas', 'm'], ['s2', 'Separación en centro', 'm'], ['lo', 'Zona confinada', 'm']],
  zapata: [['B', 'Ancho B', 'm'], ['L', 'Largo L', 'm'], ['h', 'Espesor h', 'm'], ['rec', 'Recubrimiento', 'm'], ['cx', 'Columna cx', 'm'], ['cy', 'Columna cy', 'm'], ['pos', 'Posición (0 centrada, 1 borde, 2 esquina)', 'i'], ['ibx', 'Barra en X', 'b'], ['sx', 'Separación X', 'm'], ['iby', 'Barra en Y', 'b'], ['sy', 'Separación Y', 'm'],
    ['nd', 'N.º barras de arranque', 'i'], ['id', 'Barra de arranque', 'b'], ['lap', 'Empalme', 'm'], ['dX', 'd en X', 'm'], ['dY', 'd en Y', 'm']],
  escalera: [['n', 'N.º contrahuellas', 'i'], ['g', 'Huella', 'm'], ['r', 'Contrahuella', 'm'], ['t', 'Espesor garganta', 'm'], ['Ll', 'Longitud descanso', 'm'], ['tl', 'Espesor descanso', 'm'], ['B', 'Ancho', 'm'], ['ap', 'Apoyo', 'm'], ['hb', 'Altura de viga', 'm'], ['rec', 'Recubrimiento', 'm'], ['im', 'Barra principal', 'b'], ['sm', 'Separación principal', 'm'],
    ['it', 'Barra de temperatura', 'b'], ['st', 'Separación temperatura', 'm'], ['Ln', 'Longitud de bastón', 'm'], ['id', 'Barra de bastón', 'b'], ['sd', 'Separación bastón', 'm']],
  peldano: [['n', 'N.º peldaños', 'i'], ['g', 'Huella', 'm'], ['r', 'Contrahuella', 'm'], ['t', 'Espesor t', 'm'], ['Lv', 'Voladizo', 'm'], ['tw', 'Espesor del muro', 'm'], ['rec', 'Recubrimiento', 'm'], ['nt', 'N.º barras superiores', 'i'], ['it', 'Barra superior', 'b'], ['nb', 'N.º barras inferiores', 'i'], ['ib', 'Barra inferior', 'b'], ['is', 'Barra de estribo', 'b'], ['ss', 'Separación de estribos', 'm']],
  muro: [['H', 'Altura de pantalla', 'm'], ['hf', 'Espesor de zapata', 'm'], ['Bt', 'Puntera', 'm'], ['tt', 'Espesor en corona', 'm'], ['tb', 'Espesor en base', 'm'], ['Bh', 'Talón', 'm'], ['rec', 'Recubrimiento', 'm'], ['iv', 'Barra vertical', 'b'], ['sv', 'Separación vertical', 'm'], ['ivf', 'Barra vertical (cara libre)', 'b'], ['svf', 'Separación cara libre', 'm'],
    ['ih', 'Barra horizontal', 'b'], ['sh', 'Separación horizontal', 'm'], ['ib', 'Barra de puntera', 'b'], ['sb', 'Separación puntera', 'm'], ['it', 'Barra de talón', 'b'], ['st', 'Separación talón', 'm'], ['il', 'Barra longitudinal', 'b'], ['sl', 'Separación longitudinal', 'm']],
};

export default {
  mount(host) {
    const S = { type: 'viga', params: {} };
    try { Object.assign(S, JSON.parse(store.get(KEY) || '{}')); } catch (e) { /* ignorar */ }
    try {
      const hd = store.get('st-despiece-handoff');
      if (hd) { const o = JSON.parse(hd); if (o && TYPES.some((t) => t.id === o.type)) { S.type = o.type; S.params = { ...defaults(o.type), ...o.params }; } try { localStorage.removeItem('st-despiece-handoff'); } catch (e) { /* ignorar */ } }
    } catch (e) { /* ignorar */ }
    try {                                        // formatos de las demás herramientas (sessionStorage 'st-handoff')
      const raw = sessionStorage.getItem('st-handoff');
      if (raw) { const o = fromHandoff(JSON.parse(raw)); if (o) { S.type = o.type; S.params = { ...defaults(o.type), ...o.params }; } sessionStorage.removeItem('st-handoff'); }
    } catch (e) { /* ignorar */ }
    S.params = { ...defaults(S.type), ...S.params };
    const form = h('div'), out = h('div');
    const calc = () => {
      store.set(KEY, JSON.stringify(S));
      let r;
      try { r = run(S.type, S.params); } catch (e) { clear(out).append(note('No se pudo generar el despiece: ' + e.message, 'bad')); return; }
      const d = withSchedule(r), name = S.type;
      clear(out).append(
        ...r.warn.map((w) => note(w, 'warn')),
        h('div', { class: 'stats' }, stat('Marcas', String(r.marks.length)), stat('Longitud total', n(totalLengthM(r), 1) + ' m'), stat('Masa de acero', n(totalMassKg(r), 1) + ' kg', 'warn')),
        card('Cuadro de despiece', dataTable(['Marca', 'Cant.', 'Barra', 'Descripción', 'Tramos [m]', 'L corte [m]', 'L total [m]', 'Masa [kg]'],
          [...r.marks.map((m) => [String(m.mark), String(m.qty), nameOfDb(m.db), { t: m.desc, tone: 'txt' }, markDims(m), n(m.cut / 1000, 2), n(markTotalM(m), 1), n(markMassKg(m), 1)]), ['', '', '', { t: 'TOTAL', tone: 'txt' }, '', '', n(totalLengthM(r), 1), n(totalMassKg(r), 1)]], { scroll: true })),
        card('Planos de despiece', svgViewer(toSvg(d), { height: '520px' }), note('Rueda del ratón o pellizco para acercar, arrastrar para mover.'),
          h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => download(`despiece_${name}.dxf`, toDxf(d), MIME.dxf) }, 'Descargar DXF'), h('button', { class: 'btn sec', type: 'button', onclick: () => download(`despiece_${name}.csv`, scheduleCsv(r), 'text/csv;charset=utf-8') }, 'Descargar CSV'))));
    };
    const build = () => {
      clear(form);
      const F = (l, k, t) => field(l, S.params, k, t === 'b' ? { type: 'select', options: BAR, onChange: calc } : t === 'i' ? { step: 1, onChange: calc } : { unit: 'm', step: 0.01, onChange: calc });
      form.append(card('Elemento', grid(field('Tipo de elemento', S, 'type', { type: 'select', options: TYPES.map((t) => [t.id, t.name]), onChange: (v) => { S.params = defaults(v); build(); calc(); } })),
        grid(...FIELDS[S.type].map(([k, l, t]) => F(l, k, t))),
        h('div', { class: 'actions' }, h('button', { class: 'btn small sec', type: 'button', onclick: () => { S.params = defaults(S.type); build(); calc(); } }, 'Valores por defecto'))));
    };
    host.append(h('div', { class: 'tool-head' }, h('h1', {}, 'Despiece de refuerzo'), h('p', { class: 'lead' }, 'Marcas de barras, longitudes de corte, cuadro de despiece, dibujo de elevación, planta y cortes; exporta DXF y CSV. Admite datos enviados desde las demás herramientas.')), form, out);
    build(); calc();
  },
};

// Convierte los datos enviados por vigas (type 0), columnas (1), zapatas ('footing') y muro ('wall') a { type, params }.
function fromHandoff(o) {
  const pick = (m) => Object.fromEntries(Object.entries(m).filter(([, v]) => o[v] !== undefined).map(([k, v]) => [k, o[v]]));
  if (o.type === 0) return { type: 'viga', params: pick({ bw: 'bbw', h: 'bh', rec: 'brec', n1: 'bn1', i1: 'bi1', n2: 'bn2', i2: 'bi2', n3: 'bn3', is: 'bis', s1: 'bs1', s2: 'bs2', zs: 'bzs' }) };
  if (o.type === 1) return { type: 'columna', params: pick({ b: 'cb', h: 'ch', rec: 'crec', nb: 'cnb', nh: 'cnh', ib: 'cib' }) };
  if (o.type === 'footing') return { type: 'zapata', params: pick({ B: 'fB', L: 'fL', h: 'fh', rec: 'frec', cx: 'fcx', cy: 'fcy', pos: 'fpos', ibx: 'fibx', sx: 'fsx', iby: 'fiby', sy: 'fsy', dX: 'fdX', dY: 'fdY' }) };
  if (o.type === 'wall') return { type: 'muro', params: pick({ H: 'wH', hf: 'whf', Bt: 'wBt', tt: 'wtt', tb: 'wtb', Bh: 'wBh', rec: 'wrec', iv: 'wiv', sv: 'wsv', ivf: 'wivf', svf: 'wsvf', ih: 'wih', sh: 'wsh', ib: 'wib', sb: 'wsb', it: 'wit', st: 'wst', il: 'wil', sl: 'wsl' }) };
  return null;
}
