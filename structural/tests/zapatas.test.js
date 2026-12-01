import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeFooting, defaultInput, geometryError } from '../tools/zapatas/calc.js';
import { sketchFooting } from '../tools/zapatas/draw.js';
import { toDxf } from '../core/draw/drawing.js';

const near = (name, a, b, t = 1e-6) => assert.ok(Math.abs(a - b) <= t * Math.max(1, Math.abs(b)) || Math.abs(a - b) <= 1e-9, `${name}: ${a} vs ${b}`);
const kCentrada = [66.11570247933884, 61.983471074380155, 61.983471074380155, 3.409090909090908, 2.045454545454543, 218.52012201396929, 233.08813014823394, 3.796487603305786, 3.796487603305786, 0.335227963812201, 0.31422606988008456, 43.760330578512395, 1288.4369823937843, 9.999000000000002];
const kExcentrica = [425.0, -85.0, 118.05555555555556, 76.38888888888889, -34.72222222222223, 73.2253086419753, -24.000000000000004, 198.6546563763357, 76.70781893004116, 6.953997462530405, 55.75, 646.0, 85.0];
const kDoble = [100.28169014084509, -10.14084507042254, -10.14084507042254, 59.338278189849156, 24.553368229403727, 21.519230769230763, 21.00438535065298, 21.00438535065298, 1.8658917117036695, 1.7477033142621852, 36.50704225352114, 10.14084507042254, 36.50704225352114, 10.14084507042254];
const kCorrida = [425.0, -85.0, 118.05555555555556, 544.0, 554.0740740740741, -251.8518518518519, 425.3497942386833, 430.41842214872736, 556.3873799725652, 23.658024529587472, 385.3333333333333];

test('zapata centrada (libro)', () => {
  const r = analyzeFooting(defaultInput('centered'));
  const e = kCentrada;
  near('qu', r.qu, e[0]); near('qmax', r.X.qmax, e[1]); near('qmin', r.X.qmin, e[2]); near('VuX', r.X.Vu, e[3]); near('VuY', r.Y.Vu, e[4]);
  near('PhiVcX', r.X.PhiVc, e[5]); near('PhiVcY', r.Y.PhiVc, e[6]); near('MuX', r.X.Mu, e[7]); near('MuY', r.Y.Mu, e[8]); near('AsX', r.X.As, e[9]); near('AsY', r.Y.As, e[10]);
  near('VuP', r.VuP, e[11]); near('PhiVcP', r.PhiVcP, e[12]); near('AsMin', r.X.AsMin, e[13], 2e-4);
  assert.ok(r.quStatus === 'ok' && r.punch === 'ok');
});
test('zapata excéntrica y β corregido', () => {
  const r = analyzeFooting({ ...defaultInput('eccX') });
  const e = kExcentrica;
  near('Peq', r.Peq, e[0]); near('dV', r.Vx, e[1]); near('qu', r.qu, e[2]); near('qmax', r.X.qmax, e[3]); near('qmin', r.X.qmin, e[4]);
  near('VuX', r.X.Vu, e[5]); near('VuY', r.Y.Vu, e[6]); near('PhiVcX', r.X.PhiVc, e[7]); near('MuX', r.X.Mu, e[8]); near('AsX', r.X.As, e[9]);
  near('VuP', r.VuP, e[10]); near('beamMu', r.beamMuX, e[11]); near('beamVu', r.beamVuX, e[12]);
  near('PhiVcP corregido', r.PhiVcP, 0.17 * (1 + 2 / 2.5) * Math.sqrt(21) * r.bo * r.dP * 1000, 1e-9);
  assert.ok(r.partialContact);
});
test('zapata excéntrica doble', () => {
  const r = analyzeFooting(defaultInput('eccXY')); const e = kDoble;
  near('P', r.Peq, e[0]); near('Vx', r.Vx, e[1]); near('Vy', r.Vy, e[2]); near('qu', r.qu, e[3]); near('VuX', r.X.Vu, e[4]); near('VuY', r.Y.Vu, e[5]);
  near('MuX', r.X.Mu, e[6]); near('MuY', r.Y.Mu, e[7]); near('AsX', r.X.As, e[8]); near('AsY', r.Y.As, e[9]);
  near('bMuX', r.beamMuX, e[10]); near('bVuX', r.beamVuX, e[11]); near('bMuY', r.beamMuY, e[12]); near('bVuY', r.beamVuY, e[13]);
});
test('zapata corrida', () => {
  const r = analyzeFooting(defaultInput('strip')); const e = kCorrida;
  near('Peq', r.Peq, e[0]); near('dV', r.Vx, e[1]); near('qu', r.qu, e[2]); near('Pu mayorada', r.PdUsed, e[3]); near('qmax', r.X.qmax, e[4]); near('qmin', r.X.qmin, e[5]);
  near('VuX', r.X.Vu, e[6]); near('PhiVcX', r.X.PhiVc, e[7]); near('MuX', r.X.Mu, e[8]); near('AsX', r.X.As, e[9]);
  near('VuP', r.VuP, (1.6 * 340 / 3.6) * (3.6 - (0.4 + 0.65) * (1.0 + 0.67)), 1e-9);
});
test('croquis y DXF para las cuatro tipologías; validación de geometría', () => {
  for (const k of ['centered', 'eccX', 'eccXY', 'strip']) {
    const i = defaultInput(k), r = analyzeFooting(i);
    const g = { B: i.B * 1000, L: i.L * 1000, h: i.h * 1000, rec: i.rec * 1000, cx: i.x * 1000, cy: i.y * 1000, colPos: k === 'centered' ? 0 : k === 'eccXY' ? 2 : 1, dbx: 15.9, sbx: 150, dby: 15.9, sby: 150, nd: 4, dbd: 15.9, lap: 600 };
    const d = sketchFooting(g, { dX: r.X.d * 1000, dY: r.Y.d * 1000, qmaxX: r.X.qmax, qminX: r.X.qmin, qmaxY: r.Y.qmax, qminY: r.Y.qmin });
    assert.ok(d.ents.length > 100); assert.ok(toDxf(d).includes('EOF'));
  }
  assert.ok(geometryError({ ...defaultInput('centered'), x: 2 })); assert.equal(geometryError(defaultInput('centered')), null);
});
