// Planos en láminas A2 con cuadro de rotulación (mm de modelo; el marco se escala con la escala del plano).
import { Drawing, Layer, toDxf } from '../../core/draw/drawing.js';
import { stairScheme } from '../../core/rc/stair-draw.js';
import { barName as bn, barDb } from '../../core/rc/strip.js';
import { planInfo, wcx, wcy, wallById, otype, elevation, totalHeight } from './model.js';
import { designStair } from './floor.js';
import { n } from '../../core/fmt.js';

const MM = 1000;
const P = (x, y) => ({ x, y });
const barName = (i) => bn(i);

export function addTitleBlock(d, p, title, scale, no, total) {
  const k = scale, W = 594 * k, H = 420 * k, b = d.bounds();
  const cx = b ? (b.x0 + b.x1) / 2 : 0, cy = b ? (b.y0 + b.y1) / 2 : 0;
  const x0 = cx - W / 2, y0 = cy - H / 2 + 10 * k;
  d.rect(P(x0, y0), P(x0 + W, y0 + H), Layer.Dim);
  const m = 10 * k;
  d.rect(P(x0 + m, y0 + m), P(x0 + W - m, y0 + H - m), Layer.Dim);
  const bw = 180 * k, bh = 70 * k, bx = x0 + W - m - bw, by = y0 + m;
  d.rect(P(bx, by), P(bx + bw, by + bh), Layer.Dim);
  for (let i = 1; i < 7; i++) d.line(P(bx, by + (i * bh) / 7), P(bx + bw, by + (i * bh) / 7), Layer.Dim);
  d.line(P(bx + 60 * k, by), P(bx + 60 * k, by + (6 * bh) / 7), Layer.Dim);
  const th = 3.5 * k;
  const row = (i, lab, v) => { const y = by + ((5 - i) * bh) / 7 + (bh / 7) * 0.3; d.text(P(bx + 2 * k, y), lab, th * 0.8, Layer.Text, 'l'); d.text(P(bx + 62 * k, y), v, th, Layer.Text, 'l'); };
  d.text(P(bx + bw / 2, by + (6 * bh) / 7 + (bh / 7) * 0.3), p.info.firm || 'DISEÑO ESTRUCTURAL - MAMPOSTERIA', th * 1.1, Layer.Text);
  row(0, 'PROYECTO', p.info.name); row(1, 'ENTREGA', p.info.owner); row(2, 'CONTIENE', title); row(3, 'DISEÑO ESTRUCTURAL', p.info.engineer);
  row(4, 'ESCALA / FECHA', `1:${scale}   ${p.info.date}`); row(5, 'PLANO', `${no} DE ${total}`);
}

function dimsAndAxes(d, p, th) {
  const pi = planInfo(p);
  d.dimH(pi.xmin * MM, pi.xmax * MM, pi.ymax * MM, 1500, n(pi.xmax - pi.xmin), th);
  d.dimV(pi.ymin * MM, pi.ymax * MM, pi.xmin * MM, -1500, n(pi.ymax - pi.ymin), th);
}

export function drawWallPlan(d, p, labels = true) {
  const t = p.mat.tEff * MM, th = 130;
  for (const w of p.walls) {
    const a = w.a * MM, c = w.c * MM, L = w.L * MM;
    const lo = w.dir === 'X' ? P(a, c - t / 2) : P(c - t / 2, a), hi = w.dir === 'X' ? P(a + L, c + t / 2) : P(c + t / 2, a + L);
    d.rect(lo, hi, Layer.Concrete, true);
    if (labels) d.text(P(wcx(w) * MM, wcy(w) * MM + (w.dir === 'X' ? t : 0) + 120), w.id, th, Layer.Text);
  }
  for (const o of p.openings) {
    const w = wallById(p, o.wall), ot = otype(p, o.type);
    if (!w || !ot) continue;
    const a = (w.a + o.off) * MM, b = a + ot.w * MM, c = w.c * MM, X = w.dir === 'X';
    const p0 = X ? P(a, c - t / 2) : P(c - t / 2, a), p1 = X ? P(b, c + t / 2) : P(c + t / 2, b);
    d.rect(p0, p1, Layer.Axis);
    if (ot.kind === 'V') d.line(X ? P(a, c) : P(c, a), X ? P(b, c) : P(c, b), Layer.Axis);
    else d.line(X ? P(a, c - t / 2) : P(c - t / 2, a), X ? P(b, c + t / 2) : P(c + t / 2, b), Layer.Axis);
    d.text(P((p0.x + p1.x) / 2, (p0.y + p1.y) / 2 - (X ? t + 60 : 0)), ot.name, th * 0.8, Layer.Text);
  }
  for (const v of p.voids) d.rect(P(v.x0 * MM, v.y0 * MM), P((v.x0 + v.w) * MM, (v.y0 + v.h) * MM), Layer.Dim);
  dimsAndAxes(d, p, th);
}

export function drawOpeningDetail(d, p, ot, ox, oy) {
  const th = 40, W = ot.w * MM + 1000, H = p.storyH.length ? p.storyH[0] * MM : 2600;
  d.rect(P(ox, oy), P(ox + W, oy + H), Layer.Concrete);
  const x0 = ox + 500, x1 = x0 + ot.w * MM, y0 = oy + ot.sill * MM, y1 = y0 + ot.h * MM;
  d.rect(P(x0, y0), P(x1, y1), Layer.Axis);
  const s = p.det.vertS * MM;
  for (let x = ox + 100; x < ox + W; x += s) { if (x > x0 - 150 && x < x1 + 150) continue; d.line(P(x, oy), P(x, oy + H), Layer.Rebar); }
  for (const x of [x0 - 100, x1 + 100]) d.line(P(x, oy), P(x, oy + H), Layer.Rebar);
  const lap = p.det.lap * MM;
  for (const y of [y1 + 100, y0 - 100]) d.line(P(x0 - lap, y), P(x1 + lap, y), Layer.Rebar);
  d.line(P(ox, oy + H - 100), P(ox + W, oy + H - 100), Layer.Rebar);
  d.line(P(ox, oy + 100), P(ox + W, oy + 100), Layer.Rebar);
  d.dimH(x0, x1, y0, -400, n(ot.w), th);
  d.dimV(y0, y1, x1, 400, n(ot.h), th);
  d.text(P(ox + W / 2, oy + H + 200), ot.name + (ot.kind === 'P' ? ' (puerta)' : ' (ventana)') + `  alfeizar ${n(ot.sill)} m`, 70, Layer.Text);
  d.leader(P(x0 - lap, y1 + 100), P(x0 - lap - 600, y1 + 500), `2${barName(Math.max(0, p.det.horBar))} prolongados ${n(p.det.lap)} m`, 50);
  d.leader(P(x1 + 100, y0 + 300), P(x1 + 700, y0 + 700), `vertical ${barName(p.det.vertBar)} en jamba, celda rellena`, 50);
}

const notes = (d, x, y, lines, th) => lines.forEach((s, i) => d.text(P(x, y - i * th * 1.8), s, th, Layer.Text, 'l'));

// Genera el juego completo: [{ file, title, scale, dwg }]
export function buildPlans(p, a, ds, sl, f) {
  const sheets = [], pi = planInfo(p), th = 130;
  const mk = (file, title, scale) => { const s = { file, title, scale, dwg: new Drawing() }; sheets.push(s); return s; };
  { // 1. planta de muros
    const s = mk('01_planta_muros', 'PLANTA DE MUROS (TODOS LOS PISOS)', 100);
    drawWallPlan(s.dwg, p);
    notes(s.dwg, pi.xmax * MM + 1500, pi.ymax * MM, ['NOTAS:', `Mamposteria f'm = ${n(p.mat.fm / 1000, 1)} MPa, mortero ${n(p.mat.mortarMPa, 1)} MPa, concreto de relleno ${n(p.mat.groutMPa, 1)} MPa.`,
      `Refuerzo vertical ${barName(p.det.vertBar)} c/${n(p.det.vertS)} m en celdas rellenas.`, 'La planta de muros es la misma en todos los pisos.',
      `Viga de corona ${n(p.det.coronaB)} x ${n(p.det.coronaH)} m con ${p.det.tieN}${barName(p.det.tieBar)}.`], th);
  }
  { // 2. cimentación
    const s = mk('02_cimentacion', 'PLANTA DE CIMENTACION', 100);
    const x0 = pi.xmin - p.fnd.extra, y0 = pi.ymin - p.fnd.extra;
    s.dwg.rect(P(x0 * MM, y0 * MM), P((x0 + f.Lx) * MM, (y0 + f.Ly) * MM), Layer.Soil);
    for (const w of p.walls) {
      const bw = p.fnd.beamB * MM, a0 = w.a * MM, c = w.c * MM, L = w.L * MM;
      s.dwg.rect(w.dir === 'X' ? P(a0, c - bw / 2) : P(c - bw / 2, a0), w.dir === 'X' ? P(a0 + L, c + bw / 2) : P(c + bw / 2, a0 + L), Layer.Concrete);
      s.dwg.text(P(wcx(w) * MM, wcy(w) * MM + (w.dir === 'X' ? bw : 0) + 100), w.id, th * 0.8, Layer.Text);
    }
    s.dwg.dimH(x0 * MM, (x0 + f.Lx) * MM, y0 * MM, -1500, n(f.Lx), th);
    s.dwg.dimV(y0 * MM, (y0 + f.Ly) * MM, x0 * MM, -1500, n(f.Ly), th);
    notes(s.dwg, (x0 + f.Lx + 1.5) * MM, (y0 + f.Ly) * MM, ['NOTAS:', `Placa aligerada equivalente e = ${n(p.fnd.slabH)} m con viga de sosten ${n(p.fnd.beamB)} x ${n(p.fnd.beamH)} m bajo cada muro.`,
      `Capacidad admisible ${n(p.fnd.qadm, 0)} kPa. Esfuerzo D+L = ${n(f.qStatic, 1)} kPa; sismo max = ${n(f.qSeismicMax, 1)} kPa.`, `Concreto f'c = ${n(p.fnd.fc, 1)} MPa, acero fy = ${n(p.fnd.fy, 0)} MPa.`,
      'Cada viga lleva los arranques del refuerzo vertical del muro con gancho y longitud de empalme.', `Refuerzo minimo de la placa por cara: ${n(f.plateAsMin)} cm2/m.`], th);
  }
  { // 3. placa de entrepiso
    const s = mk('03_placa_entrepiso', 'PLACA DE ENTREPISO', 100);
    for (const r of p.panels) {
      s.dwg.rect(P(r.x0 * MM, r.y0 * MM), P((r.x0 + r.w) * MM, (r.y0 + r.h) * MM), Layer.Concrete);
      s.dwg.text(P((r.x0 + r.w / 2) * MM, (r.y0 + r.h / 2) * MM), `${r.id}: ${barName(p.det.slabBar)} c/${n(p.det.slabS)} en ambas direcciones`, th, Layer.Rebar);
    }
    for (const v of p.voids) {
      s.dwg.rect(P(v.x0 * MM, v.y0 * MM), P((v.x0 + v.w) * MM, (v.y0 + v.h) * MM), Layer.Dim);
      s.dwg.line(P(v.x0 * MM, v.y0 * MM), P((v.x0 + v.w) * MM, (v.y0 + v.h) * MM), Layer.Dim);
      s.dwg.line(P(v.x0 * MM, (v.y0 + v.h) * MM), P((v.x0 + v.w) * MM, v.y0 * MM), Layer.Dim);
      s.dwg.text(P((v.x0 + v.w / 2) * MM, (v.y0 + v.h + 0.2) * MM), 'VACIO ' + v.id, th * 0.8, Layer.Text);
    }
    for (const w of p.walls) {
      const t = p.mat.tEff * MM, a0 = w.a * MM, c = w.c * MM, L = w.L * MM;
      s.dwg.rect(w.dir === 'X' ? P(a0, c - t / 2) : P(c - t / 2, a0), w.dir === 'X' ? P(a0 + L, c + t / 2) : P(c + t / 2, a0 + L), Layer.Axis);
    }
    dimsAndAxes(s.dwg, p, th);
    notes(s.dwg, pi.xmax * MM + 1500, pi.ymax * MM, ['NOTAS:', `Placa maciza e = ${n(sl.h)} m, f'c = ${n(p.floor.fc, 1)} MPa, fy = ${n(p.floor.fy, 0)} MPa.`,
      `Luz de diseno ${n(sl.span)} m; wu = ${n(sl.wu)} kPa; Mu = ${n(sl.Mu)} kN.m/m.`, `As requerido ${n(sl.o.AsNeed)} cm2/m; adoptado ${n(sl.AsProvided)} cm2/m.`,
      `Deflexion por carga viva ${n(sl.deflL * 1000)} mm (limite L/360 = ${n(sl.deflLimit * 1000)} mm).`], th);
  }
  { // 4. alzados
    const hT = totalHeight(p) * MM, gap = 1500, rowW = 28000;
    const ws = [...p.walls].sort((A, B) => (A.id < B.id ? -1 : A.id > B.id ? 1 : 0));
    let i = 0, page = 1;
    while (i < ws.length) {
      const s = mk(`04_alzados_${String(page++).padStart(2, '0')}`, 'ALZADOS DE MUROS', 50);
      let x = 0, y = 0;
      while (i < ws.length) {
        const w = ws[i], Lm = w.L * MM;
        if (x + Lm > rowW && x > 0) { x = 0; y -= hT + 3 * gap; }
        if (y < -(hT + 3 * gap) - 1) break;
        s.dwg.rect(P(x, y), P(x + Lm, y + hT), Layer.Concrete);
        const sv = p.det.vertS * MM;
        for (let xx = x + 150; xx < x + Lm; xx += sv) s.dwg.line(P(xx, y), P(xx, y + hT), Layer.Rebar);
        for (let st = 1; st <= p.nStories; st++) {
          const ye = y + elevation(p, st) * MM;
          s.dwg.line(P(x, ye), P(x + Lm, ye), Layer.Axis);
          s.dwg.line(P(x, ye - 100), P(x + Lm, ye - 100), Layer.Rebar);
        }
        for (const o of p.openings) if (o.wall === w.id) {
          const ot = otype(p, o.type); if (!ot) continue;
          for (let st = 0; st < p.nStories; st++) {
            const yb = y + elevation(p, st) * MM;
            s.dwg.rect(P(x + o.off * MM, yb + ot.sill * MM), P(x + (o.off + ot.w) * MM, yb + (ot.sill + ot.h) * MM), Layer.Axis);
          }
        }
        s.dwg.text(P(x + Lm / 2, y - 400), `${w.id}  L=${n(w.L)} m`, 110, Layer.Text);
        x += Lm + gap; i++;
      }
    }
  }
  { // 5. aberturas
    const s = mk('05_detalle_aberturas', 'DETALLE DE PUERTAS Y VENTANAS', 20);
    let x = 0;
    for (const ot of p.otypes) { drawOpeningDetail(s.dwg, p, ot, x, 0); x += ot.w * MM + 2500; }
  }
  { // 7. escalera
    const s = mk('07_escalera', 'ESCALERA', 25);
    const { input, out } = designStair(p);
    s.dwg = stairScheme(input, out);
  }
  { // 8. detalles típicos
    const s = mk('08_detalles_tipicos', 'DETALLES TIPICOS DE REFUERZO', 20), g = s.dwg;
    const t = p.mat.tEff * MM, dt = barDb(p.det.tieBar), th2 = 45;
    { // A
      const bx = 0, bw = p.fnd.beamB * MM, bh = p.fnd.beamH * MM, wh = 1200;
      g.rect(P(bx, 0), P(bx + bw, bh), Layer.Concrete);
      g.rect(P(bx + (bw - t) / 2, bh), P(bx + (bw + t) / 2, bh + wh), Layer.Concrete);
      const cx = bx + bw / 2, rec = p.fnd.rec * MM;
      g.polyline([P(cx, bh + wh), P(cx, rec + 150), P(cx + 150, rec + 150)], Layer.Rebar);
      for (const xx of [bx + rec, bx + bw - rec]) { g.circle(P(xx, rec), 8, Layer.Rebar, true); g.circle(P(xx, bh - rec), 8, Layer.Rebar, true); }
      g.rect(P(bx + rec - 6, rec - 6), P(bx + bw - rec + 6, bh - rec + 6), Layer.Stirrup);
      g.dimH(bx, bx + bw, 0, -150, n(p.fnd.beamB), th2);
      g.dimV(0, bh, bx, -150, n(p.fnd.beamH), th2);
      g.leader(P(cx, bh + wh * 0.6), P(bx + bw + 500, bh + wh * 0.6), `Arranque ${barName(p.det.vertBar)} c/${n(p.det.vertS)}, traslapo ${n(p.det.lap)} m`, th2);
      g.text(P(bx + bw / 2, -450), 'A. MURO SOBRE VIGA DE CIMENTACION', th2 * 1.2, Layer.Text);
    }
    { // B
      const ox = 2200, sl2 = p.ld.slabT * MM, wh = 900;
      g.rect(P(ox - t / 2, 0), P(ox + t / 2, wh), Layer.Concrete);
      g.rect(P(ox - t / 2 - 600, wh), P(ox + t / 2 + 600, wh + sl2), Layer.Concrete);
      g.rect(P(ox - t / 2, wh + sl2), P(ox + t / 2, wh + sl2 + wh), Layer.Concrete);
      g.line(P(ox, 0), P(ox, wh * 2 + sl2), Layer.Rebar);
      const ry1 = wh + 25, ry2 = wh + sl2 - 25;
      g.line(P(ox - t / 2 - 600, ry1), P(ox + t / 2 + 600, ry1), Layer.Rebar);
      g.line(P(ox - t / 2 - 600, ry2), P(ox + t / 2 + 600, ry2), Layer.Rebar);
      g.circle(P(ox - t / 2 + 25, wh - 25), 8, Layer.Rebar, true); g.circle(P(ox + t / 2 - 25, wh - 25), 8, Layer.Rebar, true);
      g.dimV(wh, wh + sl2, ox + t / 2 + 600, 150, n(p.ld.slabT), th2);
      g.leader(P(ox + t / 2 + 400, ry2), P(ox + t / 2 + 900, ry2 + 350), `Placa ${barName(p.det.slabBar)} c/${n(p.det.slabS)} en ambas direcciones`, th2);
      g.leader(P(ox, 200), P(ox + 700, 300), `Vertical ${barName(p.det.vertBar)} continuo, celda inyectada`, th2);
      g.leader(P(ox - t / 2 + 25, wh - 25), P(ox - 1100, wh - 350), `Amarre 2${barName(p.det.tieBar)} bajo la placa`, th2);
      g.text(P(ox, -450), 'B. ENCUENTRO MURO - PLACA', th2 * 1.2, Layer.Text);
    }
    { // C
      const ox = 5200, bw = p.det.coronaB * MM, bh = p.det.coronaH * MM;
      g.rect(P(ox, 0), P(ox + bw, bh), Layer.Concrete);
      g.rect(P(ox, -600), P(ox + bw, 0), Layer.Concrete);
      g.circle(P(ox + 30, bh - 30), dt / 2, Layer.Rebar, true); g.circle(P(ox + bw - 30, bh - 30), dt / 2, Layer.Rebar, true);
      g.dimH(ox, ox + bw, bh, 120, n(p.det.coronaB), th2);
      g.dimV(0, bh, ox + bw, 150, n(p.det.coronaH), th2);
      g.leader(P(ox + bw / 2, bh), P(ox + bw + 500, bh + 350), `${p.det.tieN}${barName(p.det.tieBar)} longitudinales; estribos #2 c/0.20 si se requieren`, th2);
      g.text(P(ox + bw / 2, -900), 'C. VIGA DE CORONA', th2 * 1.2, Layer.Text);
    }
  }
  { // 6. cuadro de muros
    const s = mk('06_cuadro_muros', 'CUADRO DE MUROS Y RESULTADOS', 50);
    const th2 = 70; let y = 0;
    s.dwg.text(P(0, y), 'Muro   L [m]   D [kN]   Vu_max [kN]   phiVm [kN]   Estado (piso 1)', th2, Layer.Text, 'l');
    if (ds.st.length && ds.st[0].w.length === p.walls.length) p.walls.forEach((w, i) => {
      const wd = ds.st[0].w[i];
      y -= th2 * 1.8;
      s.dwg.text(P(0, y), `${w.id}   ${n(w.L)}   ${n(wd.D, 0)}   ${n(Math.max(...wd.Vu), 0)}   ${n(Math.min(...wd.phiVm), 0)}   ${wd.ok ? 'OK' : 'REVISAR'}`, th2, Layer.Text, 'l');
    });
  }
  sheets.sort((A, B) => (A.file < B.file ? -1 : A.file > B.file ? 1 : 0));
  sheets.forEach((s, i) => addTitleBlock(s.dwg, p, s.title, s.scale, i + 1, sheets.length));
  return sheets;
}

export const sheetDxf = (s) => toDxf(s.dwg);
