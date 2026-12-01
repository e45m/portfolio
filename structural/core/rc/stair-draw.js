// Croquis de escalera y esquema de cálculo (Drawing).
import { Drawing, Layer } from '../draw/drawing.js';
import { StairType, stairTypeName } from './stair.js';

export const tn = (v, dec) => { let s = v.toFixed(dec); if (s.includes('.')) { s = s.replace(/0+$/, '').replace(/\.$/, ''); } return s === '-0' ? '0' : s; };

export function stairOutline(n, g, r, tv, tl, Ll, Lr, H) {
  const pts = [{ x: 0, y: 0 }, { x: Lr, y: H }];
  if (Ll > 0) pts.push({ x: Lr, y: H + tv - tl }, { x: Lr + Ll, y: H + tv - tl }, { x: Lr + Ll, y: H + tv });
  const top = [{ x: 0, y: tv }];
  for (let i = 0; i < n; i++) { top.push({ x: i * g, y: (i + 1) * r + tv }, { x: (i + 1) * g, y: (i + 1) * r + tv }); }
  for (let i = top.length - 1; i >= 0; i--) pts.push(top[i]);
  return pts;
}

export function stairScheme(i, o) {
  const d = new Drawing();
  const g = i.g * 1000, r = i.r * 1000, t = i.t * 1000, Lr = i.n * g, H = i.n * r;
  const land = i.type === StairType.Landing;
  const Ll = land ? i.Ll * 1000 : 0, tl = i.tl * 1000, tv = o.tv * 1000;
  const th = Math.max(14, (Lr + Ll) / 60), hb = 400, ap = 250;
  d.polyline(stairOutline(i.n, g, r, tv, land ? tl : tv, Ll, Lr, H), Layer.Concrete, true);
  if (i.type === StairType.Straight || land) {
    d.rect({ x: -ap, y: tv - hb }, { x: 0, y: tv }, Layer.Concrete, true);
    d.rect({ x: Lr + Ll, y: H + tv - hb }, { x: Lr + Ll + ap, y: H + tv }, Layer.Concrete, true);
  } else if (i.type === StairType.CantStep) d.rect({ x: -ap, y: -hb }, { x: 0, y: H + tv + hb }, Layer.Concrete, true);
  d.dimH(0, Lr + Ll, -hb * 0.6, -2 * th, `Proyección horizontal = ${tn((Lr + Ll) / 1000, 2)} m`, th);
  d.dimV(0, H, Lr + Ll + ap, 2 * th, `H = ${tn(H / 1000, 2)} m`, th);
  d.text({ x: 0, y: H + tv + r + 3 * th }, stairTypeName(i.type), th * 1.15, Layer.Text, 'l');
  d.text({ x: 0, y: H + tv + r + 1.4 * th }, `Ángulo = ${tn((o.theta * 180) / Math.PI, 1)}°  ·  huella ${tn(g, 0)} mm  ·  contrahuella ${tn(r, 0)} mm  ·  garganta ${tn(t, 0)} mm`, th, Layer.Dim, 'l');
  const na = 6;
  for (let k = 0; k <= na; k++) {
    const x = ((Lr + Ll) * k) / na, yy = (x <= Lr ? (x * r) / g : H) + tv + r + 0.2 * th;
    d.line({ x, y: yy + 2.2 * th }, { x, y: yy }, Layer.Dim);
    d.line({ x: x - 0.3 * th, y: yy + 0.7 * th }, { x, y: yy }, Layer.Dim); d.line({ x: x + 0.3 * th, y: yy + 0.7 * th }, { x, y: yy }, Layer.Dim);
  }
  const ytop = tv + r + 0.2 * th + 2.2 * th;
  d.line({ x: 0, y: ytop }, { x: Lr + Ll, y: H + ytop }, Layer.Dim);
  d.text({ x: Lr * 0.28, y: (Lr * 0.28 * r) / g + tv + r + 3.2 * th }, `wu = ${tn(o.wuFlight, 2)} kPa`, th, Layer.Dim, 'r');
  const y2 = -hb * 0.6 - 9 * th;
  switch (i.type) {
    case StairType.Straight: case StairType.Landing: {
      const Lt = Lr + Ll;
      d.line({ x: 0, y: y2 }, { x: Lt, y: y2 }, Layer.Concrete);
      d.polyline([{ x: 0, y: y2 }, { x: -0.5 * th, y: y2 - 1.2 * th }, { x: 0.5 * th, y: y2 - 1.2 * th }], Layer.Concrete, true);
      d.polyline([{ x: Lt, y: y2 }, { x: Lt - 0.5 * th, y: y2 - 1.2 * th }, { x: Lt + 0.5 * th, y: y2 - 1.2 * th }], Layer.Concrete, true);
      d.text({ x: 0, y: y2 + 1.6 * th }, `RA = ${tn(o.RA, 1)} kN/m`, th, Layer.Dim, 'l');
      d.text({ x: Lt, y: y2 + 1.6 * th }, `RB = ${tn(o.RB, 1)} kN/m`, th, Layer.Dim, 'r');
      if (o.chk.length) d.text({ x: Lt / 2, y: y2 - 2.4 * th }, `Mu máx = ${tn(o.chk[0].Mu, 2)} kN·m/m`, th, Layer.Text);
      break;
    }
    case StairType.CantStep: case StairType.CentralBeam: {
      let Lv = (i.type === StairType.CantStep ? i.B : i.B / 2) * 1000, hs = t + r / 2;
      const sc = Math.min(1, (Lr * 0.6) / Lv); Lv *= sc; hs *= sc;
      d.rect({ x: -0.15 * Lv, y: y2 - hs }, { x: 0, y: y2 + hs }, Layer.Concrete, true);
      d.rect({ x: 0, y: y2 - hs }, { x: Lv, y: y2 }, Layer.Concrete, true);
      d.text({ x: Lv / 2, y: y2 + 1.6 * th }, `w = ${tn(o.RA / (Lv / sc / 1000), 1)} kN/m`, th, Layer.Dim);
      if (o.chk.length) d.text({ x: Lv / 2, y: y2 - hs - 2.4 * th }, `Mu = ${tn(o.chk[0].Mu, 2)} kN·m en el empotramiento (voladizo ${tn(Lv / sc / 1000, 2)} m)`, th, Layer.Text);
      break;
    }
    case StairType.Stringers: {
      const Lc = i.B * 1000 * 0.6, hs = (t + r / 2) * 0.6;
      d.rect({ x: 0, y: y2 - hs }, { x: Lc, y: y2 }, Layer.Concrete, true);
      d.rect({ x: -0.2 * Lc, y: y2 - 2.2 * hs }, { x: 0, y: y2 + 0.2 * hs }, Layer.Concrete, true);
      d.rect({ x: Lc, y: y2 - 2.2 * hs }, { x: 1.2 * Lc, y: y2 + 0.2 * hs }, Layer.Concrete, true);
      d.text({ x: Lc / 2, y: y2 + 1.6 * th }, `Peldaño entre zancas, luz ${tn(Math.max(0.2, i.B - i.bz), 2)} m`, th, Layer.Dim);
      if (o.chk.length) d.text({ x: Lc / 2, y: y2 - 2.2 * hs - 1.6 * th }, `Mu peldaño = ${tn(o.chk[0].Mu, 2)} kN·m`, th, Layer.Text);
      break;
    }
  }
  return d;
}
