// Modelo de dibujo 2D vectorial (mm de modelo, Y hacia arriba): exporta a DXF R12 y a SVG.
export const Layer = { Concrete: 0, Rebar: 1, Stirrup: 2, Dim: 3, Text: 4, Axis: 5, Soil: 6 };
export const LAYERS = [
  { name: 'CONCRETO', aci: 7, dashed: false, css: '#7c8797' }, { name: 'ACERO', aci: 1, dashed: false, css: '#e5484d' },
  { name: 'ESTRIBOS', aci: 3, dashed: false, css: '#30a46c' }, { name: 'COTAS', aci: 4, dashed: false, css: '#3b9ede' },
  { name: 'TEXTO', aci: 2, dashed: false, css: '#b7791f' }, { name: 'EJES', aci: 6, dashed: true, css: '#c471ed' },
  { name: 'SUELO', aci: 8, dashed: true, css: '#8b8d98' },
];
export const textWidth = (s, h) => 0.62 * h * [...s].length;

export class Drawing {
  constructor() { this.ents = []; }
  line(a, b, layer) { this.ents.push({ k: 'line', layer, a, b }); }
  polyline(pts, layer, closed = false) { this.ents.push({ k: 'poly', layer, pts: pts.map((p) => ({ ...p })), closed, fill: false }); }
  rect(a, b, layer, shade = false) {
    this.ents.push({ k: 'poly', layer, closed: true, fill: shade, pts: [{ x: a.x, y: a.y }, { x: b.x, y: a.y }, { x: b.x, y: b.y }, { x: a.x, y: b.y }] });
  }
  circle(c, r, layer, fill = false) { this.ents.push({ k: 'circle', layer, a: c, r, fill }); }
  text(at, s, h, layer = Layer.Text, ha = 'c') { this.ents.push({ k: 'text', layer, a: at, r: h, s: String(s), ha }); }
  dimH(x0, x1, y, off, label, h) {
    const yl = y + off, t = h * 0.45, ext = off >= 0 ? h * 0.4 : -h * 0.4, s = off >= 0 ? h * 0.25 : -h * 0.25;
    this.line({ x: x0, y: y + s }, { x: x0, y: yl + ext }, Layer.Dim);
    this.line({ x: x1, y: y + s }, { x: x1, y: yl + ext }, Layer.Dim);
    this.line({ x: x0, y: yl }, { x: x1, y: yl }, Layer.Dim);
    this.line({ x: x0 - t, y: yl - t }, { x: x0 + t, y: yl + t }, Layer.Dim);
    this.line({ x: x1 - t, y: yl - t }, { x: x1 + t, y: yl + t }, Layer.Dim);
    this.text({ x: (x0 + x1) / 2, y: yl + (off >= 0 ? h * 0.9 : -h * 0.9) }, label, h, Layer.Dim, 'c');
  }
  dimV(y0, y1, x, off, label, h) {
    const xl = x + off, t = h * 0.45, ext = off >= 0 ? h * 0.4 : -h * 0.4, s = off >= 0 ? h * 0.25 : -h * 0.25;
    this.line({ x: x + s, y: y0 }, { x: xl + ext, y: y0 }, Layer.Dim);
    this.line({ x: x + s, y: y1 }, { x: xl + ext, y: y1 }, Layer.Dim);
    this.line({ x: xl, y: y0 }, { x: xl, y: y1 }, Layer.Dim);
    this.line({ x: xl - t, y: y0 - t }, { x: xl + t, y: y0 + t }, Layer.Dim);
    this.line({ x: xl - t, y: y1 - t }, { x: xl + t, y: y1 + t }, Layer.Dim);
    this.text({ x: xl + (off >= 0 ? h * 0.6 : -h * 0.6), y: (y0 + y1) / 2 }, label, h, Layer.Dim, off >= 0 ? 'l' : 'r');
  }
  leader(from, to, label, h, layer = Layer.Text, ha = 'l') {
    this.line(from, to, Layer.Dim);
    const g = h * 0.4;
    this.text({ x: to.x + (ha === 'l' ? g : ha === 'r' ? -g : 0), y: to.y }, label, h, layer, ha);
  }
  append(d, dx, dy, k = 1) {
    for (const e of d.ents) {
      const c = JSON.parse(JSON.stringify(e));
      if (c.a) { c.a.x = c.a.x * k + dx; c.a.y = c.a.y * k + dy; }
      if (c.b) { c.b.x = c.b.x * k + dx; c.b.y = c.b.y * k + dy; }
      if (c.r) c.r *= k;
      if (c.pts) for (const p of c.pts) { p.x = p.x * k + dx; p.y = p.y * k + dy; }
      this.ents.push(c);
    }
  }
  bounds() {
    if (!this.ents.length) return null;
    let x0 = 1e300, y0 = 1e300, x1 = -1e300, y1 = -1e300;
    const ext = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    for (const e of this.ents) {
      if (e.k === 'line') { ext(e.a.x, e.a.y); ext(e.b.x, e.b.y); }
      else if (e.k === 'circle') { ext(e.a.x - e.r, e.a.y - e.r); ext(e.a.x + e.r, e.a.y + e.r); }
      else if (e.k === 'poly') e.pts.forEach((p) => ext(p.x, p.y));
      else {
        const w = textWidth(e.s, e.r), xs = e.ha === 'l' ? e.a.x : e.ha === 'c' ? e.a.x - w / 2 : e.a.x - w;
        ext(xs, e.a.y - e.r * 0.6); ext(xs + w, e.a.y + e.r * 0.6);
      }
    }
    return { x0, y0, x1, y1 };
  }
}

const MAP = [['ø', '%%c'], ['Ø', '%%c'], ['°', '%%d'], ['±', '%%p'], ['á', 'a'], ['é', 'e'], ['í', 'i'], ['ó', 'o'], ['ú', 'u'], ['ü', 'u'], ['ñ', 'n'],
  ['Á', 'A'], ['É', 'E'], ['Í', 'I'], ['Ó', 'O'], ['Ú', 'U'], ['Ñ', 'N'], ['Ü', 'U'], ['Φ', 'Phi'], ['φ', 'phi'], ['ρ', 'rho'], ['β', 'beta'], ['ε', 'eps'],
  ['Δ', 'Delta'], ['σ', 'sigma'], ['λ', 'lambda'], ['ψ', 'psi'], ['α', 'alpha'], ['ν', 'nu'], ['μ', 'mu'], ['·', '.'], ['×', 'x'], ['−', '-'], ['–', '-'],
  ['≤', '<='], ['≥', '>='], ['²', '2'], ['³', '3'], ['√', 'sqrt'], ['′', "'"], ['″', '"'], ['’', "'"], ['«', '"'], ['»', '"'], ['→', '->']];
export function dxfText(s) {
  let out = '';
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c < 128) { if (ch === '%') out += '%%%'; else if (c >= 32) out += ch; continue; }
    const m = MAP.find((q) => q[0] === ch);
    out += m ? m[1] : '?';
  }
  return out;
}

export function toDxf(d) {
  const o = [];
  const code = (c, v) => { o.push(String(c).padStart(3, ' '), String(v)); };
  const num = (v) => v.toFixed(4);
  const b = d.bounds() || { x0: 0, y0: 0, x1: 1, y1: 1 };
  const ext = Math.max(b.x1 - b.x0, b.y1 - b.y0);
  const used = LAYERS.map(() => false);
  d.ents.forEach((e) => { used[e.layer] = true; });
  code(0, 'SECTION'); code(2, 'HEADER'); code(9, '$ACADVER'); code(1, 'AC1009'); code(9, '$LTSCALE'); code(40, num(Math.max(1, ext / 250)));
  code(9, '$EXTMIN'); code(10, num(b.x0)); code(20, num(b.y0)); code(30, '0.0'); code(9, '$EXTMAX'); code(10, num(b.x1)); code(20, num(b.y1)); code(30, '0.0'); code(0, 'ENDSEC');
  code(0, 'SECTION'); code(2, 'TABLES'); code(0, 'TABLE'); code(2, 'LTYPE'); code(70, 2);
  code(0, 'LTYPE'); code(2, 'CONTINUOUS'); code(70, 0); code(3, 'Solid line'); code(72, 65); code(73, 0); code(40, '0.0');
  code(0, 'LTYPE'); code(2, 'DASHED'); code(70, 0); code(3, 'Dashed'); code(72, 65); code(73, 2); code(40, '15.0'); code(49, '10.0'); code(49, '-5.0'); code(0, 'ENDTAB');
  code(0, 'TABLE'); code(2, 'LAYER'); code(70, Math.max(1, used.filter(Boolean).length));
  LAYERS.forEach((l, i) => { if (used[i]) { code(0, 'LAYER'); code(2, l.name); code(70, 0); code(62, l.aci); code(6, l.dashed ? 'DASHED' : 'CONTINUOUS'); } });
  code(0, 'ENDTAB'); code(0, 'ENDSEC');
  code(0, 'SECTION'); code(2, 'ENTITIES');
  for (const e of d.ents) {
    const ln = LAYERS[e.layer].name;
    if (e.k === 'line') {
      code(0, 'LINE'); code(8, ln); code(10, num(e.a.x)); code(20, num(e.a.y)); code(30, '0.0'); code(11, num(e.b.x)); code(21, num(e.b.y)); code(31, '0.0');
    } else if (e.k === 'circle') {
      if (e.fill) {
        const v = [];
        for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + (k * Math.PI) / 4; v.push({ x: e.a.x + e.r * Math.cos(a), y: e.a.y + e.r * Math.sin(a) }); }
        for (const q of [[0, 1, 2, 3], [0, 3, 4, 5], [0, 5, 6, 7]]) {
          code(0, 'SOLID'); code(8, ln);
          [q[0], q[1], q[3], q[2]].forEach((idx, j) => { code(10 + j, num(v[idx].x)); code(20 + j, num(v[idx].y)); code(30 + j, '0.0'); });
        }
      } else { code(0, 'CIRCLE'); code(8, ln); code(10, num(e.a.x)); code(20, num(e.a.y)); code(30, '0.0'); code(40, num(e.r)); }
    } else if (e.k === 'poly') {
      code(0, 'POLYLINE'); code(8, ln); code(66, 1); code(10, '0.0'); code(20, '0.0'); code(30, '0.0'); code(70, e.closed ? 1 : 0);
      for (const p of e.pts) { code(0, 'VERTEX'); code(8, ln); code(10, num(p.x)); code(20, num(p.y)); code(30, '0.0'); }
      code(0, 'SEQEND'); code(8, ln);
    } else {
      code(0, 'TEXT'); code(8, ln); code(10, num(e.a.x)); code(20, num(e.a.y)); code(30, '0.0'); code(40, num(e.r)); code(1, dxfText(e.s));
      code(72, e.ha === 'l' ? 0 : e.ha === 'c' ? 1 : 2); code(11, num(e.a.x)); code(21, num(e.a.y)); code(31, '0.0'); code(73, 2);
    }
  }
  code(0, 'ENDSEC'); code(0, 'EOF');
  return o.join('\n') + '\n';
}

// SVG para visualizar en pantalla (Y se invierte). opts.view = {x0,y0,x1,y1} para encuadrar una zona.
export function toSvg(d, opts = {}) {
  const b = opts.view || d.bounds() || { x0: 0, y0: 0, x1: 1, y1: 1 };
  const w = b.x1 - b.x0, h = b.y1 - b.y0, sw = Math.max(w, h) / 900;
  const Y = (y) => (-y).toFixed(2), X = (x) => x.toFixed(2);
  const dark = !!opts.dark;
  const col = (l) => LAYERS[l].css;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${X(b.x0)} ${Y(b.y1)} ${X(w)} ${X(h)}" style="stroke-linecap:round;stroke-linejoin:round">`;
  for (const e of d.ents) {
    const c = col(e.layer), dash = LAYERS[e.layer].dashed ? ` stroke-dasharray="${sw * 6} ${sw * 3}"` : '';
    if (e.k === 'line') s += `<line x1="${X(e.a.x)}" y1="${Y(e.a.y)}" x2="${X(e.b.x)}" y2="${Y(e.b.y)}" stroke="${c}" stroke-width="${sw}"${dash}/>`;
    else if (e.k === 'circle') s += `<circle cx="${X(e.a.x)}" cy="${Y(e.a.y)}" r="${e.r.toFixed(2)}" stroke="${c}" stroke-width="${sw}" fill="${e.fill ? c : 'none'}"/>`;
    else if (e.k === 'poly') {
      const pts = e.pts.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ');
      s += `<${e.closed ? 'polygon' : 'polyline'} points="${pts}" stroke="${c}" stroke-width="${sw}" fill="${e.fill ? c : 'none'}" fill-opacity="${e.fill ? 0.25 : 1}"${dash}/>`;
    } else {
      const anchor = e.ha === 'l' ? 'start' : e.ha === 'c' ? 'middle' : 'end';
      const t = String(e.s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      s += `<text x="${X(e.a.x)}" y="${Y(e.a.y - e.r * 0.35)}" font-size="${e.r.toFixed(2)}" text-anchor="${anchor}" fill="${c}" stroke="none" font-family="Arial,sans-serif">${t}</text>`;
    }
  }
  return s + '</svg>';
}
