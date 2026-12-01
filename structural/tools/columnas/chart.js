// Diagrama de interacción: curva ΦPn–ΦMn y puntos de carga (SVG, admite valores negativos de P).
const nice = (range, target) => {
  if (!(range > 0)) return 1;
  const raw = range / target, mag = 10 ** Math.floor(Math.log10(raw)), f = raw / mag;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * mag;
};
const fmtT = (v, st) => { const d = Math.max(0, -Math.floor(Math.log10(st))); return Math.abs(v) < st * 1e-6 ? '0' : v.toFixed(d); };

// curve: [{x: ΦMn, y: ΦPn}], loads: [{x: |Mu|, y: Pu, tone: 'ok'|'bad'|'mute'}]
export function interactionChart({ curve, loads = [], xLabel = '', yLabel = '', w = 640, hgt = 400 }) {
  const m = { l: 62, r: 14, t: 14, b: 44 };
  let xmax = 0, ymin = 0, ymax = 0;
  for (const p of curve) { xmax = Math.max(xmax, p.x); ymin = Math.min(ymin, p.y); ymax = Math.max(ymax, p.y); }
  for (const p of loads) { xmax = Math.max(xmax, p.x); ymin = Math.min(ymin, p.y); ymax = Math.max(ymax, p.y); }
  if (xmax <= 0) xmax = 1;
  if (ymax <= ymin) ymax = ymin + 1;
  const sx = nice(xmax, 8), sy = nice(ymax - ymin, 8);
  xmax = Math.ceil((xmax * 1.03) / sx) * sx;
  const y0 = Math.floor(ymin / sy) * sy;
  let y1 = Math.ceil((ymax * 1.03) / sy) * sy;
  if (y1 <= y0) y1 = y0 + sy;
  const X = (v) => m.l + (v / xmax) * (w - m.l - m.r), Y = (v) => hgt - m.b - ((v - y0) / (y1 - y0)) * (hgt - m.t - m.b);
  let g = '';
  for (let v = 0; v <= xmax + sx * 1e-6; v += sx) g += `<line x1="${X(v).toFixed(1)}" x2="${X(v).toFixed(1)}" y1="${m.t}" y2="${hgt - m.b}" class="grid"/><text x="${X(v).toFixed(1)}" y="${hgt - m.b + 14}" text-anchor="middle">${fmtT(v, sx)}</text>`;
  for (let v = Math.ceil(y0 / sy) * sy; v <= y1 + sy * 1e-6; v += sy) g += `<line x1="${m.l}" x2="${w - m.r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="grid"/><text x="${m.l - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${fmtT(v, sy)}</text>`;
  const zero = y0 < 0 && y1 > 0 ? `<line x1="${m.l}" x2="${w - m.r}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" class="axis"/>` : '';
  const path = `<polyline fill="none" stroke="var(--accent)" stroke-width="2.2" points="${curve.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ')}"/>`;
  const col = { ok: 'var(--ok)', bad: 'var(--bad)', mute: 'var(--mute)' };
  const pts = loads.map((p) => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3.6" fill="${col[p.tone] || col.mute}"/>`).join('');
  const lx = w - m.r - 176, ly = m.t + 8;
  const leg = `<g><rect x="${lx - 6}" y="${ly - 6}" width="174" height="62" rx="4" style="fill:var(--panel);stroke:var(--line)"/>` +
    `<line x1="${lx}" x2="${lx + 18}" y1="${ly + 6}" y2="${ly + 6}" stroke="var(--accent)" stroke-width="2.2"/><text x="${lx + 26}" y="${ly + 10}" style="fill:var(--ink)">Capacidad ΦPn–ΦMn</text>` +
    `<circle cx="${lx + 9}" cy="${ly + 26}" r="3.6" fill="var(--ok)"/><text x="${lx + 26}" y="${ly + 30}" style="fill:var(--ink)">Carga OK</text>` +
    `<circle cx="${lx + 9}" cy="${ly + 44}" r="3.6" fill="var(--bad)"/><text x="${lx + 26}" y="${ly + 48}" style="fill:var(--ink)">Carga no cumple</text></g>`;
  return `<svg class="chart" viewBox="0 0 ${w} ${hgt}" role="img" aria-label="Diagrama de interacción">${g}${zero}<rect x="${m.l}" y="${m.t}" width="${w - m.l - m.r}" height="${hgt - m.t - m.b}" fill="none" class="axis"/>` +
    `<clipPath id="cpl"><rect x="${m.l}" y="${m.t}" width="${w - m.l - m.r}" height="${hgt - m.t - m.b}"/></clipPath><g clip-path="url(#cpl)">${path}${pts}</g>${leg}` +
    `<text x="${(m.l + w - m.r) / 2}" y="${hgt - 6}" text-anchor="middle" class="ax">${xLabel}</text><text transform="translate(13 ${hgt / 2}) rotate(-90)" text-anchor="middle" class="ax">${yLabel}</text></svg>`;
}
