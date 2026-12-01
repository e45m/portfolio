// Informe de cálculo y fichas de datos (.docx).
import { Docx } from '../../core/export/docx.js';
import { n } from '../../core/fmt.js';
import { planInfo, totalHeight, Em, Gm } from './model.js';
import { analyze } from './analysis.js';
import { design } from './design.js';
import { designSlab, designStair, designFoundation } from './floor.js';

export function computeAll(p) {
  const an = analyze(p), ds = design(p, an), slab = designSlab(p), st = designStair(p);
  return { an, ds, slab, stair: st, fnd: designFoundation(p, an, ds) };
}

export function buildReport(p, r) {
  const d = new Docx(), pi = planInfo(p);
  d.title('Memoria de cálculo estructural - Mampostería');
  d.para(p.info.name, true);
  d.para(`Propietario: ${p.info.owner}   Localización: ${p.info.location}`);
  d.para(`Ingeniero: ${p.info.engineer}   Fecha: ${p.info.date}`);
  d.para('Método: análisis por rigidez de muros (voladizo), fuerza horizontal equivalente NSR-10 Título A, diseño NSR-10 Título D (mampostería estructural). Verificación del Título E como complemento.');

  d.heading(1, '1. Descripción y materiales');
  d.table([['Dato', 'Valor'], ['Número de pisos', String(p.nStories)], ['Altura total', n(totalHeight(p)) + ' m'], ['Área de placa neta por piso', n(pi.Anet) + ' m²'],
    ['Longitud de muros X / Y', `${n(pi.LwallX)} m / ${n(pi.LwallY)} m`], ["f'm", n(p.mat.fm / 1000, 1) + ' MPa'],
    ['Em / Gm', `${n(Em(p.mat) / 1000, 0)} MPa / ${n(Gm(p.mat) / 1000, 0)} MPa`], ['Mortero / concreto de relleno', `${n(p.mat.mortarMPa, 1)} MPa / ${n(p.mat.groutMPa, 1)} MPa`],
    ['Acero fy', n(p.mat.fy, 0) + ' MPa'], ['Espesor efectivo / de cortante', `${n(p.mat.tEff, 3)} m / ${n(p.mat.tShear, 3)} m`]], [3, 2]);

  d.heading(1, '2. Cargas');
  d.table([['Carga', 'Valor'], ['Placa de entrepiso', `${n(p.ld.slabT)} m, γ = ${n(p.mat.gammaConc, 0)} kN/m³`], ['Acabados', `${n(p.ld.finT)} m x ${n(p.ld.finGamma, 1)} kN/m³ + ${n(p.ld.finExtra)} kPa`],
    ['Carga viva entrepiso', n(p.ld.live) + ' kPa'], ['Cubierta: carga adicional / viva / granizo', `${n(p.ld.roofExtra)} / ${n(p.ld.roofLive)} / ${n(p.ld.hail)} kPa`],
    ['Peso de mampostería', n(p.mat.gammaMasonry, 1) + ' kN/m³']], [3, 2]);
  const lw = [['Nivel', 'Placa', 'Acabados', 'Muros', 'Divisorios', 'Antepechos', 'Escalera', 'Otros', 'W [kN]']];
  for (const l of r.an.lw) lw.push([l.level + (l.roof ? ' (cubierta)' : ''), ...[l.slab, l.finish, l.walls, l.partitions, l.parapets, l.stair, l.extra, l.W].map((v) => n(v, 0))]);
  d.heading(2, 'Peso sísmico por nivel');
  d.table(lw);

  d.heading(1, '3. Análisis sísmico (fuerza horizontal equivalente)');
  const F = r.an.f;
  d.table([['Parámetro', 'Valor'], ['Aa / Av', `${n(p.eq.Aa)} / ${n(p.eq.Av)}`], ['Perfil de suelo', p.eq.soil], ['Fa / Fv', `${n(F.sp.Fa)} / ${n(F.sp.Fv)}`],
    ['Coeficiente de importancia I', n(F.sp.I)], ['Ta = Ct·h^α', n(F.Ta, 3) + ' s'], ['Sa', n(F.Sa, 3) + ' g'], ['k', n(F.k)], ['R = φa·φp·φr·R0', n(F.R)],
    ['Peso sísmico W', n(F.W, 0) + ' kN'], ['Cortante basal Vs = Sa·W', n(F.Vs, 0) + ' kN']], [3, 2]);
  d.table([['Nivel', 'W [kN]', 'z [m]', 'Cvx', 'F [kN]', 'V piso [kN]'], ...F.lv.map((l) => [String(l.level), n(l.W, 0), n(l.z), n(l.Cvx, 3), n(l.F, 0), n(l.Vstory, 0)])]);

  d.heading(1, '4. Rigidez, centros y derivas');
  d.table([['Piso', 'ΣRx', 'ΣRy', 'Cr [m]', 'Deriva X', 'Deriva Y'], ...r.an.st.map((s) => [String(s.story), n(s.rig.sumRx, 0), n(s.rig.sumRy, 0), `(${n(s.rig.Xr)}; ${n(s.rig.Yr)})`, n(100 * s.driftX, 3) + ' %', n(100 * s.driftY, 3) + ' %'])]);
  d.para(`Deriva máxima ${n(100 * r.an.maxDrift, 3)} % (límite ${n(100 * p.eq.driftLimit, 1)} %).` + (r.an.maxDrift <= p.eq.driftLimit ? ' Cumple.' : ' NO cumple.'), true);

  d.heading(1, '5. Diseño de muros (NSR-10 Título D)');
  d.para(`Se evaluaron ${p.walls.length} muros por piso con las combinaciones 1.4D; 1.2D+1.6L; 1.2D+L; 0.9D y sismo 100 % + 30 %. φ cortante = 0.6.`);
  d.para(r.ds.ok ? 'Todos los muros cumplen cortante.' : `${r.ds.nFail} muros-piso no cumplen cortante con la mampostería sola; se reporta el acero horizontal requerido (VsReq).`, true);
  const wr = [['Piso', 'Muro', 'L [m]', 'D [kN]', 'Vu [kN]', 'φVm [kN]', 'VsReq [kN]', 'Estado']];
  for (const sd of r.ds.st) sd.w.forEach((w, i) => {
    if (w.ok && sd.story !== 1) return;
    wr.push([String(sd.story), p.walls[i].id, n(w.L), n(w.D, 0), n(Math.max(...w.Vu), 0), n(Math.min(...w.phiVm), 0), n(Math.max(...w.VsReq), 0), w.ok ? 'OK' : 'REVISAR']);
  });
  d.heading(2, 'Resultados (piso 1 y muros que no cumplen)');
  d.table(wr);
  d.para(`Muros con elemento de borde requerido: ${r.ds.nEdge}.`);

  d.heading(1, '6. Placa de entrepiso');
  const s = r.slab;
  d.table([['Parámetro', 'Valor'], ['Espesor / luz de diseño', `${n(s.h)} m / ${n(s.span)} m`], ['wu = 1.2D + 1.6L', n(s.wu) + ' kPa'], ['Mu = wu·L²/12', n(s.Mu) + ' kN·m/m'],
    ['As requerido / adoptado', `${n(s.o.AsNeed)} / ${n(s.AsProvided)} cm²/m`], ['φVc / Vu', `${n(s.o.phiVc, 1)} / ${n(s.Vu, 1)} kN/m`],
    ['Deflexión (carga viva) / límite L/360', `${n(s.deflL * 1000)} / ${n(s.deflLimit * 1000)} mm`], ['Espesor mínimo L/28', n(s.hMin, 3) + ' m'], ['Resultado', s.ok ? 'Cumple' : 'No cumple']], [3, 2]);

  d.heading(1, '7. Escalera');
  const st = r.stair.out;
  d.table([['Elemento', 'Mu [kN·m]', 'Vu [kN]', 'φVc [kN]', 'As requerido [cm²]', 'Estado'],
    ...st.chk.map((c) => [`${c.name} (${c.unit})`, n(c.Mu, 2), n(c.Vu, 1), n(c.o.phiVc, 1), n(c.o.AsNeed, 2), c.o.flexOk && c.o.shearOk ? 'OK' : 'REVISAR'])], [5, 2, 2, 2, 2, 2]);
  for (const w of st.warn) d.bullet(w);

  d.heading(1, '8. Cimentación');
  const c = r.fnd;
  d.table([['Parámetro', 'Valor'], ['Placa (Lx × Ly)', `${n(c.Lx)} m × ${n(c.Ly)} m = ${n(c.A, 1)} m²`], ['Carga de servicio D+L', n(c.P, 0) + ' kN'],
    ['Peso propio placa + vigas', n(c.Wplate + c.Wbeams, 0) + ' kN'], ['Esfuerzo estático', `${n(c.qStatic, 1)} kPa (admisible ${n(p.fnd.qadm, 0)})`],
    ['Esfuerzo sísmico máx. / mín.', `${n(c.qSeismicMax, 1)} / ${n(c.qSeismicMin, 1)} kPa`], ['Resultado', c.okStatic && c.okSeismic ? 'Cumple' : 'No cumple']], [3, 2]);
  d.para('Las vigas de sostén bajo cada muro se diseñan con la carga mayorada por metro y la luz de apoyo indicada; se detalla el refuerzo en planos.');

  return d;
}

// Fichas de definición de datos y cargas. filled=false produce fichas en blanco.
export function buildFichas(p, filled) {
  const d = new Docx(), v = (x) => (filled ? x : '');
  d.title('Fichas de datos y cargas - Mampostería');
  d.heading(1, 'Ficha 1. Proyecto y materiales');
  d.table([['Dato', 'Valor', 'Unidad'], ['Nombre', v(p.info.name), ''], ['Propietario', v(p.info.owner), ''], ['Localización', v(p.info.location), ''], ['Ingeniero', v(p.info.engineer), ''], ['Fecha', v(p.info.date), ''],
    ['Número de pisos', v(String(p.nStories)), '-'], ["f'm", v(n(p.mat.fm, 0)), 'kN/m²'], ['Mortero', v(n(p.mat.mortarMPa, 1)), 'MPa'], ["Concreto de relleno f'c", v(n(p.mat.groutMPa, 1)), 'MPa'],
    ['Acero fy', v(n(p.mat.fy, 0)), 'MPa'], ['Espesor efectivo', v(n(p.mat.tEff, 3)), 'm'], ['Espesor de cortante', v(n(p.mat.tShear, 3)), 'm']], [3, 2, 1]);
  d.heading(1, 'Ficha 2. Datos sísmicos (FHE)');
  d.table([['Dato', 'Valor', 'Unidad'], ['Aa', v(n(p.eq.Aa)), '-'], ['Av', v(n(p.eq.Av)), '-'], ['Perfil de suelo (A-E)', v(p.eq.soil), '-'], ['Grupo de uso (I-IV)', v(String(p.eq.group)), '-'],
    ['R0', v(n(p.eq.R0, 1)), '-'], ['φa / φp / φr', v(`${n(p.eq.phiA)} / ${n(p.eq.phiP)} / ${n(p.eq.phiR)}`), '-'], ['Ct / α', v(`${n(p.eq.Ct, 3)} / ${n(p.eq.alpha)}`), '-'],
    ['Sa manual (opcional)', v(p.eq.SaOverride > 0 ? n(p.eq.SaOverride, 3) : ''), 'g'], ['Fa / Fv manuales (opcional)', v(p.eq.FaOverride > 0 ? `${n(p.eq.FaOverride)} / ${n(p.eq.FvOverride)}` : ''), '-'],
    ['Excentricidad accidental', v(n(100 * p.eq.eAcc, 0)), '% de la dimensión'], ['Límite de deriva', v(n(100 * p.eq.driftLimit, 1)), '%']], [3, 2, 1]);
  d.heading(1, 'Ficha 3. Cargas');
  d.table([['Dato', 'Valor', 'Unidad'], ['Espesor de placa de entrepiso', v(n(p.ld.slabT, 3)), 'm'], ['Espesor de acabados', v(n(p.ld.finT, 3)), 'm'], ['Peso del acabado', v(n(p.ld.finGamma, 1)), 'kN/m³'],
    ['Carga adicional de acabados', v(n(p.ld.finExtra)), 'kPa'], ['Carga viva', v(n(p.ld.live)), 'kPa'], ['Altura de muros divisorios', v(n(p.ld.wallH)), 'm'],
    ['Carga adicional de cubierta', v(n(p.ld.roofExtra)), 'kPa'], ['Carga viva de cubierta', v(n(p.ld.roofLive)), 'kPa'], ['Granizo', v(n(p.ld.hail)), 'kPa']], [3, 2, 1]);
  d.heading(1, 'Ficha 4. Alturas de piso');
  const hr = [['Piso', 'Altura [m]']], cnt = filled ? p.storyH.length : 4;
  for (let i = 0; i < cnt; i++) hr.push([String(i + 1), filled && i < p.storyH.length ? n(p.storyH[i]) : '']);
  d.table(hr);
  d.heading(1, 'Ficha 5. Muros (planta única para todos los pisos)');
  const wr = [['Id', 'Dir (X/Y)', 'Inicio a [m]', 'Coord. transversal c [m]', 'Longitud L [m]', 'Aferencia [m]']];
  if (filled) for (const w of p.walls) wr.push([w.id, w.dir, n(w.a, 3), n(w.c, 3), n(w.L, 3), n(w.trib)]); else for (let i = 0; i < 12; i++) wr.push(['', '', '', '', '', '']);
  d.table(wr);
  d.heading(1, 'Ficha 6. Tipos de abertura y ubicación');
  const tr = [['Tipo', 'P/V', 'Ancho [m]', 'Alto [m]', 'Alfeizar [m]']];
  if (filled) for (const t of p.otypes) tr.push([t.name, t.kind, n(t.w), n(t.h), n(t.sill)]); else for (let i = 0; i < 4; i++) tr.push(['', '', '', '', '']);
  d.table(tr);
  const or = [['Muro', 'Tipo', 'Distancia desde el inicio [m]']];
  if (filled) for (const o of p.openings) or.push([o.wall, o.type, n(o.off)]); else for (let i = 0; i < 8; i++) or.push(['', '', '']);
  d.table(or);
  d.heading(1, 'Ficha 7. Placas de entrepiso y vacíos');
  const pr = [['Id', 'x0 [m]', 'y0 [m]', 'Ancho [m]', 'Largo [m]', 'Tipo']];
  if (filled) { for (const r of p.panels) pr.push([r.id, n(r.x0, 3), n(r.y0, 3), n(r.w, 3), n(r.h, 3), 'Placa']); for (const r of p.voids) pr.push([r.id, n(r.x0, 3), n(r.y0, 3), n(r.w, 3), n(r.h, 3), 'Vacío']); }
  else for (let i = 0; i < 6; i++) pr.push(['', '', '', '', '', '']);
  d.table(pr);
  d.heading(1, 'Ficha 8. Cimentación y detallado');
  d.table([['Dato', 'Valor', 'Unidad'], ['Capacidad admisible', v(n(p.fnd.qadm, 0)), 'kPa'], ['Espesor equivalente de placa', v(n(p.fnd.slabH)), 'm'], ['Viga de sostén b × h', v(`${n(p.fnd.beamB)} x ${n(p.fnd.beamH)}`), 'm'],
    ['Voladizo de placa', v(n(p.fnd.extra)), 'm'], ["f'c / fy cimentación", v(`${n(p.fnd.fc, 1)} / ${n(p.fnd.fy, 0)}`), 'MPa'],
    ['Refuerzo vertical (índice de barra: 0 = #3, 1 = #4) y separación', v(`${p.det.vertBar} / ${n(p.det.vertS)}`), '- / m'], ['Viga de corona b × h', v(`${n(p.det.coronaB)} x ${n(p.det.coronaH)}`), 'm'],
    ['Luz de diseño de la placa', v(n(p.floor.span)), 'm']], [3, 2, 1]);
  return d;
}
