// Croquis del muro en voladizo: geometría, empujes, presión de contacto y cotas (mm de modelo).
import { Drawing, Layer } from '../../core/draw/drawing.js';
import { tn } from '../../core/rc/stair-draw.js';
import { pressureAt } from './calc.js';

export function wallScheme(inp, o) {
  const d = new Drawing();
  const H = inp.H * 1000, hf = inp.hf * 1000, Bt = inp.Bt * 1000, tt = inp.tt * 1000, tb = inp.tb * 1000, Bh = inp.Bh * 1000, B = o.B * 1000;
  const top = hf + H, th = Math.max(14, B / 70), bt = Math.tan((inp.beta * Math.PI) / 180);
  d.polyline([{ x: 0, y: 0 }, { x: B, y: 0 }, { x: B, y: hf }, { x: Bt + tb, y: hf }, { x: Bt + tt, y: top }, { x: Bt, y: top }, { x: Bt, y: hf }, { x: 0, y: hf }], Layer.Concrete, true);
  const xe = B + 0.45 * B, ys = top + (Bh + tb - tt) * bt, Df = inp.Df * 1000;
  d.line({ x: Bt + tt, y: top }, { x: B, y: ys }, Layer.Soil);
  d.line({ x: B, y: ys }, { x: xe, y: ys + 0.45 * B * bt }, Layer.Soil);
  d.line({ x: xe, y: 0 }, { x: xe, y: ys + 0.45 * B * bt }, Layer.Soil);
  d.line({ x: 0, y: hf + Df }, { x: Bt, y: hf + Df }, Layer.Soil);
  d.line({ x: -0.1 * B, y: hf + Df }, { x: 0, y: hf + Df }, Layer.Soil);
  d.line({ x: -0.1 * B, y: 0 }, { x: xe, y: 0 }, Layer.Soil);
  const Hp = o.Hp * 1000, Wp = 0.28 * B;
  d.polyline([{ x: B, y: 0 }, { x: B + Wp, y: 0 }, { x: B, y: Hp }], Layer.Dim, true);
  d.text({ x: B + Wp, y: -1.8 * th }, `Pa = ${tn(o.Pa, 1)} kN/m`, th, Layer.Dim, 'r');
  if (o.Pq > 0) d.text({ x: B + Wp, y: -3.4 * th }, `Pq = ${tn(o.Pq, 1)} kN/m`, th, Layer.Dim, 'r');
  d.text({ x: B + 0.5 * th, y: Hp + 1.2 * th }, `Ka = ${tn(o.Ka, 3)}  ·  H' = ${tn(o.Hp, 2)} m`, th, Layer.Dim, 'l');
  const qm = Math.max(o.qmax, 1e-6), dep = 0.45 * hf + 0.2 * H, pp = [{ x: 0, y: 0 }];
  for (let i = 0; i <= 40; i++) { const x = (B * i) / 40; pp.push({ x, y: (-dep * pressureAt(o, x / 1000)) / qm }); }
  pp.push({ x: B, y: 0 });
  d.polyline(pp, Layer.Dim, true);
  d.text({ x: 0, y: -dep - 1.6 * th }, `qmax = ${tn(o.qmax, 1)} kPa`, th, Layer.Dim, 'l');
  d.text({ x: B, y: -dep - 1.6 * th }, `qmin = ${tn(o.qmin, 1)} kPa`, th, Layer.Dim, 'r');
  d.dimH(0, B, -dep - 3.5 * th, -1 * th, `B = ${tn(B / 1000, 2)} m`, th);
  d.dimV(hf, top, -0.1 * B, -1.5 * th, `H = ${tn(H / 1000, 2)} m`, th);
  d.dimV(0, hf, -0.1 * B, -1.5 * th, tn(hf / 1000, 2), th);
  d.text({ x: 0, y: top + 6 * th }, 'Muro de contención en voladizo (muro pantalla)', th * 1.15, Layer.Text, 'l');
  d.text({ x: 0, y: top + 4.2 * th }, `FS volcamiento = ${tn(o.FSv, 2)}   FS deslizamiento = ${tn(o.FSd, 2)}   e = ${tn(o.e, 3)} m`, th, Layer.Dim, 'l');
  return d;
}
