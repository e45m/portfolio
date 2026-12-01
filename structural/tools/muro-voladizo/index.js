// Herramienta: Muro en voladizo (muro pantalla): estabilidad Rankine y diseño por metro de muro.
import { h, clear, field, grid, card, note, stat, dataTable, tabs, toast } from '../../core/ui.js';
import { svgViewer } from '../../core/viewer.js';
import { Docx } from '../../core/export/docx.js';
import { download, MIME } from '../../core/export/download.js';
import { toDxf, toSvg } from '../../core/draw/drawing.js';
import { BARS } from '../../core/rc/strip.js';
import { n } from '../../core/fmt.js';
import { defaultInput, wallDesign, reinforcement, inputError } from './calc.js';
import { wallScheme } from './draw.js';

const KEY = 'st-muro-voladizo-v1';
const BAR_OPTS = BARS.slice(1).map((b, i) => [i, b.name]);
const tone = (ok) => (ok ? 'ok' : 'bad');

export default {
  mount(host) {
    const inp = defaultInput();
    try { Object.assign(inp, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* ignorar */ }
    const stats = h('div');
    let tabCtl;
    const compute = () => {
      const i = { ...inp }; if (i.tb < i.tt) i.tb = i.tt;
      const err = inputError(i);
      if (err) return { err };
      const o = wallDesign(i); return { i, o, rf: reinforcement(i, o) };
    };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(inp)); } catch (e) { /* ignorar */ } };
    const refresh = () => {
      save(); const c = compute(); clear(stats);
      if (c.err) return void stats.append(note(c.err, 'bad'));
      const { o } = c, allOk = o.okV && o.okD && o.okQ && o.okE && o.chk.every((k) => k.o.flexOk && k.o.shearOk);
      stats.append(h('div', { class: 'stats' }, stat('FS volcamiento', n(o.FSv, 2), tone(o.okV), `requerido ${n(inp.FSv, 1)}`), stat('FS deslizamiento', n(o.FSd, 2), tone(o.okD), `requerido ${n(inp.FSd, 1)}`),
        stat('Excentricidad e', n(o.e, 3) + ' m', o.e <= o.B / 6 ? 'ok' : o.okE ? 'warn' : 'bad', `B/6 = ${n(o.B / 6, 3)}`), stat('q máx', n(o.qmax, 1) + ' kPa', tone(o.okQ), `adm. ${n(inp.qadm, 0)}`), stat('Resultado', allOk ? 'Cumple' : 'Revisar', allOk ? 'ok' : 'bad')),
        ...o.warn.map((w) => note(w, 'warn')));
    };
    const F = (l, k, o = {}) => field(l, inp, k, { ...o, onChange: refresh });

    const tabDatos = () => h('div', {},
      card('Geometría', grid(F('Altura de la pantalla H', 'H', { unit: 'm', step: 0.1 }), F('Espesor de la zapata', 'hf', { unit: 'm', step: 0.05 }), F('Puntera', 'Bt', { unit: 'm', step: 0.05 }), F('Pantalla: espesor corona', 'tt', { unit: 'm', step: 0.01 }),
        F('Pantalla: espesor base', 'tb', { unit: 'm', step: 0.01 }), F('Talón', 'Bh', { unit: 'm', step: 0.05 }), F('Relleno sobre la puntera', 'Df', { unit: 'm', step: 0.05 }))),
      card('Suelo y cargas', grid(F('γ del relleno', 'gs', { unit: 'kN/m³' }), F('φ del relleno', 'phi', { unit: '°' }), F('Inclinación del relleno', 'beta', { unit: '°' }), F('Sobrecarga', 'q', { unit: 'kPa' }), F('φ del suelo base', 'phiFound', { unit: '°' }),
        F('Fricción base-suelo (0 = automática)', 'mu', { step: 0.05 }), F('Capacidad admisible', 'qadm', { unit: 'kPa' }), F('Considerar empuje pasivo', 'passive', { type: 'check' }), F('FS volcamiento requerido', 'FSv', { step: 0.1 }), F('FS deslizamiento requerido', 'FSd', { step: 0.1 }))),
      card('Materiales', grid(F("f'c", 'fc', { unit: 'MPa' }), F('fy', 'fy', { unit: 'MPa' }), F('γ del concreto', 'gc', { unit: 'kN/m³' }), F('Recubrimiento libre (suelo)', 'rec', { unit: 'm', step: 0.01 }))),
      card('Barras (separaciones y despiece)', grid(F('Pantalla, cara del relleno', 'bv', { type: 'select', options: BAR_OPTS }), F('Pantalla, cara frontal', 'bvf', { type: 'select', options: BAR_OPTS }), F('Pantalla, horizontales', 'bh', { type: 'select', options: BAR_OPTS }),
        F('Zapata, inferior', 'bb', { type: 'select', options: BAR_OPTS }), F('Zapata, superior', 'bt', { type: 'select', options: BAR_OPTS }), F('Zapata, longitudinal', 'bl', { type: 'select', options: BAR_OPTS }))),
      stats);

    const rowsOf = (c) => {
      const { i, o, rf } = c, sec = (t) => ({ tone: 'sec', cells: [t, '', ''] }), rows = [];
      rows.push(sec('Empujes (Rankine)'), ['Ka / Kp', `${n(o.Ka, 4)} / ${n(o.Kp, 3)}`, ''], ["Altura del plano virtual H'", n(o.Hp, 2), 'm'], ['Pa (activo)', n(o.Pa, 2), 'kN/m'], ['Pa horizontal / vertical', `${n(o.Pah, 2)} / ${n(o.Pav, 2)}`, 'kN/m'], ['Pq (sobrecarga)', n(o.Pq, 2), 'kN/m']);
      if (i.passive) rows.push(['Pp (pasivo)', n(o.Pp, 2), 'kN/m']);
      rows.push(sec('Estabilidad'), ['Base B', n(o.B, 2), 'm'], ['ΣV / ΣH', `${n(o.sumV, 1)} / ${n(o.sumH, 1)}`, 'kN/m'], ['M resistente / M volcante', `${n(o.Mr, 1)} / ${n(o.Mo, 1)}`, 'kN·m/m'],
        ['FS volcamiento', { t: n(o.FSv, 2), tone: tone(o.okV) }, ''], ['FS deslizamiento', { t: n(o.FSd, 2), tone: tone(o.okD) }, ''], ['x̄ (resultante desde la punta)', n(o.xbar, 3), 'm'],
        ['Excentricidad e', { t: n(o.e, 3), tone: o.e <= o.B / 6 ? 'ok' : o.okE ? 'warn' : 'bad' }, 'm'], ['q máx', { t: n(o.qmax, 1), tone: tone(o.okQ) }, 'kPa'], ['q mín', n(o.qmin, 1), 'kPa']);
      rows.push(sec('Diseño estructural (franja de 1 m)'));
      o.chk.forEach((k, idx) => {
        rows.push([{ t: k.name, tone: 'txt' }, '', '']);
        rows.push(['   Mu / Vu', `${n(k.Mu, 2)} kN·m/m / ${n(k.Vu, 2)} kN/m`, '']);
        rows.push(['   h / d', `${n(k.h * 1000, 0)} / ${n(k.o.d * 1000, 0)}`, 'mm']);
        if (!k.o.flexOk) return void rows.push(['   Flexión', { t: 'Sección insuficiente', tone: 'bad' }, '']);
        rows.push(['   As necesaria', { t: n(k.o.AsNeed, 2), tone: 'ok' }, 'cm²/m']);
        const m = rf.main[idx]; rows.push(['   Refuerzo', `${BARS[m.idx + 1].name} c/${n(m.s, 3)} m`, '']);
        rows.push(['   ΦVc', { t: `${n(k.o.phiVc, 1)}  ${k.o.shearOk ? 'OK' : 'No cumple'}`, tone: tone(k.o.shearOk) }, 'kN/m']);
      });
      rows.push(sec('Refuerzo mínimo'), ...rf.minimum.map((m) => [m.name, `${BARS[m.idx + 1].name} c/${n(m.s, 3)} m`, '']));
      return rows;
    };
    const tabResultados = () => {
      const c = compute(); if (c.err) return note(c.err, 'bad');
      return card('Muro en voladizo', dataTable(['Parámetro', 'Valor', 'Unidad'], rowsOf(c), { scroll: true }),
        note('Cargas mayoradas: 1.6 para empujes y sobrecarga, 1.2 para peso propio, 0.9 para efectos favorables. Sin dentellón; cortante de la puntera a d de la cara.'));
    };
    const tabCroquis = () => {
      const c = compute(); if (c.err) return note(c.err, 'bad');
      const d = wallScheme(c.i, c.o), b = d.bounds(), pad = 250;
      return h('div', {}, note('Rueda del ratón o pellizco para acercar, arrastrar para mover.'),
        svgViewer(toSvg(d, { view: { x0: b.x0 - pad, y0: b.y0 - pad, x1: b.x1 + pad, y1: b.y1 + pad } }), { height: '65vh' }),
        h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => download('croquis_muro.dxf', toDxf(d), MIME.dxf) }, 'Descargar DXF'),
          h('button', { class: 'btn sec', type: 'button', onclick: () => {
            try { sessionStorage.setItem('st-handoff', JSON.stringify({ from: 'muro-voladizo', ...c.rf.handoff })); } catch (e) { /* ignorar */ }
            location.hash = '#/despiece';
          } }, 'Enviar a despiece')));
    };
    const memo = () => {
      const c = compute(); if (c.err) return toast(c.err, 'bad');
      const d = new Docx(), { i } = c;
      d.title('Memoria de cálculo - Muro en voladizo'); d.para('Estabilidad por Rankine y diseño por metro de muro (kN, m, kPa, MPa).');
      d.heading(1, 'Datos');
      d.table([['Dato', 'Valor'], ['H / hf / puntera / talón', `${n(i.H, 2)} / ${n(i.hf, 2)} / ${n(i.Bt, 2)} / ${n(i.Bh, 2)} m`], ['Espesor corona / base', `${n(i.tt, 2)} / ${n(i.tb, 2)} m`], ['γ / φ / β del relleno', `${n(i.gs, 1)} kN/m³ / ${n(i.phi, 0)}° / ${n(i.beta, 0)}°`],
        ['Sobrecarga', n(i.q, 1) + ' kPa'], ['qadm', n(i.qadm, 0) + ' kPa'], ["f'c / fy", `${n(i.fc, 1)} / ${n(i.fy, 0)} MPa`]], [3, 3]);
      let cur = null; const flush = () => { if (cur) d.table([['Parámetro', 'Valor', 'Unidad'], ...cur]); cur = null; };
      for (const row of rowsOf(c)) { const cells = row.cells || row; if (row.tone === 'sec') { flush(); d.heading(1, cells[0]); cur = []; } else cur.push(cells.map((x) => (x && typeof x === 'object' ? x.t : x))); }
      flush(); for (const w of c.o.warn) d.bullet(w);
      download('memoria_muro_voladizo.docx', d.bytes(), MIME.docx);
    };
    tabCtl = tabs([{ label: 'Datos', render: tabDatos }, { label: 'Resultados', render: tabResultados }, { label: 'Croquis', render: tabCroquis }], { key: 'st-muro-tab' });
    host.append(h('div', { class: 'tool-head' }, h('h1', {}, 'Muro en voladizo'), h('p', { class: 'lead' }, 'Muro de contención tipo pantalla: empuje de Rankine con relleno inclinado y sobrecarga, estabilidad y diseño de pantalla, puntera y talón.')),
      tabCtl.el, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => { try { memo(); } catch (e) { toast(e.message, 'bad'); } } }, 'Descargar memoria (.docx)')));
    refresh();
  },
};
