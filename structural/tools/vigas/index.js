// Herramienta: vigas rectangulares de concreto reforzado (flexión y cortante por secciones).
import { h, clear, field, grid, card, note, stat, editTable, toast, store } from '../../core/ui.js';
import { svgViewer } from '../../core/viewer.js';
import { toSvg, toDxf } from '../../core/draw/drawing.js';
import { Docx } from '../../core/export/docx.js';
import { download, MIME } from '../../core/export/download.js';
import { n } from '../../core/fmt.js';
import { defaultInput, defaultSections, beamLimits, beamSection, stressBlock, handoffBeam } from './calc.js';
import { flexSketch, barDb, barAreaMm2, nameOfDb } from './sketch.js';

const KEY = 'st-vigas-v1';
const BARS = ['#3', '#4', '#5', '#6', '#7', '#8', '#9', '#10'];

export default {
  mount(host) {
    const S = { inp: defaultInput(), rows: defaultSections(), bar: 2, stir: 0, sel: 0, project: '' };
    try { const o = JSON.parse(store.get(KEY) || 'null'); if (o) { Object.assign(S.inp, o.inp); if (Array.isArray(o.rows)) S.rows = o.rows; for (const k of ['bar', 'stir', 'sel', 'project']) if (o[k] != null) S[k] = o[k]; } } catch (e) { /* ignorar */ }
    const lim = h('div'), tbl = h('div'), skBox = h('div'), selBox = h('div');
    const num = (v) => (Number.isFinite(+v) ? +v : NaN);
    let L = null;
    const results = () => {
      L = beamLimits(S.inp);
      return S.rows.map((r) => {
        const s = { Mu: num(r.Mu), AsProv: num(r.AsProv), Vd: num(r.Vd), s: num(r.s), AvProv: num(r.AvProv) };
        return Object.values(s).some(Number.isNaN) || s.s <= 0 ? null : beamSection(S.inp, L, s);
      });
    };
    const tone = (st) => (st === 'ok' ? 'ok' : 'bad');
    const drawAll = () => {
      const res = results();
      store.set(KEY, JSON.stringify(S));
      clear(lim).append(h('div', { class: 'stats' }, stat('β1', n(L.beta1, 3)), stat('Ec', n(L.Ec, 0) + ' MPa'), stat('ρb', n(L.rhoB, 5)), stat('ρmax', n(L.rhoMax, 5)), stat('As,min', n(L.AsMin, 3) + ' cm²'), stat('ρmin', n(L.rhoMin, 5)),
        stat('s máx (C.10-4)', n(L.smaxMm, 0) + ' mm'), stat('ΦVc', n(L.phiVc, 2) + ' kN'), stat('0.33·√f\'c·bw·d', n(L.vc33, 2) + ' kN'), stat('0.5·ΦVc', n(L.halfPhiVc, 2) + ' kN')));
      const head = ['Sección', 'ρ calc', 'ρ dis', 'As req cm²', 'Flexión', 'Vs kN', 's máx m', 'Av req cm²', 'Cortante'];
      clear(tbl).append(h('div', { class: 'tablewrap scroll' }, h('table', { class: 'data' }, h('thead', {}, h('tr', {}, head.map((x) => h('th', {}, x)))),
        h('tbody', {}, S.rows.map((r, i) => { const b = res[i]; const cell = (t, tn2) => h('td', { class: tn2 || '' }, t);
          return h('tr', { class: i === S.sel ? 'sel' : '', style: { cursor: 'pointer' }, onclick: () => { S.sel = i; drawAll(); } }, cell(r.name),
            ...(b ? [cell(n(b.rho, 5)), cell(n(b.rhoDesign, 5)), cell(n(b.AsReq, 2)), cell(b.flexText, tone(b.flexStatus)), cell(n(b.Vs, 2)), cell(n(b.smax, 3)), cell(n(b.AvDesign, 3)), cell(b.shearText, tone(b.shearStatus))] : new Array(8).fill(cell('–'))));
        })))), note('As req y Av req ya incluyen el mínimo. «s máx» limita la separación del refuerzo de tracción por control de fisuración. Pulse una fila para ver su croquis.'));
      drawSketch(res);
    };
    const buildSketch = () => {
      const i = S.inp, r = S.rows[S.sel];
      if (!r || !(i.bw > 0) || !(i.d > 0)) return null;
      const Mu = num(r.Mu), As = num(r.AsProv), s = num(r.s), Av = num(r.AvProv);
      if (Number.isNaN(Mu) || Number.isNaN(As) || As <= 0 || Number.isNaN(s) || s <= 0) return null;
      const db = barDb(S.bar), ds = barDb(S.stir), sb = stressBlock(i, L, As);
      const f = { bw: i.bw * 1000, d: i.d * 1000, ds, dbTens: db, nOther: 2, dbOther: barDb(1) };
      f.h = f.d + i.dp * 1000; f.rec = Math.max(10, i.dp * 1000 - ds - db / 2);
      f.nTens = Math.max(1, Math.ceil((As * 100) / barAreaMm2(db) - 1e-9)); f.tensionBottom = Mu >= 0;
      f.a = sb.a * 1000; f.c = sb.c * 1000; f.epsS = sb.epsS;
      f.fcText = `0.85 f'c = ${n(0.85 * i.fc, 1)} MPa`; f.tText = `T = ${n(sb.T, 1)} kN`;
      const b = results()[S.sel];
      f.title = `Sección ${r.name}  (Mu = ${n(Mu, 1)} kN·m, tracción ${f.tensionBottom ? 'abajo' : 'arriba'})`;
      f.line1 = `As sum = ${n(As, 2)} cm²  →  ${f.nTens} ${nameOfDb(db)}   (As req = ${b && Number.isFinite(b.AsReq) ? n(b.AsReq, 2) : '-'} cm²)`;
      f.line2 = `Estribos ${nameOfDb(ds)} c/${n(s, 3)} m${Number.isNaN(Av) ? '' : `   (Av sum = ${n(Av, 2)} cm²)`}`;
      return { f, d: flexSketch(f) };
    };
    const drawSketch = () => {
      clear(skBox);
      const k = buildSketch();
      if (!k) return skBox.append(note('Seleccione una sección con datos válidos para ver el croquis.'));
      skBox.append(svgViewer(toSvg(k.d), { height: '420px' }), h('div', { class: 'actions' }, h('button', { class: 'btn small', type: 'button', onclick: () => download(`croquis_viga_${S.rows[S.sel].name.replace(/\W+/g, '_')}.dxf`, toDxf(k.d), MIME.dxf) }, 'Descargar DXF'),
        h('button', { class: 'btn small sec', type: 'button', onclick: () => { try { sessionStorage.setItem('st-handoff', JSON.stringify({ from: 'vigas', ...handoffBeam(S.inp, k.f, num(S.rows[S.sel].s), S.bar, S.stir, k.f.tensionBottom, k.f.nTens) })); } catch (e) { /* ignorar */ } location.hash = '#/despiece'; } }, 'Enviar a despiece')));
    };
    const F = (l, k, o = {}) => field(l, S.inp, k, { ...o, onChange: drawAll });
    const boolSel = (l, k, opts) => h('label', { class: 'field' }, h('span', { class: 'lab' }, l), h('select', { onchange: (e) => { S.inp[k] = e.target.value === '1'; drawAll(); } }, opts.map((t, i) => h('option', { value: i, selected: (i === 1) === !!S.inp[k] }, t))));
    const memo = () => {
      const res = results(), i = S.inp, d = new Docx();
      d.title('Memoria de cálculo - vigas rectangulares'); if (S.project) d.para(S.project, true);
      d.heading(1, 'Datos');
      d.table([['Dato', 'Valor'], ["f'c", `${i.fc} MPa`], ['fy', `${i.fy} MPa`], ['bw × d', `${i.bw} × ${i.d} m`], ["d'", `${i.dp} m`], ['ρmax', i.crit === 0 ? '0.75·ρb (C.10.3.3)' : `ρ con εt = ${i.etLim}`], ['Φ flexión / cortante', `${i.phiF} / ${i.phiV}`], ['fyt/fy (estribos)', n(i.fytFactor, 3)]], [3, 2]);
      d.heading(1, 'Parámetros');
      d.table([['Parámetro', 'Valor'], ['β1', n(L.beta1, 3)], ['ρb', n(L.rhoB, 5)], ['ρmax', n(L.rhoMax, 5)], ['As,min', n(L.AsMin, 3) + ' cm²'], ['ρmin', n(L.rhoMin, 5)], ['ΦVc', n(L.phiVc, 2) + ' kN'], ['s máx (C.10-4)', n(L.smaxMm, 0) + ' mm']], [3, 2]);
      d.heading(1, 'Diseño por secciones');
      d.table([['Sección', 'Mu kN·m', 'As sum cm²', 'As req cm²', 'Flexión', 'Vd kN', 's m', 'Av sum cm²', 'Av req cm²', 'Cortante'],
        ...S.rows.map((r, k) => { const b = res[k]; return [r.name, String(r.Mu), String(r.AsProv), b ? n(b.AsReq, 2) : '–', b ? b.flexText : '–', String(r.Vd), String(r.s), String(r.AvProv), b ? n(b.AvDesign, 3) : '–', b ? b.shearText : '–']; })], [2, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
      d.para('Mu: momento último; As sum y Av sum: acero suministrado. Vs = Vd − ΦVc' + (i.vsDividePhi ? ' dividido por Φ.' : ' (sin dividir por Φ).'));
      download('memoria_vigas.docx', d.bytes(), MIME.docx);
    };
    const cols = [{ key: 'name', label: 'Sección', type: 'text' }, { key: 'Mu', label: 'Mu kN·m', type: 'number' }, { key: 'AsProv', label: 'As sum cm²', type: 'number' }, { key: 'Vd', label: 'Vd kN', type: 'number' },
      { key: 's', label: 's (m)', type: 'number' }, { key: 'AvProv', label: 'Av sum cm²', type: 'number' }];
    host.append(h('div', { class: 'tool-head' }, h('h1', {}, 'Vigas rectangulares'), h('p', { class: 'lead' }, 'Flexión y cortante de secciones de vigas de concreto reforzado (NSR-10 / ACI 318). Unidades: kN, m y MPa.')),
      card('Materiales y sección', grid(F('Proyecto', 'project', { type: 'text' }), F("f'c", 'fc', { unit: 'MPa' }), F('fy', 'fy', { unit: 'MPa' }), F('Es', 'Es', { unit: 'MPa' }), F('bw (ancho)', 'bw', { unit: 'm', step: 0.05 }), F('d (alto efectivo)', 'd', { unit: 'm', step: 0.05 }), F("d' (recubrimiento)", 'dp', { unit: 'm', step: 0.005 }))),
      card('Criterios de diseño', grid(
        field('ρmax', S.inp, 'crit', { type: 'select', options: [[0, '0.75·ρb (C.10.3.3)'], [1, 'ρ con εt = límite']], onChange: drawAll }), F('εt límite', 'etLim', { step: 0.001 }),
        boolSel('ρmin', 'halfRhoMin', ['Completo (vigas)', 'Dividido entre 2 (por cara)']),
        F('Recubrimiento libre cc', 'cc', { unit: 'mm' }), F('Φ flexión', 'phiF', { step: 0.05 }), F('Φ cortante', 'phiV', { step: 0.05 }), F('fyt / fy (estribos)', 'fytFactor', { step: 0.01 }),
        boolSel('Vs', 'vsDividePhi', ['Vd − ΦVc', '(Vd − ΦVc) / Φ']))),
      card('Croquis', grid(h('label', { class: 'field' }, h('span', { class: 'lab' }, 'Barra longitudinal'), h('select', { onchange: (e) => { S.bar = +e.target.value; drawAll(); } }, BARS.map((b, i) => h('option', { value: i, selected: i === S.bar }, b)))),
        h('label', { class: 'field' }, h('span', { class: 'lab' }, 'Barra de estribo'), h('select', { onchange: (e) => { S.stir = +e.target.value; drawAll(); } }, BARS.slice(0, 3).map((b, i) => h('option', { value: i, selected: i === S.stir }, b)))))),
      lim, card('Secciones (datos)', editTable(cols, S.rows, { onChange: drawAll, newRow: () => ({ name: 'Nueva', Mu: 0, AsProv: 4, Vd: 0, s: 0.1, AvProv: 1.99 }) })),
      card('Diseño por secciones', tbl), card('Croquis de la sección seleccionada', skBox),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => { try { memo(); } catch (e) { toast(e.message, 'bad'); } } }, 'Descargar memoria (.docx)')));
    drawAll();
  },
};
