// Formato de archivo .mamp (texto, versionado): lectura y escritura. Compatible con la app de escritorio.
import { newProject, wallById, otype } from './model.js';
import { num } from '../../core/fmt.js';

export const FILE_VERSION = 1;
// [sección, clave, tipo, ruta]  tipo: d número · i entero · s texto · b booleano · c carácter
const BINDS = [
  ['info', 'name', 's', 'info.name'], ['info', 'owner', 's', 'info.owner'], ['info', 'location', 's', 'info.location'],
  ['info', 'engineer', 's', 'info.engineer'], ['info', 'date', 's', 'info.date'], ['info', 'firm', 's', 'info.firm'],
  ['structure', 'stories', 'i', 'nStories'],
  ['materials', 'fm', 'd', 'mat.fm'], ['materials', 'mortar', 'd', 'mat.mortarMPa'], ['materials', 'grout', 'd', 'mat.groutMPa'], ['materials', 'fy', 'd', 'mat.fy'],
  ['materials', 'EmFactor', 'd', 'mat.EmFactor'], ['materials', 'GmFactor', 'd', 'mat.GmFactor'], ['materials', 'tEff', 'd', 'mat.tEff'],
  ['materials', 'tShear', 'd', 'mat.tShear'], ['materials', 'gammaMasonry', 'd', 'mat.gammaMasonry'], ['materials', 'gammaConc', 'd', 'mat.gammaConc'],
  ['seismic', 'Aa', 'd', 'eq.Aa'], ['seismic', 'Av', 'd', 'eq.Av'], ['seismic', 'soil', 'c', 'eq.soil'], ['seismic', 'Fa', 'd', 'eq.FaOverride'],
  ['seismic', 'Fv', 'd', 'eq.FvOverride'], ['seismic', 'group', 'i', 'eq.group'], ['seismic', 'I', 'd', 'eq.IOverride'], ['seismic', 'R0', 'd', 'eq.R0'],
  ['seismic', 'phiA', 'd', 'eq.phiA'], ['seismic', 'phiP', 'd', 'eq.phiP'], ['seismic', 'phiR', 'd', 'eq.phiR'], ['seismic', 'Ct', 'd', 'eq.Ct'],
  ['seismic', 'alpha', 'd', 'eq.alpha'], ['seismic', 'Ta', 'd', 'eq.TaOverride'], ['seismic', 'Sa', 'd', 'eq.SaOverride'], ['seismic', 'eAcc', 'd', 'eq.eAcc'],
  ['seismic', 'driftLimit', 'd', 'eq.driftLimit'], ['seismic', 'orthogonal', 'd', 'eq.orthogonal'],
  ['loads', 'slabT', 'd', 'ld.slabT'], ['loads', 'finT', 'd', 'ld.finT'], ['loads', 'finGamma', 'd', 'ld.finGamma'], ['loads', 'finExtra', 'd', 'ld.finExtra'],
  ['loads', 'live', 'd', 'ld.live'], ['loads', 'wallH', 'd', 'ld.wallH'], ['loads', 'partLen', 'd', 'ld.partLen'], ['loads', 'partT', 'd', 'ld.partT'],
  ['loads', 'partH', 'd', 'ld.partH'], ['loads', 'parapetLen', 'd', 'ld.parapetLen'], ['loads', 'parapetT', 'd', 'ld.parapetT'],
  ['loads', 'parapetH', 'd', 'ld.parapetH'], ['loads', 'stairW', 'd', 'ld.stairW'], ['loads', 'roofSlabT', 'd', 'ld.roofSlabT'],
  ['loads', 'roofExtra', 'd', 'ld.roofExtra'], ['loads', 'roofLive', 'd', 'ld.roofLive'], ['loads', 'hail', 'd', 'ld.hail'], ['loads', 'roofParapet', 'b', 'ld.roofParapet'],
  ['foundation', 'qadm', 'd', 'fnd.qadm'], ['foundation', 'Df', 'd', 'fnd.Df'], ['foundation', 'slabH', 'd', 'fnd.slabH'], ['foundation', 'beamB', 'd', 'fnd.beamB'],
  ['foundation', 'beamH', 'd', 'fnd.beamH'], ['foundation', 'extra', 'd', 'fnd.extra'], ['foundation', 'fc', 'd', 'fnd.fc'], ['foundation', 'fy', 'd', 'fnd.fy'], ['foundation', 'rec', 'd', 'fnd.rec'],
  ['floor', 'span', 'd', 'floor.span'], ['floor', 'fc', 'd', 'floor.fc'], ['floor', 'fy', 'd', 'floor.fy'], ['floor', 'rec', 'd', 'floor.rec'], ['floor', 'dwellings', 'i', 'floor.dwellings'],
  ['stair', 'landing', 'b', 'stair.landing'], ['stair', 'n', 'i', 'stair.n'], ['stair', 'g', 'd', 'stair.g'], ['stair', 'r', 'd', 'stair.r'], ['stair', 't', 'd', 'stair.t'],
  ['stair', 'B', 'd', 'stair.B'], ['stair', 'Ll', 'd', 'stair.Ll'], ['stair', 'tl', 'd', 'stair.tl'],
  ['detailing', 'vertBar', 'i', 'det.vertBar'], ['detailing', 'vertS', 'd', 'det.vertS'], ['detailing', 'horBar', 'i', 'det.horBar'], ['detailing', 'horS', 'd', 'det.horS'],
  ['detailing', 'tieBar', 'i', 'det.tieBar'], ['detailing', 'tieN', 'i', 'det.tieN'], ['detailing', 'coronaB', 'd', 'det.coronaB'], ['detailing', 'coronaH', 'd', 'det.coronaH'],
  ['detailing', 'slabBar', 'i', 'det.slabBar'], ['detailing', 'slabS', 'd', 'det.slabS'], ['detailing', 'lap', 'd', 'det.lap'],
];
const getPath = (o, path) => path.split('.').reduce((a, k) => a[k], o);
const setPath = (o, path, v) => { const ks = path.split('.'), last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };
const clean = (s) => String(s).replace(/[;\r\n]/g, ' ');
const toD = (s) => { const t = s.trim(); if (t === '') return NaN; const v = Number(t); return Number.isFinite(v) ? v : NaN; };

export function saveText(p) {
  const o = [`MAMP ${FILE_VERSION}`, '# Proyecto de mamposteria estructural (NSR-10). Unidades: m, kN, kPa, MPa.'];
  let cur = '';
  for (const [sec, key, t, path] of BINDS) {
    if (cur !== sec) { cur = sec; o.push('', `[${sec}]`); }
    const v = getPath(p, path);
    o.push(`${key} = ${t === 'd' ? num(v) : t === 'i' ? String(Math.trunc(v)) : t === 'b' ? (v ? 1 : 0) : t === 'c' ? String(v)[0] || 'C' : clean(v)}`);
  }
  o.push('', '[storyH]', p.storyH.map(num).join('; '));
  o.push('', '[walls]', '# id; dir; inicio; cota; longitud; aferencia');
  for (const w of p.walls) o.push([clean(w.id), w.dir, num(w.a), num(w.c), num(w.L), num(w.trib)].join('; '));
  o.push('', '[otypes]', '# nombre; tipo(P/V); ancho; alto; antepecho');
  for (const t of p.otypes) o.push([clean(t.name), t.kind, num(t.w), num(t.h), num(t.sill)].join('; '));
  o.push('', '[openings]', '# muro; tipo; distancia desde el inicio del muro');
  for (const t of p.openings) o.push([clean(t.wall), clean(t.type), num(t.off)].join('; '));
  o.push('', '[panels]', '# id; x0; y0; ancho; alto');
  for (const r of p.panels) o.push([clean(r.id), num(r.x0), num(r.y0), num(r.w), num(r.h)].join('; '));
  o.push('', '[voids]');
  for (const r of p.voids) o.push([clean(r.id), num(r.x0), num(r.y0), num(r.w), num(r.h)].join('; '));
  return o.join('\n') + '\n';
}

// Devuelve { ok, project, error }
export function loadText(text) {
  const p = newProject();
  p.walls = []; p.otypes = []; p.openings = []; p.panels = []; p.voids = []; p.storyH = [];
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  if (!lines.length || !lines[0].startsWith('MAMP')) return { ok: false, error: 'No es un archivo .mamp' };
  const ver = parseInt(lines[0].slice(4), 10);
  if (!(ver >= 1) || ver > FILE_VERSION) return { ok: false, error: `Versión de archivo no soportada: ${lines[0].slice(4).trim()}` };
  let sec = '', ln = 1;
  const fail = (m) => ({ ok: false, error: `Línea ${ln}: ${m}` });
  const split = (s) => s.split(';').map((x) => x.trim());
  for (let i = 1; i < lines.length; i++) {
    ln = i + 1;
    const t = lines[i].trim();
    if (!t || t[0] === '#') continue;
    if (t[0] === '[') { const e = t.indexOf(']'); if (e < 0) return fail('sección sin cerrar'); sec = t.slice(1, e); continue; }
    if (sec === 'storyH') {
      p.storyH = [];
      for (const s of split(t)) { const v = toD(s); if (Number.isNaN(v)) return fail('altura de piso inválida'); p.storyH.push(v); }
    } else if (sec === 'walls') {
      const f = split(t), a = toD(f[2] ?? ''), c = toD(f[3] ?? ''), L = toD(f[4] ?? ''), tr = f.length > 5 ? toD(f[5]) : 2;
      if (f.length < 5 || !f[1] || [a, c, L, tr].some(Number.isNaN)) return fail('muro inválido');
      if (f[1][0] !== 'X' && f[1][0] !== 'Y') return fail('dirección de muro debe ser X o Y');
      p.walls.push({ id: f[0], dir: f[1][0], a, c, L, trib: tr });
    } else if (sec === 'otypes') {
      const f = split(t), w = toD(f[2] ?? ''), h = toD(f[3] ?? ''), sill = toD(f[4] ?? '');
      if (f.length < 5 || !f[1] || [w, h, sill].some(Number.isNaN)) return fail('tipo de abertura inválido');
      p.otypes.push({ name: f[0], kind: f[1][0], w, h, sill });
    } else if (sec === 'openings') {
      const f = split(t), off = toD(f[2] ?? '');
      if (f.length < 3 || Number.isNaN(off)) return fail('abertura inválida');
      p.openings.push({ wall: f[0], type: f[1], off });
    } else if (sec === 'panels' || sec === 'voids') {
      const f = split(t), v = [1, 2, 3, 4].map((k) => toD(f[k] ?? ''));
      if (f.length < 5 || v.some(Number.isNaN)) return fail('rectángulo inválido');
      (sec === 'panels' ? p.panels : p.voids).push({ id: f[0], x0: v[0], y0: v[1], w: v[2], h: v[3] });
    } else {
      const eq = t.indexOf('=');
      if (eq < 0) return fail('se esperaba clave = valor');
      const k = t.slice(0, eq).trim(), v = t.slice(eq + 1).trim();
      const b = BINDS.find((x) => x[0] === sec && x[1] === k);
      if (!b) continue;                            // claves desconocidas se ignoran
      if (b[2] === 's') setPath(p, b[3], v);
      else if (b[2] === 'c') { if (!v) return fail('valor vacío en ' + k); setPath(p, b[3], v[0]); }
      else {
        const d = toD(v);
        if (Number.isNaN(d)) return fail(`${b[2] === 'i' ? 'entero' : b[2] === 'b' ? 'valor' : 'número'} inválido en ${k}`);
        setPath(p, b[3], b[2] === 'i' ? Math.trunc(d) : b[2] === 'b' ? d !== 0 : d);
      }
    }
  }
  if (p.nStories < 1 || p.nStories > 30) return { ok: false, error: 'Número de pisos fuera de rango' };
  while (p.storyH.length < p.nStories) p.storyH.push(2.8);
  p.storyH.length = p.nStories;
  for (const o of p.openings) if (!wallById(p, o.wall)) return { ok: false, error: 'Abertura en muro inexistente: ' + o.wall };
  for (const o of p.openings) if (!otype(p, o.type)) return { ok: false, error: 'Tipo de abertura inexistente: ' + o.type };
  return { ok: true, project: p };
}
