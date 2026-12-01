// Herramienta: Zapatas (centrada, excéntrica, excéntrica doble y corrida).
import { h, clear, field, grid, card, note, stat, dataTable, tabs, toast } from '../../core/ui.js';
import { svgViewer } from '../../core/viewer.js';
import { Docx } from '../../core/export/docx.js';
import { download, MIME } from '../../core/export/download.js';
import { toDxf, toSvg } from '../../core/draw/drawing.js';
import { BARS, barDb, barAreaMm2 } from '../../core/rc/strip.js';
import { n } from '../../core/fmt.js';
import { KINDS, KIND_NAME, defaultInput, analyzeFooting, geometryError, detailHandoff } from './calc.js';
import { sketchFooting } from './draw.js';

const KEY = 'st-zapatas-v1';
const BAR_OPTS = BARS.slice(1).map((b, i) => [i, b.name]);
const spacingMm = (db, AsPerM) => (AsPerM <= 0 ? 300 : Math.max(50, Math.min(450, Math.floor((barAreaMm2(db) / 100 / AsPerM) * 100) * 10)));
const tone = (s) => (s === 'ok' ? 'ok' : s === 'bad' ? 'bad' : s === 'warn' ? 'warn' : '');

export default {
  mount(host) {
    const state = { kind: 'centered', by: {} };
    try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && KINDS.includes(o.kind)) Object.assign(state, o); } catch (e) { /* ignorar */ }
    const get = () => (state.by[state.kind] ||= defaultInput(state.kind));
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignorar */ } };
    const body = h('div');
    let tabCtl;

    const compute = () => { const inp = get(), err = geometryError(inp); return { inp, err, r: err ? null : analyzeFooting(inp) }; };
    const geom = (inp, r) => ({ B: inp.B * 1000, L: inp.L * 1000, h: inp.h * 1000, rec: inp.rec * 1000, cx: inp.x * 1000, cy: inp.y * 1000,
      colPos: inp.kind === 'centered' ? 0 : inp.kind === 'eccXY' ? 2 : 1, dbx: barDb(inp.barX), dby: barDb(inp.barY),
      sbx: spacingMm(barDb(inp.barX), inp.AsxProv), sby: spacingMm(barDb(inp.barY), inp.AsyProv), nd: 4, dbd: 15.9, lap: 600 });
    const drawing = (inp, r) => sketchFooting(geom(inp, r), { dX: r.X.d * 1000, dY: r.Y.d * 1000, qmaxX: r.X.qmax, qminX: r.X.qmin, qmaxY: r.Y.qmax, qminY: r.Y.qmin });

    // ---- filas de resultados (compartidas por pantalla y memoria)
    function rowsOf(inp, r) {
      const ecc = inp.kind !== 'centered', dbl = inp.kind === 'eccXY';
      const sec = (t) => ({ tone: 'sec', cells: [t, '', ''] });
      const out = [];
      out.push(sec('Verificación de presiones'));
      out.push(['A = B·L', n(r.A, 3), 'm²']);
      out.push([ecc ? 'ex = (B − x)/2' : 'ex = Muy/Pu', { t: `${n(r.ex, 3)}  (< B/6 = ${n(inp.B / 6, 3)})  ${r.exText}`, tone: tone(r.exStatus) }, 'm']);
      out.push([dbl ? 'ey = (L − y)/2' : 'ey = Mux/Pu', { t: `${n(r.ey, 3)}  (< L/6 = ${n(inp.L / 6, 3)})  ${r.eyText}`, tone: tone(r.eyStatus) }, 'm']);
      if (ecc) { out.push(['P equivalente', n(r.Peq, 2), 'kN']); out.push([dbl ? 'ΔVx' : 'ΔV', n(r.Vx, 2), 'kN']); if (dbl) out.push(['ΔVy', n(r.Vy, 2), 'kN']); }
      out.push([`qu  <  qa = ${n(inp.qa, 1)}`, { t: `${n(r.qu, 2)}  ${r.quText}`, tone: tone(r.quStatus) }, 'kN/m²']);
      out.push(['Pu de diseño', n(r.PdUsed, 2), 'kN']);
      for (const [nm, d, prov] of [['dirección X', r.X, inp.AsxProv], ['dirección Y', r.Y, inp.AsyProv]]) {
        out.push(sec(`Cortante como viga — ${nm}`));
        out.push(['qmax / qmin', `${n(d.qmax, 2)} / ${n(d.qmin, 2)}`, 'kN/m²']); out.push(['d', n(d.d, 3), 'm']); out.push(['Vu', n(d.Vu, 2), 'kN']);
        out.push(['ΦVc', { t: n(d.PhiVc, 2), tone: d.Vu <= d.PhiVc ? 'ok' : 'warn' }, 'kN']); out.push(['0.33·√f\'c·bw·d', n(d.Vc33, 2), 'kN']);
        out.push(['Vs', n(d.Vs, 2), 'kN']); out.push(['s máx', n(d.smax, 3), 'm']); out.push(['Av,min / Av requerido', `${n(d.AvMin, 2)} / ${n(d.AvReq, 2)}`, 'cm²']);
        out.push(['Estribos', { t: d.Vu <= d.PhiVc ? 'No requeridos por cortante' : 'Requeridos', tone: d.Vu <= d.PhiVc ? 'ok' : 'warn' }, '']);
        out.push(sec(`Flexión (por metro) — ${nm}`));
        out.push(['Mu', n(d.Mu, 2), 'kN·m']); out.push(['k = 0.85·f\'c·d', n(d.k, 0), 'kN']); out.push(['As requerido', n(d.As, 3), 'cm²']); out.push(['As,min = 1.4/fy·d', n(d.AsMin, 3), 'cm²']);
        out.push(['As diseño / suministrado', { t: `${n(d.AsDesign, 2)} / ${n(prov, 2)}`, tone: tone(d.flex) }, 'cm²']);
      }
      out.push(sec('Punzonamiento'));
      out.push(['q medio', n(r.qMed, 2), 'kN/m²']); out.push(['Vu', n(r.VuP, 2), 'kN']); out.push(['β = lado largo / corto', n(r.beta, 2), '']); out.push(['bo', n(r.bo, 3), 'm']);
      out.push(['ΦVc (C.11.11.2.1)', { t: `${n(r.PhiVcP, 2)}  ${r.punch === 'ok' ? 'ok' : 'Aumente peralte'}`, tone: tone(r.punch) }, 'kN']);
      if (ecc) {
        out.push(sec('Datos para la viga de amarre'));
        out.push(['Viga X: Mu / Vu', `${n(r.beamMuX, 2)} kN·m / ${n(r.beamVuX, 2)} kN`, '']);
        if (dbl) out.push(['Viga Y: Mu / Vu', `${n(r.beamMuY, 2)} kN·m / ${n(r.beamVuY, 2)} kN`, '']);
      }
      return out;
    }

    // ---- formularios
    const tabDatos = () => {
      const inp = get(), k = inp.kind, cen = k === 'centered', dbl = k === 'eccXY', strip = k === 'strip';
      const F = (l, key, o = {}) => field(l, inp, key, { ...o, onChange: () => { save(); refreshStats(); } });
      return h('div', {},
        card('Materiales y geometría', grid(F("f'c", 'fc', { unit: 'MPa' }), F('fy', 'fy', { unit: 'MPa' }), F('x (columna)', 'x', { unit: 'm', step: 0.05 }), F('y (columna)', 'y', { unit: 'm', step: 0.05 }),
          F('B (zapata)', 'B', { unit: 'm', step: 0.05 }), F('L (zapata)', 'L', { unit: 'm', step: 0.05 }), F('h (espesor)', 'h', { unit: 'm', step: 0.05 }), F('Recubrimiento', 'rec', { unit: 'm', step: 0.01 }),
          F('d(Y) − d(X)', 'dOffsetY', { unit: 'm', step: 0.01 }), cen ? null : F('Luz de viga de amarre X', 'Lvx', { unit: 'm' }), dbl ? F('Luz de viga de amarre Y', 'Lvy', { unit: 'm' }) : null)),
        card('Terreno y cargas (verificación de presión)', grid(F('qa', 'qa', { unit: 'kN/m²' }), F('Pu', 'Pu', { unit: 'kN' }), (cen || k === 'eccX' || strip) ? F('Mux', 'Mux', { unit: 'kN·m' }) : null, cen ? F('Muy', 'Muy', { unit: 'kN·m' }) : null)),
        card('Cargas de diseño del refuerzo', grid(strip ? F('Factor de mayoración', 'feq', { step: 0.1 }) : F('Pu diseño', 'PuD', { unit: 'kN' }), F('Mux diseño', 'MuxD', { unit: 'kN·m' }), (cen || dbl) ? F('Muy diseño', 'MuyD', { unit: 'kN·m' }) : null)),
        card('Criterios y refuerzo adoptado', grid(F('αs punzonamiento', 'alphaS', { hint: '40 interior · 30 borde · 20 esquina' }), F('Φ cortante', 'phiV', { step: 0.05 }), F('Aplicar Φ en punzonamiento', 'phiInPunching', { type: 'check' }),
          F('fyt / fy (estribos)', 'fytFactor', { step: 0.05 }), F('s estribos X', 'sx', { unit: 'm', step: 0.01 }), F('s estribos Y', 'sy', { unit: 'm', step: 0.01 }),
          F('As suministrado X', 'AsxProv', { unit: 'cm²/m' }), F('As suministrado Y', 'AsyProv', { unit: 'cm²/m' }),
          F('Barra X (paralela a B)', 'barX', { type: 'select', options: BAR_OPTS }), F('Barra Y (paralela a L)', 'barY', { type: 'select', options: BAR_OPTS }))),
        stats);
    };
    const stats = h('div');
    const refreshStats = () => {
      const { inp, err, r } = compute();
      clear(stats);
      if (err) return void stats.append(note(err, 'bad'));
      const ok = r.quStatus === 'ok' && r.punch === 'ok' && r.X.flex === 'ok' && r.Y.flex === 'ok';
      stats.append(h('div', { class: 'stats' }, stat('qu / qa', `${n(r.qu, 1)} / ${n(inp.qa, 0)}`, tone(r.quStatus), 'kN/m²'), stat('Punzonamiento', r.punch === 'ok' ? 'Cumple' : 'No cumple', tone(r.punch), `${n(r.VuP, 0)} / ${n(r.PhiVcP, 0)} kN`),
        stat('Flexión X / Y', `${r.X.flex === 'ok' ? 'OK' : 'No'} / ${r.Y.flex === 'ok' ? 'OK' : 'No'}`, r.X.flex === 'ok' && r.Y.flex === 'ok' ? 'ok' : 'bad', 'As suministrado'), stat('Resultado', ok ? 'Cumple' : 'Revisar', ok ? 'ok' : 'bad')),
        r.partialContact ? note('qmin < 0: contacto parcial con el suelo.', 'warn') : '');
    };
    const tabResultados = () => {
      const { inp, err, r } = compute();
      if (err) return note(err, 'bad');
      return card(KIND_NAME[inp.kind], dataTable(['Parámetro', 'Valor', 'Unidad'], rowsOf(inp, r), { scroll: true }), note('Por metro de ancho; momentos en la cara de la columna con la presión lineal de las cuatro esquinas. Estribos y As según el criterio del libro con las correcciones documentadas.'));
    };
    const tabCroquis = () => {
      const { inp, err, r } = compute();
      if (err) return note(err, 'bad');
      const d = drawing(inp, r), b = d.bounds(), pad = 200;
      const root = h('div');
      root.append(note('Rueda del ratón o pellizco para acercar, arrastrar para mover, doble clic para encuadrar.'),
        svgViewer(toSvg(d, { view: { x0: b.x0 - pad, y0: b.y0 - pad, x1: b.x1 + pad, y1: b.y1 + pad } }), { height: '68vh' }),
        h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => download(`croquis_zapata_${inp.kind}.dxf`, toDxf(d), MIME.dxf) }, 'Descargar DXF'),
          h('button', { class: 'btn sec', type: 'button', onclick: () => {
            try { sessionStorage.setItem('st-handoff', JSON.stringify({ from: 'zapatas', ...detailHandoff(inp, r, barAreaMm2, barDb) })); } catch (e) { /* ignorar */ }
            location.hash = '#/despiece';
          } }, 'Enviar a despiece')));
      return root;
    };
    const memo = () => {
      const { inp, err, r } = compute();
      if (err) return toast(err, 'bad');
      const d = new Docx(), rows = rowsOf(inp, r);
      d.title(`Memoria de cálculo - ${KIND_NAME[inp.kind]}`);
      d.para('Verificación de presiones, cortante, punzonamiento y flexión por metro de ancho (unidades: kN, m, MPa).');
      d.heading(1, 'Datos');
      d.table([['Dato', 'Valor'], ["f'c / fy", `${n(inp.fc, 1)} / ${n(inp.fy, 0)} MPa`], ['Columna x × y', `${n(inp.x, 2)} × ${n(inp.y, 2)} m`], ['Zapata B × L × h', `${n(inp.B, 2)} × ${n(inp.L, 2)} × ${n(inp.h, 2)} m`],
        ['Recubrimiento', n(inp.rec, 2) + ' m'], ['qa', n(inp.qa, 1) + ' kN/m²'], ['Pu', n(inp.Pu, 1) + ' kN'], ['Pu de diseño', n(r.PdUsed, 1) + ' kN'], ['As suministrado X / Y', `${n(inp.AsxProv, 2)} / ${n(inp.AsyProv, 2)} cm²/m`]], [3, 3]);
      d.heading(1, 'Resultados');
      let cur = null;
      const flush = () => { if (cur) d.table([['Parámetro', 'Valor', 'Unidad'], ...cur]); cur = null; };
      for (const row of rows) {
        const c = row.cells || row;
        if (row.tone === 'sec') { flush(); d.heading(2, c[0]); cur = []; } else cur.push(c.map((x) => (x && typeof x === 'object' ? x.t : x)));
      }
      flush();
      if (r.partialContact) d.bullet('qmin < 0: contacto parcial con el suelo.');
      d.para('Correcciones respecto al libro: β = lado largo / lado corto en punzonamiento; flexión en Y evaluada con los voladizos de ambos lados; Avmin con el factor correcto.');
      download(`memoria_${inp.kind}.docx`, d.bytes(), MIME.docx);
    };

    const sel = h('select', { onchange: (e) => { state.kind = e.target.value; save(); tabCtl.select(tabCtl.current()); refreshStats(); } }, KINDS.map((k) => h('option', { value: k, selected: k === state.kind }, KIND_NAME[k])));
    tabCtl = tabs([{ label: 'Datos', render: tabDatos }, { label: 'Resultados', render: tabResultados }, { label: 'Croquis', render: tabCroquis }], { key: 'st-zapatas-tab' });
    host.append(h('div', { class: 'tool-head' }, h('h1', {}, 'Zapatas'), h('p', { class: 'lead' }, 'Zapata centrada, excéntrica, excéntrica doble y corrida: presiones, cortante, punzonamiento y flexión. Croquis con planta, cortes y presión del suelo.')),
      card('Tipología', h('label', { class: 'field' }, h('span', { class: 'lab' }, 'Tipo de zapata'), sel)), tabCtl.el,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => { try { memo(); } catch (e) { toast(e.message, 'bad'); } } }, 'Descargar memoria (.docx)'),
        h('button', { class: 'btn sec', type: 'button', onclick: () => { state.by[state.kind] = defaultInput(state.kind); save(); tabCtl.select(tabCtl.current()); refreshStats(); } }, 'Restablecer valores del libro')));
    refreshStats();
  },
};
