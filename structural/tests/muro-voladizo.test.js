import test from 'node:test';
import assert from 'node:assert/strict';
import { wallDesign, defaultInput, pressureAt, reinforcement } from '../tools/muro-voladizo/calc.js';
import { wallScheme } from '../tools/muro-voladizo/draw.js';
import { toDxf } from '../core/draw/drawing.js';

const near = (name, a, b, t = 1e-9) => assert.ok(Math.abs(a - b) <= t, `${name}: ${a} vs ${b}`);
test('muro en voladizo: Rankine, equilibrio y diseño (referencias C++)', () => {
  const inp = defaultInput(), o = wallDesign(inp);
  const ka = Math.tan((30 * Math.PI) / 180) ** 2;
  near('Ka', o.Ka, ka); near('base', o.B, 3.0); near('Pa', o.Pa, 0.5 * ka * 18 * 3.45 * 3.45); near('Pq', o.Pq, ka * 10 * 3.45);
  let sum = 0; const N = 2000; for (let i = 0; i < N; i++) sum += pressureAt(o, ((i + 0.5) * o.B) / N) * (o.B / N);
  near('∫q = ΣV', sum, o.sumV, 1e-3 * o.sumV); near('FSv', o.FSv, o.Mr / o.Mo, 1e-12);
  assert.ok(o.okV && o.okQ); assert.equal(o.chk.length, 4);
  near('Mu base pantalla', o.chk[0].Mu, 1.6 * ((ka * 18 * 27) / 6 + (ka * 10 * 9) / 2));
  assert.ok(wallDesign({ ...inp, beta: 15 }).Ka > o.Ka);
  const d = wallDesign({ ...inp, Bh: 0.3, Bt: 0.1 }); assert.ok(!d.okV || !d.okD);
  const e = wallDesign({ ...inp, Bh: 0.2, Bt: 0, tb: 0.3, tt: 0.2 }); assert.ok(e.qmax > 0 && Number.isFinite(e.qmax));
});
test('armado, croquis y DXF del muro', () => {
  const inp = defaultInput(), o = wallDesign(inp), r = reinforcement(inp, o);
  assert.equal(r.main.length, 4); assert.equal(r.minimum.length, 3); assert.equal(r.handoff.type, 'wall'); assert.ok(r.handoff.wsv > 0);
  const d = wallScheme(inp, o); assert.ok(d.ents.length > 30 && toDxf(d).includes('EOF'));
});
