import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadText, saveText } from '../tools/mamposteria/mampio.js';
import { analyze } from '../tools/mamposteria/analysis.js';
import { design } from '../tools/mamposteria/design.js';
import { designSlab, designStair, designFoundation } from '../tools/mamposteria/floor.js';

const here = new URL('.', import.meta.url);
const text = fs.readFileSync(new URL('../tools/mamposteria/nocaima.mamp', here), 'utf8');
const G = JSON.parse(fs.readFileSync(new URL('golden_nocaima.json', here), 'utf8'));
const { project: p } = loadText(text);
const close = (a, b, tol = 1e-7, msg = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg} ${a} vs ${b}`);

test('archivo .mamp: carga y ida y vuelta', () => {
  assert.equal(p.walls.length, 69);
  const t2 = saveText(p), r = loadText(t2);
  assert.ok(r.ok); assert.equal(saveText(r.project), t2);
  assert.equal(loadText('hola').ok, false);
  assert.equal(loadText('MAMP 99\n').ok, false);
  assert.equal(loadText('MAMP 1\n[walls]\nX1; X; a; 0; 1\n').ok, false);
  assert.equal(loadText('MAMP 1\n[openings]\nX9; P1; 1\n').ok, false);
});

const a = analyze(p), d = design(p, a);
test('FHE y pesos igual que C++', () => {
  const F = a.f;
  for (const k of ['Ta', 'Sa', 'Vs', 'W', 'k']) close(F[k], G[k], 1e-9, k);
  close(F.sp.Fa, G.Fa); close(F.sp.Fv, G.Fv);
  G.levels.forEach((l, i) => { close(F.lv[i].W, l.W, 1e-9); close(F.lv[i].F, l.F, 1e-9); close(F.lv[i].Vstory, l.V, 1e-9); close(a.lw[i].xm, l.xm, 1e-9); close(a.lw[i].areaLoad, l.areaLoad, 1e-9); });
});
test('rigidez, torsión y derivas igual que C++', () => {
  close(a.maxDrift, G.maxDrift, 1e-8);
  G.stories.forEach((s, i) => {
    const r = a.st[i];
    close(r.rig.sumRx, s.sumRx, 1e-9); close(r.rig.sumRy, s.sumRy, 1e-9); close(r.rig.Xr, s.Xr, 1e-9); close(r.rig.J, s.J, 1e-9);
    close(r.driftX, s.driftX, 1e-8); close(r.driftY, s.driftY, 1e-8);
    s.totX.forEach((v, j) => close(r.dx.total[j], v, 1e-8)); s.totY.forEach((v, j) => close(r.dy.total[j], v, 1e-8));
  });
});
test('diseño de muros igual que C++', () => {
  assert.equal(d.nFail, G.design.nFail); assert.equal(d.nEdge, G.design.nEdge);
  for (const g of G.design.walls) {
    const w = d.st[g.s - 1].w[g.j];
    close(w.D, g.D, 1e-9); close(w.Vu[0], g.Vu0, 1e-8); close(w.Vu[1], g.Vu1, 1e-8); close(w.phiVm[0], g.phi0, 1e-8); close(w.phiVm[1], g.phi1, 1e-8);
    close(w.VsReq[0], g.Vs0, 1e-8); close(w.AsReq, g.As, 1e-8); close(w.sigma, g.sig, 1e-8); assert.equal(w.ok ? 1 : 0, g.ok);
  }
});
test('placa, escalera, cimentación, Título E igual que C++', () => {
  const s = designSlab(p);
  for (const [k, v] of [['wu', 'wu'], ['Mu', 'Mu'], ['Vu', 'Vu'], ['deflL', 'defl'], ['hMin', 'hMin'], ['AsProvided', 'AsProv']]) close(s[k], G.slab[v], 1e-9, k);
  close(s.o.AsNeed, G.slab.AsNeed); close(s.o.phiVc, G.slab.phiVc); assert.equal(s.ok ? 1 : 0, G.slab.ok);
  const st = designStair(p).out;
  close(st.wuFlight, G.stair.wuF); close(st.wuLanding, G.stair.wuL); close(st.RA, G.stair.RA); close(st.RB, G.stair.RB);
  close(st.chk[0].Mu, G.stair.Mu0, 1e-7); close(st.chk[0].o.AsNeed, G.stair.As0, 1e-7); close(st.chk[1].Mu, G.stair.Mu1, 1e-7);
  const f = designFoundation(p, a, d), g = G.fnd;
  for (const [k, v] of [['A', 'A'], ['P', 'P'], ['Pu', 'Pu'], ['Wplate', 'Wplate'], ['Wbeams', 'Wbeams'], ['qStatic', 'qStatic'], ['qSeismicMax', 'qMax'], ['qSeismicMin', 'qMin'], ['ex', 'ex'], ['ey', 'ey'], ['concreteM3', 'conc']]) close(f[k], g[v], 1e-8, k);
  close(f.walls[0].o.AsNeed, g.w0AsNeed, 1e-8);
});

import { buildPlans } from '../tools/mamposteria/plans.js';
test('planos: mismas láminas y entidades que C++', () => {
  const sl = designSlab(p), f = designFoundation(p, a, d);
  const sheets = buildPlans(p, a, d, sl, f);
  assert.deepEqual(sheets.map((s) => [s.file, s.dwg.ents.length]), G.sheets.map((s) => [s.file, s.n]));
});

import { toIfc, ifcGuid } from '../tools/mamposteria/ifc.js';
import { computeAll, buildReport, buildFichas } from '../tools/mamposteria/report.js';
import { buildPackage, buildZip } from '../tools/mamposteria/package.js';
import { crc32, utf8 } from '../core/export/zip.js';
import { toDxf } from '../core/draw/drawing.js';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

test('IFC: estructura y referencias válidas', () => {
  const ifc = toIfc(p);
  assert.ok(ifc.startsWith('ISO-10303-21;') && ifc.includes('END-ISO-10303-21;'));
  const count = (k) => ifc.split(k).length - 1;
  assert.equal(count('=IFCWALL('), p.walls.length * p.nStories); assert.equal(count('=IFCBUILDINGSTOREY('), p.nStories); assert.equal(count('=IFCSLAB('), p.panels.length * p.nStories);
  const ids = [...ifc.matchAll(/^#(\d+)=/gm)].map((m) => +m[1]);
  assert.equal(ids.length, Math.max(...ids));
  for (const m of ifc.matchAll(/#(\d+)/g)) assert.ok(+m[1] >= 1 && +m[1] <= ids.length);
  assert.equal(ifc.length, G.ifcLen - 23, 'mismo tamaño que el IFC de C++ (sin el campo de firma del ejemplo)');
  assert.equal(ifcGuid(7).length, 22); assert.equal(ifcGuid(7), ifcGuid(7)); assert.notEqual(ifcGuid(7), ifcGuid(8));
});
test('docx/zip: CRC y estructura legibles por unzip', () => {
  assert.equal(crc32(utf8('123456789')), 0xcbf43926);
  const R = computeAll(p), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mamp-'));
  fs.writeFileSync(path.join(tmp, 'a.docx'), buildReport(p, R).bytes());
  fs.writeFileSync(path.join(tmp, 'b.docx'), buildFichas(p, true).bytes());
  fs.writeFileSync(path.join(tmp, 'all.zip'), buildZip(p, undefined, R));
  for (const f of ['a.docx', 'b.docx', 'all.zip']) { const out = execFileSync('unzip', ['-tq', path.join(tmp, f)]).toString(); assert.match(out, /No errors/); }
  const names = buildPackage(p, undefined, R).map((f) => f.name);
  assert.ok(names.includes('informe_calculo.docx') && names.includes('modelo.ifc') && names.filter((x) => x.endsWith('.dxf')).length === 12);
});
test('DXF: formato válido (pares código/valor y EOF)', () => {
  const sl = designSlab(p), f = designFoundation(p, a, d);
  for (const s of buildPlans(p, a, d, sl, f)) {
    const t = toDxf(s.dwg).split('\n'); assert.equal(t[t.length - 2], 'EOF'); assert.equal((t.length - 1) % 2, 0);
  }
});
