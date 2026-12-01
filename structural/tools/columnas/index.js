// Herramienta: columnas de concreto reforzado, diagramas de interacción ΦPn–ΦMn (rectangular y circular).
import { h, clear, field, grid, card, note, stat, toast, pickFile, store } from '../../core/ui.js';
import { svgViewer } from '../../core/viewer.js';
import { toSvg, toDxf } from '../../core/draw/drawing.js';
import { Docx } from '../../core/export/docx.js';
import { download, MIME } from '../../core/export/download.js';
import { n } from '../../core/fmt.js';
import { handoffRect, UNITS, defaultMaterials, defaultRect, defaultCirc, beta1, computeRect, computeCirc, checkLoad, paramsOk, autoColumnBars, autoCircBars } from './calc.js';
import { LOADS_RECT, LOADS_CIRC } from './loads.js';
import { interactionChart } from './chart.js';
import { Drawing, Layer, colRectSection, colCircSection, tn, nameOfDb } from './sketch.js';
import { barDb, barAreaMm2 } from '../../core/rc/strip.js';

const KEY = 'st-columnas-v1';
const g4 = (v) => Number(Number(v).toPrecision(8)).toString();
const toRows = (L, k) => L.map(([p, mm]) => ({ pu: g4(p / (UNITS.kN.k) * k), mu: g4(mm / (UNITS.kN.k) * k) }));
const num = (s) => { const v = parseFloat(String(s).replace(',', '.')); return Number.isFinite(v) ? v : NaN; };

export default {
  mount(host) {
    const S = { circ: false, unit: 'kN', m: defaultMaterials(), rs: defaultRect(), cs: defaultCirc(), rect: toRows(LOADS_RECT, UNITS.kN.k), circL: toRows(LOADS_CIRC, UNITS.kN.k), project: '' };
    try { const o = JSON.parse(store.get(KEY) || 'null'); if (o) { for (const k of Object.keys(S)) if (o[k] != null) S[k] = typeof S[k] === 'object' && !Array.isArray(S[k]) ? { ...S[k], ...o[k] } : o[k]; } } catch (e) { /* ignorar */ }
    const rows = () => (S.circ ? S.circL : S.rect);
    const save = () => store.set(KEY, JSON.stringify(S));
    const body = h('div');
    let model = null;

    const compute = () => {
      const ok = paramsOk(S.m, S.circ, S.rs, S.cs);
      const curve = ok ? (S.circ ? computeCirc(S.m, S.cs) : computeRect(S.m, S.rs)) : null;
      const k = UNITS[S.unit].k;
      const checks = rows().map((r) => {
        const pu = num(r.pu), mu = num(r.mu);
        return curve && Number.isFinite(pu) && Number.isFinite(mu) ? checkLoad(curve, pu / k, mu / k) : null;
      });
      model = { ok, curve, checks, k };
      return model;
    };

    // ---- croquis con barras escogidas para As = ρ·Ag
    const sketch = () => {
      const d = new Drawing(), ds = barDb(0);
      let info = [];
      if (!S.circ) {
        const rs = S.rs, Ast = rs.rho * rs.b * rs.h;
        const L = autoColumnBars(Ast, rs.b * 10, rs.h * 10, Math.max(15, rs.dp * 10 - ds - 8));
        const cr = { b: rs.b * 10, h: rs.h * 10, ds, cm: true, rec: Math.max(10, rs.dp * 10 - ds - L.db / 2), nb: L.nb, nh: L.nh, db: L.db };
        const th = Math.max(cr.b, cr.h) / 12;
        colRectSection(d, cr, { x: 0, y: 0 }, th);
        d.text({ x: cr.b / 2, y: -7.4 * th }, `As = ρ·b·h = ${tn(Ast, 2)} cm²   (ρ = ${tn(rs.rho, 4)})`, th, Layer.Text);
        d.text({ x: cr.b / 2, y: -8.9 * th }, `Provisto: ${L.n} ${nameOfDb(L.db)} = ${tn(L.areaCm2, 2)} cm²`, th, Layer.Rebar);
        info = [Ast, L.n, nameOfDb(L.db), L.areaCm2];
      } else {
        const cs = S.cs, Ast = (cs.rho * Math.PI * cs.D * cs.D) / 4;
        const { n: nb, idx } = autoCircBars(Ast, cs.D * 10), db = barDb(idx);
        const cc = { D: cs.D * 10, ds, cm: true, n: nb, db, rec: Math.max(10, cs.r * 10 - ds - db / 2) };
        const th = cc.D / 12;
        colCircSection(d, cc, { x: 0, y: 0 }, th);
        d.text({ x: cc.D / 2, y: -7.4 * th }, `As = ρ·Ag = ${tn(Ast, 2)} cm²   (ρ = ${tn(cs.rho, 4)})`, th, Layer.Text);
        d.text({ x: cc.D / 2, y: -8.9 * th }, `Provisto: ${nb} ${nameOfDb(db)} = ${tn((nb * barAreaMm2(db)) / 100, 2)} cm²`, th, Layer.Rebar);
        info = [Ast, nb, nameOfDb(db), (nb * barAreaMm2(db)) / 100];
      }
      return { d, info };
    };

    const fmtCsv = (v) => g4(v);
    const csvLoads = () => `Pu (${UNITS[S.unit].force});Mu (${UNITS[S.unit].moment})\n` + rows().map((r) => `${r.pu};${r.mu}`).join('\n') + '\n';
    const csvCurve = () => {
      const u = UNITS[S.unit], k = u.k;
      return `c (cm);Pn (${u.force});Mn (${u.moment});Phi;Control;PhiPn;PhiMn\n` + model.curve.pts.map((p) => [Number.isFinite(p.c) ? fmtCsv(p.c) : 'inf', fmtCsv(p.Pn * k), fmtCsv(p.Mn * k), fmtCsv(p.phi), p.control, fmtCsv(p.phiPn * k), fmtCsv(p.phiMn * k)].join(';')).join('\n') + '\n';
    };
    const parseCsv = (text) => {
      const out = [];
      for (let line of text.split(/\r?\n/)) {
        const sep = line.includes(';') ? ';' : ' ';
        line = line.replace(/[\t\r]/g, ' ');
        if (sep === ' ') line = line.replace(/,/g, ' ');
        const parts = line.split(sep).map((x) => x.trim()).filter(Boolean);
        if (parts.length >= 2 && Number.isFinite(num(parts[0])) && Number.isFinite(num(parts[1]))) out.push({ pu: g4(num(parts[0])), mu: g4(num(parts[1])) });
      }
      return out;
    };

    // ---- resultados que se actualizan sin perder el foco de los campos
    const resBox = h('div'), tblBox = h('div'), sumBox = h('div');
    const cells = [];
    const stateCells = (c, i) => {
      const r = cells[i]; if (!r) return;
      const ck = model.checks[i];
      if (!ck) { r.ratio.textContent = ''; r.state.textContent = ''; r.state.className = ''; return; }
      if (ck.status === 'out') { r.ratio.textContent = ''; r.state.textContent = 'Fuera de rango'; r.state.className = 'warn'; return; }
      r.ratio.textContent = Number.isFinite(ck.ratio) ? n(ck.ratio, 2) : 's/c';
      r.state.textContent = ck.status === 'ok' ? 'OK' : 'NO CUMPLE'; r.state.className = ck.status === 'ok' ? 'ok' : 'bad';
    };
    const summary = () => {
      const cs = model.checks.filter(Boolean);
      const fails = cs.filter((c) => c.status === 'fail').length, oor = cs.filter((c) => c.status === 'out').length;
      const mx = Math.max(0, ...cs.filter((c) => c.status !== 'out' && Number.isFinite(c.ratio)).map((c) => c.ratio));
      clear(sumBox);
      if (!cs.length) return sumBox.append(note('Sin cargas.'));
      const good = !fails && !oor;
      sumBox.append(note(`${good ? 'TODAS OK' : 'REVISAR'}   máx Mu/ΦMn = ${n(mx, 2)}${fails ? `   no cumplen: ${fails}` : ''}${oor ? `   fuera de rango: ${oor}` : ''}`, good ? 'ok' : 'bad'));
    };
    const chartBox = h('div'), sketchBox = h('div');
    const drawChart = () => {
      clear(chartBox);
      if (!model.ok || !model.curve) return chartBox.append(note('Parámetros geométricos inconsistentes.', 'bad'));
      const u = UNITS[S.unit], k = u.k;
      const loads = rows().map((r, i) => ({ r, ck: model.checks[i] })).filter((x) => Number.isFinite(num(x.r.pu)) && Number.isFinite(num(x.r.mu)))
        .map((x) => ({ x: Math.abs(num(x.r.mu)), y: num(x.r.pu), tone: !x.ck ? 'mute' : x.ck.status === 'ok' ? 'ok' : 'bad' }));
      chartBox.innerHTML = interactionChart({ curve: model.curve.pts.map((p) => ({ x: p.phiMn * k, y: p.phiPn * k })), loads, xLabel: `ΦMn (${u.moment})`, yLabel: `ΦPn (${u.force})` });
    };
    const drawSketch = () => {
      clear(sketchBox);
      if (!model.ok) return;
      const { d } = sketch();
      sketchBox.append(svgViewer(toSvg(d), { height: '360px' }), h('div', { class: 'actions' }, h('button', { class: 'btn small', type: 'button', onclick: () => download(`croquis_columna_${S.circ ? 'circular' : 'rectangular'}.dxf`, toDxf(d), MIME.dxf) }, 'Descargar DXF'),
        S.circ ? '' : h('button', { class: 'btn small sec', type: 'button', onclick: () => {
          const rs = S.rs, L = autoColumnBars(rs.rho * rs.b * rs.h, rs.b * 10, rs.h * 10, Math.max(15, rs.dp * 10 - barDb(0) - 8));
          try { sessionStorage.setItem('st-handoff', JSON.stringify({ from: 'columnas', ...handoffRect(rs, L, Math.max(10, rs.dp * 10 - barDb(0) - L.db / 2)) })); } catch (e) { /* ignorar */ }
          location.hash = '#/despiece';
        } }, 'Enviar a despiece')));
    };
    const drawStats = () => {
      clear(resBox);
      if (!model.ok) return resBox.append(note('Parámetros geométricos inconsistentes: revise recubrimientos y c mín.', 'bad'));
      const u = UNITS[S.unit], k = u.k, Ast = S.circ ? (S.cs.rho * Math.PI * S.cs.D ** 2) / 4 : S.rs.rho * S.rs.b * S.rs.h;
      resBox.append(h('div', { class: 'stats' }, stat('β1', n(beta1(S.m), 2)), stat('As total', n(Ast, 2) + ' cm²'), stat('Po', n(model.curve.Po * k, 1) + ' ' + u.force), stat('ΦPn,máx', n(model.curve.phiPnMax * k, 1) + ' ' + u.force, 'warn')));
    };
    const refresh = () => { compute(); save(); drawStats(); drawChart(); drawSketch(); rows().forEach(stateCells); summary(); };

    const buildTable = () => {
      cells.length = 0; clear(tblBox);
      const u = UNITS[S.unit];
      const tb = h('tbody');
      rows().forEach((r, i) => {
        const ratio = h('td'), state = h('td');
        cells[i] = { ratio, state };
        const inp = (key) => h('input', { type: 'text', inputMode: 'decimal', value: r[key], oninput: (e) => { r[key] = e.target.value; refresh(); } });
        tb.append(h('tr', {}, h('td', { class: 'idx' }, i + 1), h('td', {}, inp('pu')), h('td', {}, inp('mu')), ratio, state,
          h('td', { class: 'act' }, h('button', { class: 'ico', type: 'button', title: 'Eliminar fila', onclick: () => { rows().splice(i, 1); buildTable(); refresh(); } }, '×'))));
      });
      tblBox.append(h('div', { class: 'tablewrap scroll edit tall' }, h('table', { class: 'data' }, h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, `Pu (${u.force})`), h('th', {}, `Mu (${u.moment})`), h('th', {}, 'Mu/ΦMn'), h('th', {}, 'Estado'), h('th'))), tb)));
    };

    const memo = () => {
      compute();
      if (!model.ok) return toast('Parámetros inconsistentes', 'bad');
      const u = UNITS[S.unit], k = u.k, d = new Docx(), { info } = sketch();
      d.title(`Verificación de columna ${S.circ ? 'circular' : 'rectangular'} - diagrama de interacción`); if (S.project) d.para(S.project, true);
      d.heading(1, 'Datos');
      const mats = [['f\'c', `${S.m.fc} kgf/cm²`], ['fy', `${S.m.fy} kgf/cm²`], ['Es', `${S.m.Es} kgf/cm²`], ['εcu', S.m.ecu], ['Φ compresión / tracción', `${S.m.phiC} / ${S.m.phiT}`], ['α (Pn,máx/Po)', S.m.alpha]];
      const geo = S.circ ? [['D', `${S.cs.D} cm`], ['r (al centro de las barras)', `${S.cs.r} cm`], ['ρ', S.cs.rho]] : [['b × h', `${S.rs.b} × ${S.rs.h} cm`], ['d\'', `${S.rs.dp} cm`], ['ρ', S.rs.rho]];
      d.table([['Dato', 'Valor'], ...mats.map(([a, b]) => [a, String(b)]), ...geo.map(([a, b]) => [a, String(b)])], [3, 2]);
      d.heading(1, 'Resultados de la sección');
      d.table([['Resultado', 'Valor'], ['β1', n(beta1(S.m), 3)], ['As total', n(info[0], 2) + ' cm²'], ['Barras sugeridas', `${info[1]} ${info[2]} (${n(info[3], 2)} cm²)`], ['Po', `${n(model.curve.Po * k, 1)} ${u.force}`], ['ΦPn,máx', `${n(model.curve.phiPnMax * k, 1)} ${u.force}`]], [3, 2]);
      d.heading(1, 'Curva de interacción');
      d.table([['c [cm]', `ΦPn [${u.force}]`, `ΦMn [${u.moment}]`, 'Φ', 'Control'], ...model.curve.pts.map((p) => [Number.isFinite(p.c) ? n(p.c, 1) : '∞', n(p.phiPn * k, 1), n(p.phiMn * k, 1), n(p.phi, 3), p.control])], [1, 2, 2, 1, 2]);
      d.heading(1, 'Verificación de cargas');
      d.table([[`Pu [${u.force}]`, `Mu [${u.moment}]`, 'Mu/ΦMn', 'Estado'], ...rows().map((r, i) => { const c = model.checks[i]; return [r.pu, r.mu, c && c.status !== 'out' ? n(c.ratio, 2) : '', !c ? '' : c.status === 'ok' ? 'OK' : c.status === 'fail' ? 'NO CUMPLE' : 'Fuera de rango']; })], [2, 2, 2, 2]);
      d.para('Unidades de cálculo: kgf, cm. Las cargas se comparan con la curva ΦPn–ΦMn interpolando linealmente entre puntos; el tope de ΦPn corresponde a Φ·α·Po.');
      download(`memoria_columna_${S.circ ? 'circular' : 'rectangular'}.docx`, d.bytes(), MIME.docx);
    };

    const F = (l, o, k, op = {}) => field(l, o, k, { ...op, onChange: refresh });
    const secFields = h('div');
    const buildSec = () => {
      clear(secFields);
      secFields.append(S.circ
        ? grid(F('D (diámetro)', S.cs, 'D', { unit: 'cm' }), F('r (recubrimiento al centro de barras)', S.cs, 'r', { unit: 'cm' }), F('ρ (cuantía)', S.cs, 'rho', { step: 0.001 }), F('c mín (ajuste X)', S.cs, 'cMin', { unit: 'cm' }))
        : grid(F('b (ancho)', S.rs, 'b', { unit: 'cm' }), F('h (alto)', S.rs, 'h', { unit: 'cm' }), F('d\' (recubrimiento)', S.rs, 'dp', { unit: 'cm' }), F('ρ (cuantía)', S.rs, 'rho', { step: 0.001 }), F('c mín (ajuste)', S.rs, 'cMin', { unit: 'cm' })));
    };
    const setUnit = (u) => {
      const ratio = UNITS[u].k / UNITS[S.unit].k;
      for (const r of [...S.rect, ...S.circL]) for (const key of ['pu', 'mu']) { const v = num(r[key]); if (Number.isFinite(v)) r[key] = g4(v * ratio); }
      S.unit = u; buildTable(); refresh();
    };
    const setType = (circ) => { S.circ = circ; buildSec(); buildTable(); refresh(); };
    const unitSel = h('select', { onchange: (e) => setUnit(e.target.value) }, Object.keys(UNITS).map((u) => h('option', { value: u, selected: u === S.unit }, u)));
    const typeSel = h('select', { onchange: (e) => setType(e.target.value === 'circ') }, h('option', { value: 'rect', selected: !S.circ }, 'Rectangular'), h('option', { value: 'circ', selected: S.circ }, 'Circular'));

    host.append(h('div', { class: 'tool-head' }, h('h1', {}, 'Columnas: diagramas de interacción'), h('p', { class: 'lead' }, 'Curva ΦPn–ΦMn de columnas rectangulares y circulares de concreto reforzado y verificación de cargas Pu, Mu. Cálculo en kgf y cm; resultados en la unidad elegida.')),
      card('Proyecto y unidades', grid(F('Proyecto', S, 'project', { type: 'text' }), h('label', { class: 'field' }, h('span', { class: 'lab' }, 'Tipo de sección'), typeSel), h('label', { class: 'field' }, h('span', { class: 'lab' }, 'Unidades de fuerza'), unitSel))),
      card('Materiales', grid(F('f\'c', S.m, 'fc', { unit: 'kgf/cm²' }), F('fy', S.m, 'fy', { unit: 'kgf/cm²' }), F('Es', S.m, 'Es', { unit: 'kgf/cm²' }), F('εcu (def. máx. del concreto)', S.m, 'ecu', { step: 0.0005 }),
        F('Φ tracción', S.m, 'phiT', { step: 0.05 }), F('Φ compresión', S.m, 'phiC', { step: 0.05 }), F('α (Pn,máx / Po)', S.m, 'alpha', { step: 0.05, hint: '0.80 estribos / 0.85 espiral' }))),
      card('Sección', secFields), resBox,
      h('div', { class: 'two' }, card('Diagrama de interacción', chartBox), card('Sección', sketchBox)),
      card('Cargas (Pu, Mu)', h('div', { class: 'actions' },
        h('button', { class: 'btn small', type: 'button', onclick: () => { rows().push({ pu: '0', mu: '0' }); buildTable(); refresh(); } }, '+ Agregar'),
        h('button', { class: 'btn small', type: 'button', onclick: () => { rows().length = 0; buildTable(); refresh(); } }, 'Limpiar'),
        h('button', { class: 'btn small', type: 'button', onclick: () => { const L = toRows(S.circ ? LOADS_CIRC : LOADS_RECT, UNITS[S.unit].k); rows().splice(0, rows().length, ...L); buildTable(); refresh(); } }, 'Cargas de ejemplo'),
        h('button', { class: 'btn small', type: 'button', onclick: async () => { const f = await pickFile('.csv,.txt,text/plain'); if (!f) return; const r = parseCsv(f.data); rows().splice(0, rows().length, ...r); buildTable(); refresh(); toast(`Cargadas ${r.length} filas de ${f.name}`); } }, 'Cargar CSV'),
        h('button', { class: 'btn small', type: 'button', onclick: () => download('cargas.csv', csvLoads(), MIME.txt) }, 'Guardar CSV'),
        h('button', { class: 'btn small', type: 'button', onclick: () => { if (model.ok) download('curva.csv', csvCurve(), MIME.txt); } }, 'Exportar curva (CSV)')), sumBox, tblBox),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => { try { memo(); } catch (e) { toast(e.message, 'bad'); } } }, 'Descargar memoria (.docx)')), body);
    buildSec(); buildTable(); refresh();
  },
};
