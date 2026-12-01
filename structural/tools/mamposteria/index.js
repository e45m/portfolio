// Herramienta: Mampostería estructural (interfaz).
import { h, clear, field, grid, card, note, badge, stat, dataTable, editTable, tabs, toast, store, pickFile } from '../../core/ui.js';
import { download, MIME } from '../../core/export/download.js';
import { lineChart } from '../../core/charts.js';
import { svgViewer } from '../../core/viewer.js';
import { toSvg, toDxf, Drawing } from '../../core/draw/drawing.js';
import { StairType } from '../../core/rc/stair.js';
import { n } from '../../core/fmt.js';
import { newProject, levelWeights, planInfo, wallById, otype } from './model.js';
import { loadText, saveText } from './mampio.js';
import { makeSpectrum, spectrumCurve, fhe } from './seismic.js';
import { computeAll, buildReport, buildFichas } from './report.js';
import { buildPlans, drawWallPlan } from './plans.js';
import { toIfc } from './ifc.js';
import { buildPackage, buildZip } from './package.js';
import { zipStore } from '../../core/export/zip.js';

const KEY = 'st-mamposteria-v1';
const BARS = [[0, '#3'], [1, '#4'], [2, '#5'], [3, '#6'], [4, '#7'], [5, '#8'], [6, '#9'], [7, '#10']];
const tone = (ok) => (ok ? 'ok' : 'bad');
const slug = (s) => (s || 'proyecto').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').toLowerCase() || 'proyecto';

async function loadExample() {
  const r = await fetch(new URL('./nocaima.mamp', import.meta.url));
  if (!r.ok) throw new Error('No se pudo leer el ejemplo');
  return loadText(await r.text());
}

export default {
  async mount(host) {
    let p = newProject(), R = null, dirty = true, saveT = 0, tabsApi = null;
    try { const s = store.get(KEY); if (s) { const r = loadText(s); if (r.ok) p = r.project; } } catch (e) { /* ignorar */ }
    if (!p.walls.length) { try { const r = await loadExample(); if (r.ok) p = r.project; } catch (e) { /* sin ejemplo */ } }

    const touch = () => { dirty = true; clearTimeout(saveT); saveT = setTimeout(() => store.set(KEY, saveText(p)), 400); };
    const results = () => { if (dirty || !R) { R = computeAll(p); dirty = false; } return R; };
    const replaceProject = (np, msg) => { p = np; R = null; dirty = true; store.set(KEY, saveText(p)); tabsApi.select(tabsApi.current()); if (msg) toast(msg); };
    const F = (label, obj, key, o = {}) => field(label, obj, key, { ...o, onChange: (v) => { touch(); o.onChange && o.onChange(v); } });

    // ---------------------------------------------------------------- Proyecto
    const tabProyecto = () => {
      const r = h('div');
      const storyBox = h('div', { class: 'grid' });
      const drawStories = () => { clear(storyBox); p.storyH.forEach((_, i) => storyBox.append(F(`Piso ${i + 1}`, p.storyH, i, { unit: 'm', step: 0.05 }))); };
      drawStories();
      const nField = field('Número de pisos', p, 'nStories', { step: 1, min: 1, max: 30, onChange: (v) => {
        v = Math.max(1, Math.min(30, Math.round(v))); p.nStories = v;
        while (p.storyH.length < v) p.storyH.push(p.storyH[p.storyH.length - 1] || 2.8);
        p.storyH.length = v; drawStories(); touch();
      } });
      r.append(
        card('Identificación', grid(F('Nombre', p.info, 'name'), F('Propietario', p.info, 'owner'), F('Localización', p.info, 'location'), F('Ingeniero', p.info, 'engineer'), F('Fecha', p.info, 'date'), F('Firma / rótulo', p.info, 'firm'))),
        card('Estructura (todas las plantas son iguales)', grid(nField), h('p', { class: 'help' }, 'Altura de entrepiso de cada nivel:'), storyBox),
        card('Mampostería y materiales', grid(
          F("f'm", p.mat, 'fm', { unit: 'kN/m²', step: 100 }), F('Mortero', p.mat, 'mortarMPa', { unit: 'MPa' }), F('Concreto de relleno', p.mat, 'groutMPa', { unit: 'MPa' }), F('Acero fy', p.mat, 'fy', { unit: 'MPa' }),
          F('Em = factor × f\'m', p.mat, 'EmFactor'), F('Gm = factor × Em', p.mat, 'GmFactor'), F('Espesor efectivo', p.mat, 'tEff', { unit: 'm', step: 0.005 }), F('Espesor de cortante', p.mat, 'tShear', { unit: 'm', step: 0.005 }),
          F('Peso mampostería', p.mat, 'gammaMasonry', { unit: 'kN/m³' }), F('Peso concreto', p.mat, 'gammaConc', { unit: 'kN/m³' }))),
        card('Detallado', grid(
          F('Barra vertical', p.det, 'vertBar', { type: 'select', options: BARS }), F('Separación vertical', p.det, 'vertS', { unit: 'm', step: 0.01 }),
          F('Barra horizontal', p.det, 'horBar', { type: 'select', options: BARS }), F('Separación horizontal', p.det, 'horS', { unit: 'm', step: 0.05 }),
          F('Barra de corona', p.det, 'tieBar', { type: 'select', options: BARS }), F('N.º barras de corona', p.det, 'tieN', { step: 1 }),
          F('Corona b', p.det, 'coronaB', { unit: 'm', step: 0.01 }), F('Corona h', p.det, 'coronaH', { unit: 'm', step: 0.01 }),
          F('Barra de placa', p.det, 'slabBar', { type: 'select', options: BARS }), F('Separación de placa', p.det, 'slabS', { unit: 'm', step: 0.01 }), F('Traslapo', p.det, 'lap', { unit: 'm', step: 0.05 }))),
        card('Placa de entrepiso y escalera', grid(
          F('Luz libre mayor', p.floor, 'span', { unit: 'm', step: 0.1 }), F("f'c", p.floor, 'fc', { unit: 'MPa' }), F('fy', p.floor, 'fy', { unit: 'MPa' }), F('Recubrimiento', p.floor, 'rec', { unit: 'm', step: 0.005 }),
          F('Escalera con descanso', p.stair, 'landing'), F('N.º contrahuellas', p.stair, 'n', { step: 1 }), F('Huella', p.stair, 'g', { unit: 'm', step: 0.01 }), F('Contrahuella', p.stair, 'r', { unit: 'm', step: 0.005 }),
          F('Espesor garganta', p.stair, 't', { unit: 'm', step: 0.01 }), F('Ancho', p.stair, 'B', { unit: 'm', step: 0.05 }), F('Longitud descanso', p.stair, 'Ll', { unit: 'm', step: 0.05 }), F('Espesor descanso', p.stair, 'tl', { unit: 'm', step: 0.01 }))),
        card('Cimentación (placa aligerada + vigas de sostén)', grid(
          F('Capacidad admisible', p.fnd, 'qadm', { unit: 'kPa' }), F('Profundidad Df', p.fnd, 'Df', { unit: 'm' }), F('Espesor equivalente placa', p.fnd, 'slabH', { unit: 'm', step: 0.05 }),
          F('Viga b', p.fnd, 'beamB', { unit: 'm', step: 0.05 }), F('Viga h', p.fnd, 'beamH', { unit: 'm', step: 0.05 }), F('Voladizo de placa', p.fnd, 'extra', { unit: 'm', step: 0.05 }),
          F("f'c", p.fnd, 'fc', { unit: 'MPa' }), F('fy', p.fnd, 'fy', { unit: 'MPa' }), F('Recubrimiento', p.fnd, 'rec', { unit: 'm', step: 0.005 }))));
      return r;
    };

    // ---------------------------------------------------------------- Sismo
    const tabSismo = () => {
      const live = h('div'), chart = h('div', { class: 'card' });
      const upd = () => {
        const sp = makeSpectrum(p.eq), f = fhe(p);
        clear(live).append(h('div', { class: 'stats' },
          stat('Fa / Fv', `${n(sp.Fa)} / ${n(sp.Fv)}`), stat('I', n(sp.I)), stat('Tc / TL', `${n(sp.Tc)} / ${n(sp.TL)} s`), stat('Ta', n(f.Ta, 3) + ' s', '', 'Ct·h^α'), stat('Sa', n(f.Sa, 3) + ' g', p.eq.SaOverride > 0 ? 'warn' : '', p.eq.SaOverride > 0 ? 'valor manual' : 'del espectro'),
          stat('R', n(f.R)), stat('k', n(f.k)), stat('W', n(f.W, 0) + ' kN'), stat('Vs = Sa·W', n(f.Vs, 0) + ' kN')));
        chart.innerHTML = '<h3>Espectro de diseño (A.2)</h3>' + lineChart({ series: [{ pts: spectrumCurve(sp, 4, 120).map((q) => ({ x: q.T, y: q.Sa })) }], xLabel: 'T [s]', yLabel: 'Sa [g]', markers: [{ x: f.T, y: f.Sa, label: 'Ta' }] });
      };
      const F2 = (l, o, k, op = {}) => F(l, o, k, { ...op, onChange: upd });
      const soils = ['A', 'B', 'C', 'D', 'E'].map((x) => [x, x]);
      const r = h('div', {}, note('Fuerza horizontal equivalente (NSR-10 A.4). Deja en 0 los valores automáticos; escribe Sa, Fa o Fv solo si quieres forzarlos (p. ej. un estudio de microzonificación).'),
        card('Zona y suelo', grid(F2('Aa', p.eq, 'Aa', { step: 0.01 }), F2('Av', p.eq, 'Av', { step: 0.01 }), F2('Perfil de suelo', p.eq, 'soil', { type: 'select', options: soils }), F2('Grupo de uso', p.eq, 'group', { type: 'select', options: [[1, 'I'], [2, 'II'], [3, 'III'], [4, 'IV']] }),
          F2('Fa manual (0 = tabla)', p.eq, 'FaOverride', { step: 0.01 }), F2('Fv manual (0 = tabla)', p.eq, 'FvOverride', { step: 0.01 }), F2('I manual (0 = grupo)', p.eq, 'IOverride', { step: 0.01 }))),
        card('Período y reducción', grid(F2('R0', p.eq, 'R0', { step: 0.5 }), F2('φa', p.eq, 'phiA', { step: 0.05 }), F2('φp', p.eq, 'phiP', { step: 0.05 }), F2('φr', p.eq, 'phiR', { step: 0.05 }),
          F2('Ct', p.eq, 'Ct', { step: 0.001 }), F2('α', p.eq, 'alpha', { step: 0.01 }), F2('Ta manual (0 = Ct·h^α)', p.eq, 'TaOverride', { unit: 's', step: 0.01 }), F2('Sa manual (0 = espectro)', p.eq, 'SaOverride', { unit: 'g', step: 0.01 }))),
        card('Torsión y derivas', grid(F2('Excentricidad accidental', p.eq, 'eAcc', { step: 0.01, hint: 'fracción de la dimensión en planta' }), F2('Límite de deriva', p.eq, 'driftLimit', { step: 0.001 }), F2('Sismo ortogonal', p.eq, 'orthogonal', { step: 0.05, hint: '100 % + 30 %' }))),
        live, chart);
      upd();
      return r;
    };

    // ---------------------------------------------------------------- Cargas
    const tabCargas = () => {
      const tbl = h('div');
      const upd = () => {
        const lw = levelWeights(p);
        clear(tbl).append(dataTable(['Nivel', 'Placa', 'Acabados', 'Muros', 'Divisorios', 'Antepechos', 'Escalera', 'Otros', 'W [kN]'], lw.map((l) => [l.level + (l.roof ? ' (cubierta)' : ''), ...[l.slab, l.finish, l.walls, l.partitions, l.parapets, l.stair, l.extra, l.W].map((v) => n(v, 0))])));
      };
      const F2 = (l, o, k, op = {}) => F(l, o, k, { ...op, onChange: upd });
      const r = h('div', {}, note('Cargas por m² y masas lineales usadas para el peso sísmico. Las cargas de divisorios, antepechos y escalera se dan como totales por nivel.'),
        card('Entrepiso', grid(F2('Espesor de placa', p.ld, 'slabT', { unit: 'm', step: 0.01 }), F2('Espesor de acabado', p.ld, 'finT', { unit: 'm', step: 0.005 }), F2('Peso del acabado', p.ld, 'finGamma', { unit: 'kN/m³' }),
          F2('Acabados adicionales', p.ld, 'finExtra', { unit: 'kPa', step: 0.1 }), F2('Carga viva', p.ld, 'live', { unit: 'kPa', step: 0.1 }), F2('Altura de muros (peso)', p.ld, 'wallH', { unit: 'm', step: 0.05 }))),
        card('Divisorios, antepechos y escalera (por nivel)', grid(F2('Long. divisorios', p.ld, 'partLen', { unit: 'm' }), F2('Espesor divisorios', p.ld, 'partT', { unit: 'm', step: 0.01 }), F2('Altura divisorios', p.ld, 'partH', { unit: 'm', step: 0.05 }),
          F2('Long. antepechos', p.ld, 'parapetLen', { unit: 'm' }), F2('Espesor antepechos', p.ld, 'parapetT', { unit: 'm', step: 0.01 }), F2('Altura antepechos', p.ld, 'parapetH', { unit: 'm', step: 0.05 }), F2('Peso de escalera', p.ld, 'stairW', { unit: 'kN' }), F2('Antepecho en cubierta', p.ld, 'roofParapet'))),
        card('Cubierta', grid(F2('Espesor de placa', p.ld, 'roofSlabT', { unit: 'm', step: 0.01 }), F2('Carga adicional', p.ld, 'roofExtra', { unit: 'kPa', step: 0.1 }), F2('Carga viva', p.ld, 'roofLive', { unit: 'kPa', step: 0.05 }), F2('Granizo', p.ld, 'hail', { unit: 'kPa', step: 0.1 }))),
        card('Peso sísmico por nivel', tbl));
      upd();
      return r;
    };

    // ---------------------------------------------------------------- Muros
    const tabMuros = () => {
      const view = h('div', { class: 'viewer' }), msg = h('div');
      let t = 0;
      const refresh = () => {
        clearTimeout(t);
        t = setTimeout(() => {
          const d = new Drawing(); drawWallPlan(d, p);
          const b = d.bounds();
          if (b) { const m = 800; view.innerHTML = toSvg(d, { view: { x0: b.x0 - m, y0: b.y0 - m, x1: b.x1 + m, y1: b.y1 + m } }); } else view.textContent = 'Sin muros';
          const issues = [];
          const ids = new Set(); p.walls.forEach((w) => { if (ids.has(w.id)) issues.push(`Muro repetido: ${w.id}`); ids.add(w.id); if (!(w.L > 0)) issues.push(`Muro ${w.id}: longitud no válida`); });
          p.openings.forEach((o) => { if (!wallById(p, o.wall)) issues.push(`Abertura en muro inexistente: ${o.wall}`); if (!otype(p, o.type)) issues.push(`Tipo de abertura inexistente: ${o.type}`); });
          const pi = planInfo(p);
          clear(msg).append(issues.length ? note(issues.slice(0, 6).join(' · '), 'bad') : note(`${p.walls.length} muros (X: ${n(pi.LwallX)} m · Y: ${n(pi.LwallY)} m), placa neta ${n(pi.Anet)} m². La planta se repite en todos los pisos.`));
        }, 120);
      };
      const ch = () => { touch(); refresh(); };
      const wallCols = [{ key: 'id', label: 'Id', type: 'text', w: '70px' }, { key: 'dir', label: 'Dir', type: 'select', options: ['X', 'Y'] }, { key: 'a', label: 'Inicio a [m]', type: 'number', step: 0.01 },
        { key: 'c', label: 'Cota c [m]', type: 'number', step: 0.01 }, { key: 'L', label: 'Longitud L [m]', type: 'number', step: 0.01 }, { key: 'trib', label: 'Aferencia [m]', type: 'number', step: 0.05 }];
      const r = h('div', {}, msg,
        h('div', { class: 'two' },
          h('div', {}, card('Muros', editTable(wallCols, p.walls, { onChange: ch, tall: true, newRow: () => ({ id: 'M' + (p.walls.length + 1), dir: 'X', a: 0, c: 0, L: 1, trib: 2 }), help: 'Dir X: el muro corre en X y c es su coordenada Y. Dir Y: corre en Y y c es su coordenada X. Aferencia = ancho tributario de placa.' })),
            card('Placas de entrepiso', editTable([{ key: 'id', label: 'Id', type: 'text' }, { key: 'x0', label: 'x0', type: 'number' }, { key: 'y0', label: 'y0', type: 'number' }, { key: 'w', label: 'Ancho', type: 'number' }, { key: 'h', label: 'Largo', type: 'number' }], p.panels, { onChange: ch, newRow: () => ({ id: 'A' + (p.panels.length + 1), x0: 0, y0: 0, w: 4, h: 4 }) })),
            card('Vacíos (escalera, ductos)', editTable([{ key: 'id', label: 'Id', type: 'text' }, { key: 'x0', label: 'x0', type: 'number' }, { key: 'y0', label: 'y0', type: 'number' }, { key: 'w', label: 'Ancho', type: 'number' }, { key: 'h', label: 'Largo', type: 'number' }], p.voids, { onChange: ch, newRow: () => ({ id: 'E' + (p.voids.length + 1), x0: 0, y0: 0, w: 2, h: 2 }) }))),
          h('div', {}, card('Planta de muros', view),
            card('Tipos de abertura (detalle único)', editTable([{ key: 'name', label: 'Tipo', type: 'text' }, { key: 'kind', label: 'P/V', type: 'select', options: ['P', 'V'] }, { key: 'w', label: 'Ancho', type: 'number', step: 0.05 }, { key: 'h', label: 'Alto', type: 'number', step: 0.05 }, { key: 'sill', label: 'Alfeizar', type: 'number', step: 0.05 }], p.otypes, { onChange: ch, newRow: () => ({ name: 'T' + (p.otypes.length + 1), kind: 'V', w: 1, h: 1, sill: 1 }) })),
            card('Ubicación de aberturas', editTable([{ key: 'wall', label: 'Muro', type: 'text' }, { key: 'type', label: 'Tipo', type: 'text' }, { key: 'off', label: 'Desde inicio [m]', type: 'number', step: 0.05 }], p.openings, { onChange: ch, newRow: () => ({ wall: p.walls[0] ? p.walls[0].id : '', type: p.otypes[0] ? p.otypes[0].name : '', off: 1 }), help: 'Las aberturas son iguales en todos los pisos.' })))));
      refresh();
      return r;
    };

    // ---------------------------------------------------------------- Resultados
    const tabResultados = () => {
      const r = results(), F0 = r.an.f, root = h('div');
      const driftOk = r.an.maxDrift <= p.eq.driftLimit;
      root.append(h('div', { class: 'stats' },
        stat('Cortante basal Vs', n(F0.Vs, 0) + ' kN', '', `Sa = ${n(F0.Sa, 3)} g · W = ${n(F0.W, 0)} kN`), stat('Deriva máxima', n(100 * r.an.maxDrift, 3) + ' %', tone(driftOk), `límite ${n(100 * p.eq.driftLimit, 1)} %`),
        stat('Muros-piso que no cumplen', String(r.ds.nFail), r.ds.nFail ? 'bad' : 'ok', 'cortante (Título D)'), stat('Elementos de borde', String(r.ds.nEdge), r.ds.nEdge ? 'warn' : 'ok'),
        stat('Placa de entrepiso', r.slab.ok ? 'Cumple' : 'No cumple', tone(r.slab.ok)), stat('Cimentación', r.fnd.okStatic && r.fnd.okSeismic ? 'Cumple' : 'No cumple', tone(r.fnd.okStatic && r.fnd.okSeismic), `${n(r.fnd.qStatic, 0)} / ${n(r.fnd.qSeismicMax, 0)} kPa`)));
      if (r.ds.nFail) root.append(note(`${r.ds.nFail} muros-piso no cumplen cortante con la mampostería sola. La tabla de muros muestra el acero horizontal requerido (VsReq): refuerza esos muros con cuantía horizontal o aumenta espesor/f'm.`, 'warn'));

      root.append(card('Fuerzas por nivel', dataTable(['Nivel', 'W [kN]', 'z [m]', 'Cvx', 'F [kN]', 'V piso [kN]'], F0.lv.map((l) => [String(l.level), n(l.W, 0), n(l.z), n(l.Cvx, 3), n(l.F, 0), n(l.Vstory, 0)]))));
      root.append(card('Rigidez, centros y derivas', dataTable(['Piso', 'ΣRx [kN/m]', 'ΣRy [kN/m]', 'Cr (x; y)', 'Cm (x; y)', 'Deriva X', 'Deriva Y'], r.an.st.map((s) => [String(s.story), n(s.rig.sumRx, 0), n(s.rig.sumRy, 0), `${n(s.rig.Xr)}; ${n(s.rig.Yr)}`, `${n(s.rig.Xm)}; ${n(s.rig.Ym)}`,
        { t: n(100 * s.driftX, 3) + ' %', tone: s.driftX <= p.eq.driftLimit ? '' : 'bad' }, { t: n(100 * s.driftY, 3) + ' %', tone: s.driftY <= p.eq.driftLimit ? '' : 'bad' }]))));

      const wallBox = h('div'), sel = { story: 1, onlyFail: false };
      const drawWalls = () => {
        const sd = r.ds.st[sel.story - 1];
        const rows = sd.w.map((w, i) => ({ i, w })).filter((x) => !sel.onlyFail || !x.w.ok).map(({ i, w }) => ({ tone: w.ok ? '' : 'bad', cells: [p.walls[i].id, n(w.L), n(w.D, 0), n(w.Lv, 0), n(Math.max(...w.Vu), 0), n(Math.min(...w.phiVm), 0), n(Math.max(...w.VsReq), 0), n(Math.max(...w.Mu), 0), n(w.AsReq, 2), n(w.sigma / 1000, 2),
          { t: w.ok ? 'OK' : 'REVISAR', tone: w.ok ? 'ok' : 'bad' }, w.needsEdge ? { t: 'sí', tone: 'warn' } : 'no'] }));
        clear(wallBox).append(dataTable(['Muro', 'L [m]', 'D [kN]', 'L viva [kN]', 'Vu [kN]', 'φVm [kN]', 'VsReq [kN]', 'Mu [kN·m]', 'As [cm²]', 'σ [MPa]', 'Cortante', 'Borde'], rows, { scroll: true }));
      };
      root.append(card('Diseño de muros (Título D)', h('div', { class: 'sel-row' },
        field('Piso', sel, 'story', { type: 'select', options: r.ds.st.map((_, i) => [i + 1, 'Piso ' + (i + 1)]), onChange: drawWalls }), field('Solo los que no cumplen', sel, 'onlyFail', { onChange: drawWalls })), wallBox));
      drawWalls();

      const s = r.slab;
      root.append(h('div', { class: 'two' },
        card('Placa de entrepiso', dataTable(['Parámetro', 'Valor'], [['Espesor / luz', `${n(s.h)} / ${n(s.span)} m`], ['wu = 1.2D + 1.6L', n(s.wu) + ' kPa'], ['Mu = wu·L²/12', n(s.Mu) + ' kN·m/m'], ['As requerido / adoptado', `${n(s.o.AsNeed)} / ${n(s.AsProvided)} cm²/m`],
          ['φVc / Vu', `${n(s.o.phiVc, 1)} / ${n(s.Vu, 1)} kN/m`], ['Deflexión CV / límite', `${n(s.deflL * 1000)} / ${n(s.deflLimit * 1000)} mm`], ['h mínimo (L/28)', n(s.hMin, 3) + ' m'], ['Resultado', { t: s.ok ? 'Cumple' : 'No cumple', tone: tone(s.ok) }]])),
        card('Escalera', dataTable(['Elemento', 'Mu [kN·m]', 'Vu [kN]', 'As [cm²]', 'Estado'], r.stair.out.chk.map((c) => [c.name, n(c.Mu, 2), n(c.Vu, 1), n(c.o.AsNeed, 2), { t: c.o.flexOk && c.o.shearOk ? 'OK' : 'REVISAR', tone: tone(c.o.flexOk && c.o.shearOk) }])), r.stair.out.warn.map((x) => note(x, 'warn')))));
      const c = r.fnd;
      root.append(card('Cimentación', dataTable(['Parámetro', 'Valor'], [['Placa Lx × Ly', `${n(c.Lx)} × ${n(c.Ly)} m = ${n(c.A, 1)} m²`], ['Carga D+L', n(c.P, 0) + ' kN'], ['Peso placa + vigas', n(c.Wplate + c.Wbeams, 0) + ' kN'],
        ['Esfuerzo estático', { t: `${n(c.qStatic, 1)} kPa (adm. ${n(p.fnd.qadm, 0)})`, tone: tone(c.okStatic) }], ['Esfuerzo sísmico máx. / mín.', { t: `${n(c.qSeismicMax, 1)} / ${n(c.qSeismicMin, 1)} kPa`, tone: tone(c.okSeismic) }], ['Concreto', n(c.concreteM3, 1) + ' m³']])));
      return root;
    };

    // ---------------------------------------------------------------- Planos
    const tabPlanos = () => {
      const r = results(), sheets = buildPlans(p, r.an, r.ds, r.slab, r.fnd), root = h('div'), big = h('div'), cap = h('div', { class: 'actions' });
      let cur = 0; const cards = [];
      const show = (i) => {
        cur = i; cards.forEach((c, k) => c.classList.toggle('on', k === i));
        const s = sheets[i], b = s.dwg.bounds();
        clear(big).append(svgViewer(toSvg(s.dwg, { view: { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 } })));
        clear(cap).append(h('strong', {}, `${i + 1}. ${s.title} (1:${s.scale})`), h('button', { class: 'btn small', type: 'button', onclick: () => download(`${s.file}.dxf`, toDxf(s.dwg), MIME.dxf) }, 'Descargar DXF'));
      };
      const list = h('div', { class: 'sheet-list' }, sheets.map((s, i) => { const b = s.dwg.bounds(); const c = h('div', { class: 'sheet', onclick: () => show(i) }, h('div', { class: 'thumb', html: toSvg(s.dwg, { view: b }) }), h('div', { class: 'cap' }, h('b', {}, s.title), `${s.file}.dxf · 1:${s.scale}`)); cards.push(c); return c; }));
      root.append(note('Rueda del ratón o pellizco para acercar, arrastrar para mover, doble clic para encuadrar. Los DXF están en láminas A2 con rótulo.'), cap, big, h('div', { style: { height: '14px' } }), list,
        h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => download(`planos_${slug(p.info.name)}.zip`, zipStore([...sheets.map((s) => ({ name: `${s.file}.dxf`, data: toDxf(s.dwg) }))]), MIME.zip) }, 'Descargar todos los planos (.zip)')));
      show(0);
      return root;
    };

    // ---------------------------------------------------------------- Exportar
    const tabExportar = () => {
      const base = slug(p.info.name);
      const dl = (label, fn, kind = '') => h('button', { class: 'btn' + (kind ? ' ' + kind : ''), type: 'button', onclick: () => { try { fn(); } catch (e) { console.error(e); toast('Error: ' + e.message, 'bad'); } } }, label);
      return h('div', {},
        card('Entregables', h('div', { class: 'actions' },
          dl('Informe de cálculo (.docx)', () => download(`informe_${base}.docx`, buildReport(p, results()).bytes(), MIME.docx)),
          dl('Fichas con datos (.docx)', () => download(`fichas_${base}.docx`, buildFichas(p, true).bytes(), MIME.docx), 'sec'),
          dl('Fichas en blanco (.docx)', () => download('fichas_en_blanco.docx', buildFichas(p, false).bytes(), MIME.docx), 'sec'),
          dl('Modelo IFC4', () => download(`${base}.ifc`, toIfc(p), MIME.ifc), 'sec')),
          h('div', { class: 'actions' }, dl('Todo en un .zip (informe, fichas, planos DXF, IFC, .mamp)', () => download(`${base}_entregables.zip`, buildZip(p, undefined, results()), MIME.zip))),
          note('El IFC incluye proyecto, pisos, muros y placas (sin aberturas ni refuerzo). Los planos se entregan en DXF R12.')),
        card('Archivo del proyecto (.mamp)', h('div', { class: 'actions' },
          dl('Guardar .mamp', () => download(`${base}.mamp`, saveText(p), MIME.txt)),
          dl('Abrir .mamp…', async () => { const f = await pickFile('.mamp,text/plain'); if (!f) return; const res = loadText(f.data); if (!res.ok) return toast(res.error, 'bad'); replaceProject(res.project, `Abierto: ${f.name}`); }, 'sec'),
          dl('Cargar ejemplo Nocaima', async () => { const res = await loadExample(); if (res.ok) replaceProject(res.project, 'Ejemplo cargado'); }, 'ghost'),
          dl('Proyecto nuevo', () => { if (!confirm('¿Descartar el proyecto actual y empezar uno vacío?')) return; const np = newProject(); replaceProject(np, 'Proyecto nuevo'); }, 'ghost')),
          note('El proyecto se guarda automáticamente en este navegador. El archivo .mamp es compatible con la versión de escritorio.')));
    };

    const T = tabs([
      { label: '1 · Proyecto', render: tabProyecto }, { label: '2 · Sismo (FHE)', render: tabSismo }, { label: '3 · Cargas', render: tabCargas }, { label: '4 · Muros y aberturas', render: tabMuros },
      { label: '5 · Resultados', render: tabResultados }, { label: '6 · Planos', render: tabPlanos }, { label: '7 · Exportar', render: tabExportar },
    ], { key: 'st-mamp-tab' });
    tabsApi = T;
    host.append(h('div', { class: 'tool-head' }, h('h1', {}, 'Mampostería estructural'), h('p', { class: 'lead' }, 'NSR-10 A (FHE), D (mampostería) y E (verificación). Análisis por rigidez de muros, placa de entrepiso, escalera y cimentación.')), T.el);
    return { destroy() { clearTimeout(saveT); } };
  },
};
