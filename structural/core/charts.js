// Gráficos SVG simples (líneas) sin dependencias.
export function lineChart({ series, w = 560, hgt = 260, xLabel = '', yLabel = '', markers = [] }) {
  const m = { l: 48, r: 12, t: 12, b: 36 };
  const xs = series.flatMap((s) => s.pts.map((p) => p.x)), ys = series.flatMap((s) => s.pts.map((p) => p.y));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = 0, y1 = Math.max(...ys) * 1.1 || 1;
  const X = (x) => m.l + ((x - x0) / (x1 - x0 || 1)) * (w - m.l - m.r), Y = (y) => hgt - m.b - ((y - y0) / (y1 - y0 || 1)) * (hgt - m.t - m.b);
  const nice = (a, b, k) => { const st = (b - a) / k, p = 10 ** Math.floor(Math.log10(st)), f = st / p, s = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; const o = []; for (let v = Math.ceil(a / s) * s; v <= b + 1e-9; v += s) o.push(+v.toFixed(10)); return o; };
  let g = '';
  for (const v of nice(x0, x1, 6)) g += `<line x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${hgt - m.b}" class="grid"/><text x="${X(v)}" y="${hgt - m.b + 14}" text-anchor="middle">${v}</text>`;
  for (const v of nice(y0, y1, 5)) g += `<line x1="${m.l}" x2="${w - m.r}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  const cols = ['var(--accent)', 'var(--warn)', 'var(--ok)'];
  const paths = series.map((s, i) => `<polyline fill="none" stroke="${s.color || cols[i % 3]}" stroke-width="2" points="${s.pts.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ')}"/>`).join('');
  const mk = markers.map((q) => `<circle cx="${X(q.x)}" cy="${Y(q.y)}" r="4.5" fill="var(--bad)"/><text x="${X(q.x) + 8}" y="${Y(q.y) - 8}" class="mk">${q.label}</text>`).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${hgt}" role="img">${g}<line x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${hgt - m.b}" class="axis"/><line x1="${m.l}" x2="${w - m.r}" y1="${hgt - m.b}" y2="${hgt - m.b}" class="axis"/>${paths}${mk}` +
    `<text x="${(m.l + w - m.r) / 2}" y="${hgt - 4}" text-anchor="middle" class="ax">${xLabel}</text><text transform="translate(12 ${hgt / 2}) rotate(-90)" text-anchor="middle" class="ax">${yLabel}</text></svg>`;
}
