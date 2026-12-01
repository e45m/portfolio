// Herramienta: Losa de puente (refuerzo perpendicular al tráfico y de distribución).
import { h, clear, field, grid, card, note, stat, dataTable, editTable, toast } from '../../core/ui.js';
import { svgViewer } from '../../core/viewer.js';
import { Docx } from '../../core/export/docx.js';
import { download, MIME } from '../../core/export/download.js';
import { toDxf, toSvg } from '../../core/draw/drawing.js';
import { BARS, barDb, barAreaMm2 } from '../../core/rc/strip.js';
import { n } from '../../core/fmt.js';
import { defaultInput, defaultSections, slabLimits, slabSection, sectionSketchData } from './calc.js';
import { slabScheme } from './draw.js';

const KEY = 'st-losa-puente-v1';
const BAR_OPTS = BARS.slice(1).map((b, i) => [i, b.name]);
const tone = (s) => (s === 'ok' ? 'ok' : s === 'bad' ? 'bad' : 'warn');

export default {
  mount(host) {
    const inp = defaultInput(); let secs = defaultSections(), sel = 0;
    try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) { Object.assign(inp, o.inp); if (Array.isArray(o.secs) && o.secs.length) secs = o.secs; sel = o.sel || 0; } } catch (e) { /* ignorar */ }
    const out = h('div'), view = h('div');
    const valid = (s) => [s.d, s.Mu, s.AsProv, s.AsDistProv, s.Vd].every(Number.isFinite) && s.d > 0 && s.AsProv > 0 && s.AsDistProv > 0;

    const calc = () => {
      try { localStorage.setItem(KEY, JSON.stringify({ inp, secs, sel })); } catch (e) { /* ignorar */ }
      const L = slabLimits(inp);
      const rows = secs.filter((s) => Number.isFinite(s.d) && s.d > 0).map((s) => { const r = slabSection(inp, L, s); return { s, r }; });
      clear(out).append(
        h('div', { class: 'stats' }, stat('β1', n(L.beta1, 3)), stat('ρb', n(L.rhoB, 5)), stat('ρmax = 0.75 ρb', n(L.rhoMax, 5)), stat('ρmin', n(L.rhoMin, 5), '', 'máx(0.8√f\'c, 14)/fy'),
          stat('s máx', n(L.smaxMm, 0) + ' mm', '', 'control de fisuración'), stat('Φνc', n(L.phiVc, 1) + ' tonf/m²'), stat('Límite νs', n(L.vsLimit, 1) + ' tonf/m²')),
        card('Verificación por sección', dataTable(['Sección', 'ρ calc.', 'ρ dis.', 'As req.', 'Flexión', 'As dist. req.', 'Distrib.', 'νu [tonf/m²]', 'Cortante'],
          rows.map(({ s, r }) => [s.name, n(r.rho, 5), n(r.rhoDesign, 5), n(r.AsReq, 2), { t: r.flexText, tone: tone(r.flex) }, n(r.AsDistReq, 2), { t: r.distText, tone: tone(r.dist) }, n(r.nuU, 2), { t: r.shearText, tone: tone(r.shear) }]), { scroll: true }),
          note('Unidades del libro: kgf/cm², cm, tonf, tonf·m. Vd se convierte a esfuerzo νu = Vd/(bw·d). ρmin = máx(0.8√f\'c, 14)/fy (corrige el uso de 1.4/fy con fy en kgf/cm²).')));
      drawView(L);
    };
    const drawView = (L) => {
      clear(view);
      const s = secs[Math.min(sel, secs.length - 1)];
      if (!s || !valid(s)) return void view.append(note('Seleccione una sección con datos completos para ver el croquis.', 'warn'));
      const dbMain = barDb(inp.barMain), dbDist = barDb(inp.barDist), sk = { ...sectionSketchData(inp, L, s, dbMain, dbDist, barAreaMm2), dbMain, dbDist };
      const d = slabScheme(inp, s, sk), b = d.bounds(), pad = 120;
      view.append(note('Rueda del ratón o pellizco para acercar, arrastrar para mover.'), svgViewer(toSvg(d, { view: { x0: b.x0 - pad, y0: b.y0 - pad, x1: b.x1 + pad, y1: b.y1 + pad } }), { height: '55vh' }),
        h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => download(`croquis_losa_${s.name}.dxf`, toDxf(d), MIME.dxf) }, 'Descargar DXF')));
    };
    const memo = () => {
      const L = slabLimits(inp), d = new Docx();
      d.title('Memoria de cálculo - Losa de puente'); d.para('Refuerzo perpendicular al tráfico y de distribución en franja de 1 m (kgf/cm², cm, tonf, tonf·m).');
      d.heading(1, 'Parámetros'); d.table([['Parámetro', 'Valor'], ["f'c / fy / Es", `${n(inp.fc, 0)} / ${n(inp.fy, 0)} / ${n(inp.Es, 0)} kgf/cm²`], ['bw', n(inp.bw, 0) + ' cm'], ['Φ flexión / cortante', `${n(inp.phiF, 2)} / ${n(inp.phiV, 2)}`],
        ['β1', n(L.beta1, 3)], ['ρb / ρmax / ρmin', `${n(L.rhoB, 5)} / ${n(L.rhoMax, 5)} / ${n(L.rhoMin, 5)}`], ['s máx', n(L.smaxMm, 0) + ' mm'], ['Φνc', n(L.phiVc, 2) + ' tonf/m²']], [3, 3]);
      d.heading(1, 'Secciones');
      d.table([['Sección', 'd [cm]', 'Mu [tonf·m]', 'As suministrado', 'As req.', 'Flexión', 'As dist. req.', 'Distrib.', 'νu', 'Cortante'],
        ...secs.filter((s) => Number.isFinite(s.d) && s.d > 0).map((s) => { const r = slabSection(inp, L, s); return [s.name, n(s.d, 1), n(s.Mu, 2), n(s.AsProv, 2), n(r.AsReq, 2), r.flexText, n(r.AsDistReq, 2), r.distText, n(r.nuU, 2), r.shearText]; })]);
      download('memoria_losa_puente.docx', d.bytes(), MIME.docx);
    };
    const F = (l, k, o = {}) => field(l, inp, k, { ...o, onChange: calc });
    const selBox = h('select', { onchange: (e) => { sel = +e.target.value; calc(); } });
    const fillSel = () => { clear(selBox).append(...secs.map((s, i) => h('option', { value: i, selected: i === sel }, s.name || `Sección ${i + 1}`))); };
    fillSel();
    host.append(h('div', { class: 'tool-head' }, h('h1', {}, 'Losa de puente'), h('p', { class: 'lead' }, 'Refuerzo perpendicular al tráfico y de distribución en franja de 1 m, con cortante y croquis del bloque de esfuerzos.')),
      card('Materiales y criterios (kgf/cm²)', grid(F("f'c", 'fc', { unit: 'kgf/cm²' }), F('fy', 'fy', { unit: 'kgf/cm²' }), F('Es', 'Es', { unit: 'kgf/cm²' }), F('bw (franja)', 'bw', { unit: 'cm' }), F('Φ flexión', 'phiF', { step: 0.05 }), F('Φ cortante', 'phiV', { step: 0.05 }),
        F('Mu distribución / Mu principal', 'distFraction', { step: 0.01 }), F('ρmin distribución', 'rhoMinDist', { step: 0.0001 }), F('Recubrimiento libre cc', 'ccMm', { unit: 'mm' }),
        F('Barra principal', 'barMain', { type: 'select', options: BAR_OPTS }), F('Barra de distribución', 'barDist', { type: 'select', options: BAR_OPTS }))),
      card('Secciones', editTable([{ key: 'name', label: 'Sección', type: 'text' }, { key: 'd', label: 'd [cm]', type: 'number' }, { key: 'Mu', label: 'Mu [tonf·m]', type: 'number' }, { key: 'AsProv', label: 'As sum. [cm²/m]', type: 'number' },
        { key: 'AsDistProv', label: 'As dist. sum.', type: 'number' }, { key: 'Vd', label: 'Vd [tonf]', type: 'number' }], secs,
        { onChange: () => { fillSel(); calc(); }, newRow: () => ({ name: 'Nueva', d: 16, Mu: 0, AsProv: 5.4, AsDistProv: 5.4, Vd: 0 }) })),
      out, card('Croquis', h('label', { class: 'field' }, h('span', { class: 'lab' }, 'Sección a dibujar'), selBox), view),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => { try { memo(); } catch (e) { toast(e.message, 'bad'); } } }, 'Descargar memoria (.docx)')));
    calc();
  },
};
