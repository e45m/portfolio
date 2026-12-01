// Herramienta: Escaleras de concreto reforzado (cinco tipologías). kN, m, kPa, MPa.
import { h, clear, field, grid, card, note, stat, dataTable, toast, store } from '../../core/ui.js';
import { svgViewer } from '../../core/viewer.js';
import { toSvg, toDxf } from '../../core/draw/drawing.js';
import { Docx } from '../../core/export/docx.js';
import { download, MIME } from '../../core/export/download.js';
import { n } from '../../core/fmt.js';
import { stairDesign, stairTypeName } from '../../core/rc/stair.js';
import { stairScheme } from '../../core/rc/stair-draw.js';
import { BARS, barAreaMm2, barSpacing } from '../../core/rc/strip.js';

const KEY = 'st-escaleras-v1';
const BAR_OPTS = BARS.slice(1).map((b, i) => [i, b.name]);
const TYPES = [0, 1, 2, 3, 4].map((i) => [i, stairTypeName(i)]);
const DEF = { type: 0, fc: 21, fy: 420, g: 0.28, r: 0.175, n: 10, B: 1.2, t: 0.15, Ll: 1.2, tl: 0.15, fin: 1, live: 3, rec: 0.025, bz: 0.25, hz: 0.4, gc: 24, bar: 2, project: '' };

export default {
  mount(host) {
    const S = { ...DEF };
    try { Object.assign(S, JSON.parse(store.get(KEY) || '{}')); } catch (e) { /* ignorar */ }
    const out = h('div'), sk = h('div');
    const dbm = () => BARS[S.bar + 1].db / 1000;
    const compute = () => stairDesign(S);
    const rows = (o) => o.chk.map((c) => {
      const Ab = barAreaMm2(BARS[S.bar + 1].db), ok = c.o.flexOk && c.o.shearOk;
      const per = c.unit === 'por m de ancho' ? 1 : c.b;
      const sug = Number.isFinite(c.o.AsNeed) ? (c.unit === 'por m de ancho' ? `${BARS[S.bar + 1].name} c/${n(barSpacing(c.o.AsNeed, Ab), 3)} m` : `${Math.max(2, Math.ceil((c.o.AsNeed * 100) / Ab))} ${BARS[S.bar + 1].name}`) : '—';
      return [{ t: c.name, tone: 'txt' }, c.unit, n(c.Mu, 2), n(c.Vu, 1), n(c.o.AsNeed, 2), n(c.o.AsMin, 2), n(c.o.phiVc, 1), sug, { t: ok ? 'OK' : 'REVISAR', tone: ok ? 'ok' : 'bad' }];
    });
    const calc = () => {
      store.set(KEY, JSON.stringify(S));
      const o = compute(), two = 2 * S.r + S.g;
      clear(out).append(
        ...o.warn.map((w) => note(w, 'warn')),
        h('div', { class: 'stats' }, stat('Ángulo', n((o.theta * 180) / Math.PI, 1) + '°'), stat('2r + g', n(two * 1000, 0) + ' mm', two >= 0.6 && two <= 0.64 ? 'ok' : 'warn'), stat('Proyección', n(o.run, 2) + ' m'), stat('Altura', n(o.rise, 2) + ' m'),
          stat('wu tramo', n(o.wuFlight, 2) + ' kPa'), stat('wu descanso', n(o.wuLanding, 2) + ' kPa'), stat('Reacciones', `${n(o.RA, 1)} / ${n(o.RB, 1)} kN`)),
        card('Diseño (U = 1.2D + 1.6L)', dataTable(['Elemento', 'Unidad', 'Mu [kN·m]', 'Vu [kN]', 'As req. [cm²]', 'As mín. [cm²]', 'ΦVc [kN]', 'Refuerzo sugerido', 'Estado'], rows(o), { scroll: true }),
          note('Los momentos son por metro de ancho, por peldaño o por viga, según la unidad. Refuerzo con la barra elegida.')));
      clear(sk);
      const d = stairScheme(S, o);
      sk.append(svgViewer(toSvg(d), { height: '420px' }), h('div', { class: 'actions' }, h('button', { class: 'btn small', type: 'button', onclick: () => download('croquis_escalera.dxf', toDxf(d), MIME.dxf) }, 'Descargar croquis (.dxf)')));
    };
    const F = (l, k, o = {}) => field(l, S, k, { ...o, onChange: (v) => { if (k === 'type') build(); calc(); } });
    const memo = () => {
      const o = compute(), d = new Docx();
      d.title('Memoria de cálculo - Escalera de concreto'); if (S.project) d.para(S.project, true);
      d.heading(1, 'Datos'); d.table([['Dato', 'Valor'], ['Tipología', stairTypeName(S.type)], ['f\'c / fy', `${S.fc} / ${S.fy} MPa`], ['Huella / contrahuella / n', `${S.g} m / ${S.r} m / ${S.n}`], ['Ancho B', `${S.B} m`], ['Espesor de garganta', `${S.t} m`],
        ['Acabados / carga viva', `${S.fin} / ${S.live} kPa`], ['Recubrimiento', `${S.rec} m`]], [3, 3]);
      d.heading(1, 'Resultados'); d.table([['Dato', 'Valor'], ['Ángulo', n((o.theta * 180) / Math.PI, 1) + '°'], ['wu tramo', n(o.wuFlight, 2) + ' kPa'], ['wu descanso', n(o.wuLanding, 2) + ' kPa'], ['Reacciones', `${n(o.RA, 1)} / ${n(o.RB, 1)} kN`]], [3, 3]);
      d.table([['Elemento', 'Unidad', 'Mu', 'Vu', 'As req.', 'As mín.', 'ΦVc', 'Estado'], ...o.chk.map((c) => [c.name, c.unit, n(c.Mu, 2), n(c.Vu, 1), n(c.o.AsNeed, 2), n(c.o.AsMin, 2), n(c.o.phiVc, 1), c.o.flexOk && c.o.shearOk ? 'OK' : 'REVISAR'])]);
      for (const w of o.warn) d.bullet(w);
      download('memoria_escalera.docx', d.bytes(), MIME.docx);
    };
    const form = h('div');
    const build = () => {
      clear(form);
      const t = S.type;
      form.append(card('Datos', grid(F('Proyecto', 'project', { type: 'text' }), F('Tipología', 'type', { type: 'select', options: TYPES }), F("f'c", 'fc', { unit: 'MPa' }), F('fy', 'fy', { unit: 'MPa' }), F('Barra de refuerzo', 'bar', { type: 'select', options: BAR_OPTS }), F('Recubrimiento', 'rec', { unit: 'm', step: 0.005 }))),
        card('Geometría y cargas', grid(F('Huella g', 'g', { unit: 'm', step: 0.01 }), F('Contrahuella r', 'r', { unit: 'm', step: 0.005 }), F('N.º de contrahuellas', 'n', { step: 1 }), F('Ancho B', 'B', { unit: 'm', step: 0.05 }), F('Espesor garganta t', 't', { unit: 'm', step: 0.01 }),
          t === 1 ? F('Longitud del descanso', 'Ll', { unit: 'm', step: 0.05 }) : '', t === 1 ? F('Espesor del descanso', 'tl', { unit: 'm', step: 0.01 }) : '', t >= 3 ? F('Ancho de zanca', 'bz', { unit: 'm', step: 0.05 }) : '', t >= 3 ? F('Altura de zanca', 'hz', { unit: 'm', step: 0.05 }) : '',
          F('Acabados', 'fin', { unit: 'kPa', step: 0.1 }), F('Carga viva', 'live', { unit: 'kPa', step: 0.5 }), F('Peso del concreto', 'gc', { unit: 'kN/m³' }))));
    };
    build();
    host.append(h('div', { class: 'tool-head' }, h('h1', {}, 'Escaleras de concreto'), h('p', { class: 'lead' }, 'Cinco tipologías: losa inclinada, tramo con descanso, peldaños en voladizo, peldaños sobre zancas laterales y sobre zanca central.')),
      form, out, card('Croquis y esquema de cálculo', sk),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => { try { memo(); } catch (e) { toast(e.message, 'bad'); } } }, 'Descargar memoria (.docx)'),
        h('button', { class: 'btn sec', type: 'button', onclick: () => { try { store.set('st-despiece-handoff', JSON.stringify(handoff(S))); } catch (e) { /* ignorar */ } location.hash = '#/despiece'; } }, 'Enviar a despiece')));
    calc();
  },
};
// Datos para el despiece: tipologías 0–1 (losa inclinada) y 2/4 (peldaño en voladizo)
function handoff(S) {
  if (S.type === 2 || S.type === 4) return { type: 'peldano', params: { n: S.n, g: S.g, r: S.r, t: S.t, Lv: S.type === 2 ? S.B : S.B / 2, rec: S.rec } };
  return { type: 'escalera', params: { n: S.n, g: S.g, r: S.r, t: S.t, Ll: S.type === 1 ? S.Ll : 0, tl: S.type === 1 ? S.tl : S.t, B: S.B, rec: S.rec } };
}
