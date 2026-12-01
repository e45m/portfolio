import test from 'node:test';
import assert from 'node:assert/strict';
import { windPressures, lambdaFactor } from '../tools/viento/calc.js';

const close = (a, b, t = 1e-9) => assert.ok(Math.abs(a - b) <= t, `${a} vs ${b}`);
test('λ tabulado e interpolado', () => {
  close(lambdaFactor(4.5, 'C'), 1.21); close(lambdaFactor(18, 'D'), 1.87); close(lambdaFactor(3, 'B'), 1);
  close(lambdaFactor(5.25, 'C'), 1.25); close(lambdaFactor(10.5, 'B'), 1.05);
});
test('ps = λ·Kzt·I·ps10 con valores de tabla', () => {
  const r = windPressures({ V: 100, exposure: 'C', group: 'III', Kzt: 1.1, h: 10.5, theta: 0 });
  close(r.factor, 1.45 * 1.1 * 1.15);
  close(r.cases[0].ps10[0], 0.29); close(r.cases[0].ps[0], 0.29 * r.factor); close(r.cases[0].ps[4], -0.35 * r.factor);
});
test('interpolación en θ y en V', () => {
  const a = windPressures({ V: 100, theta: 12.5, exposure: 'B', h: 4.5, group: 'II' }).cases[0].ps10[0];
  close(a, (0.33 + 0.37) / 2, 1e-12);
  const v = windPressures({ V: 90, theta: 0, exposure: 'B', h: 4.5, group: 'II' }).cases[0].ps10[0];
  close(v, 0.19 + ((8100 - 6400) / (10000 - 6400)) * (0.29 - 0.19), 1e-12);
  const c = windPressures({ V: 100, theta: 25, exposure: 'B', h: 4.5, group: 'II' });
  assert.equal(c.cases.length, 2); close(c.cases[1].ps10[4], -0.06); close(c.cases[1].ps10[0], 0.37);
  close(windPressures({ V: 100, theta: 40, exposure: 'B', h: 4.5, group: 'II' }).cases[0].ps10[0], 0.33);
});
test('dimensión a y advertencias', () => {
  const r = windPressures({ L: 20, B: 10, h: 6 }); close(r.a, Math.max(Math.min(1, 2.4), 0.4, 0.9));
  assert.ok(windPressures({ h: 20 }).warnings.length > 0); assert.ok(windPressures({ V: 150 }).warnings.length > 0);
});
