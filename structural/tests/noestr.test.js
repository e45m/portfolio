import test from 'node:test';
import assert from 'node:assert/strict';
import { seismicParams, elementForce, anchorCheck } from '../tools/no-estructurales/calc.js';
const close = (a, b, t = 1e-9) => assert.ok(Math.abs(a - b) <= t, `${a} vs ${b}`);
test('Fp con límites', () => {
  const sp = seismicParams({ Aa: 0.15, Av: 0.2, soil: 'D', group: 1 });
  close(sp.as, 0.15 * sp.Fa * sp.I);
  const f = elementForce(sp, { ap: 1, Rp: 2.5, Wp: 10, hx: 12, hn: 12 });
  close(f.coef, Math.max(0.75 * sp.as, (sp.as * 3) / 2.5)); close(f.Fp, f.coef * 10);
  const g = elementForce(sp, { ap: 2.5, Rp: 1, Wp: 1, hx: 12, hn: 12 }); close(g.coef, 4 * sp.as);
  assert.ok(elementForce(sp, { ap: 1, Rp: 5, Wp: 1, hx: 0, hn: 12 }).warn.length > 0);
});
test('anclajes', () => {
  const a = anchorCheck({ Fh: 5, Fv: 1 }, { n: 4, Wp: 10, zcg: 1, base: 1, Tn: 5, Vn: 5 });
  close(a.V, 1.25); close(a.Mo, 5); close(a.Mr, 4.5); assert.ok(a.overturn); close(a.T, 0.25);
});
