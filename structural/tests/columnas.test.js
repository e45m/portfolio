import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS, defaultMaterials, defaultRect, defaultCirc, computeRect, computeCirc, checkLoad, beta1, autoColumnBars, autoCircBars } from '../tools/columnas/calc.js';

// Valores de referencia (kN, kN·m) del libro corregido
const EXP_RECT = [
  [1672.991935, 0.0],
  [1672.991935, 81.938928],
  [1558.531922, 103.020425],
  [1421.430012, 121.099082],
  [1279.174442, 136.360428],
  [1130.055583, 149.07206],
  [971.513615, 159.634643],
  [799.53499, 168.676385],
  [727.048976, 182.138226],
  [658.985149, 197.950663],
  [518.146781, 202.184158],
  [316.633788, 174.729457],
  [95.997164, 135.664853],
  [-556.037055, 0.0]
];
const EXP_CIRC = [
  [1401.562446, 0.0],
  [1401.562446, 29.46695],
  [1392.639761, 44.441246],
  [1238.122117, 57.461354],
  [1065.781041, 67.31289],
  [877.472204, 73.500816],
  [670.030449, 75.748662],
  [471.50482, 77.801707],
  [281.96381, 79.639871],
  [24.288018, 65.183897],
  [-232.160359, 36.205325],
  [-412.773316, 9.801627],
  [-465.824514, 0.0]
];
const kN = UNITS.kN.k;
const curveCheck = (cv, exp) => {
  assert.equal(cv.pts.length, exp.length);
  cv.pts.forEach((p, i) => { assert.ok(Math.abs(p.phiPn * kN - exp[i][0]) <= 1e-3, `P[${i}] ${p.phiPn * kN} vs ${exp[i][0]}`); assert.ok(Math.abs(p.phiMn * kN - exp[i][1]) <= 1e-3, `M[${i}] ${p.phiMn * kN} vs ${exp[i][1]}`); });
};
const m = defaultMaterials();
test('curva rectangular y circular contra el libro', () => {
  curveCheck(computeRect(m, defaultRect()), EXP_RECT); curveCheck(computeCirc(m, defaultCirc()), EXP_CIRC);
  assert.ok(Math.abs(beta1(m) - 0.85) < 1e-12);
});
test('verificación de cargas', () => {
  const r = computeRect(m, defaultRect());
  const ok = checkLoad(r, 124.678 / kN, 39.5611 / kN); assert.equal(ok.status, 'ok'); assert.ok(Math.abs(ok.ratio - 0.28) < 0.01);
  assert.equal(checkLoad(r, 124.678 / kN, 400 / kN).status, 'fail');
  assert.equal(checkLoad(r, 5000 / kN, 1).status, 'out');
  assert.equal(checkLoad(r, -900 / kN, 1).status, 'fail');
});
test('selección automática de barras', () => {
  const L = autoColumnBars(15, 300, 500, 30); assert.ok(L.areaCm2 >= 15 && L.n % 2 === 0 && L.nb >= 2 && L.nh >= 2);
  const c = autoCircBars(12.57, 400); assert.ok(c.n >= 6 && c.idx >= 2 && c.idx <= 7);
});
