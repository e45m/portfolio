import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultInput, slabLimits, slabSection, sectionSketchData } from '../tools/losa-puente/calc.js';
import { slabScheme } from '../tools/losa-puente/draw.js';
import { barAreaMm2, barDb } from '../core/rc/strip.js';
import { toDxf } from '../core/draw/drawing.js';

const near = (name, a, b, t = 1e-9) => assert.ok(Math.abs(a - b) <= t * Math.max(1, Math.abs(b)), `${name}: ${a} vs ${b}`);
const kSlab = [0.00027970818066932654, 0.0004565348027201299, 9.308240238360448e-05, 0.0001517684940476771, 2.88];

test('losa de puente: valores del libro y correcciones', () => {
  const inp = defaultInput(), L = slabLimits(inp);
  const c = { name: 'Centro', d: 16, Mu: 0.27, AsProv: 5.4, AsDistProv: 5.4, Vd: 1.82 }, a = { ...c, Mu: 0.44 };
  const rc = slabSection(inp, L, c), ra = slabSection(inp, L, a);
  near('rho centro', rc.rho, kSlab[0], 1e-6); near('rho apoyo', ra.rho, kSlab[1], 1e-6);
  near('rho dist centro', rc.rhoDist, kSlab[2], 1e-6); near('rho dist apoyo', ra.rhoDist, kSlab[3], 1e-6); near('As dist', rc.AsDistReq, kSlab[4], 1e-6);
  near('rhoMin (14/fy)', L.rhoMin, 14 / 4200); near('nu', rc.nuU, 1.82 / (1 * 0.16)); near('AsReq (rhoMin)', rc.AsReq, (14 / 4200) * 100 * 16);
  assert.ok(rc.flex === 'ok' && rc.shear === 'ok' && rc.dist === 'ok');
  assert.notEqual(slabSection(inp, L, { ...c, Vd: 20 }).shear, 'ok');
  assert.equal(slabSection(inp, L, { ...c, Mu: 50 }).flex, 'bad');
  near('beta1', L.beta1, 0.85); near('rhoMax', L.rhoMax, 0.75 * 0.85 * 0.85 * 280 / 4200 * 0.003 / (4200 / 2040000 + 0.003));
});
test('croquis de la losa', () => {
  const inp = defaultInput(), L = slabLimits(inp), s = { name: 'Centro', d: 16, Mu: 0.27, AsProv: 5.4, AsDistProv: 5.4, Vd: 1.82 };
  const sk = sectionSketchData(inp, L, s, barDb(inp.barMain), barDb(inp.barDist), barAreaMm2);
  const d = slabScheme(inp, s, { ...sk, dbMain: barDb(inp.barMain), dbDist: barDb(inp.barDist) });
  assert.ok(d.ents.length > 40 && toDxf(d).includes('EOF')); assert.ok(sk.c > 0 && sk.epsS > 0.003);
});
