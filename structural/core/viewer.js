// Visor SVG con zoom (rueda / pellizco) y arrastre. Recibe el SVG como texto.
import { h } from './ui.js';

export function svgViewer(svgText, { height = '60vh' } = {}) {
  const box = h('div', { class: 'viewer', style: { height, touchAction: 'none', cursor: 'grab' } });
  box.innerHTML = svgText;
  const svg = box.querySelector('svg');
  svg.style.height = '100%'; svg.style.maxHeight = 'none';
  const vb0 = svg.getAttribute('viewBox').split(' ').map(Number);
  let vb = [...vb0];
  const set = () => svg.setAttribute('viewBox', vb.map((v) => v.toFixed(2)).join(' '));
  const pts = new Map();
  let lastDist = 0;
  const toWorld = (cx, cy) => { const r = svg.getBoundingClientRect(), s = Math.max(vb[2] / r.width, vb[3] / r.height); return { x: vb[0] + (cx - r.left - (r.width - vb[2] / s) / 2) * s, y: vb[1] + (cy - r.top - (r.height - vb[3] / s) / 2) * s, s }; };
  const zoom = (k, cx, cy) => { const w = toWorld(cx, cy); vb[2] *= k; vb[3] *= k; const w2 = toWorld(cx, cy); vb[0] += w.x - w2.x; vb[1] += w.y - w2.y; set(); };
  box.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
  box.addEventListener('pointerdown', (e) => { box.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); box.style.cursor = 'grabbing'; });
  box.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { const s = toWorld(0, 0).s; vb[0] -= (e.clientX - prev.x) * s; vb[1] -= (e.clientY - prev.y) * s; set(); }
    else if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastDist) zoom(lastDist / d, (a.x + b.x) / 2, (a.y + b.y) / 2);
      lastDist = d;
    }
  });
  const up = (e) => { pts.delete(e.pointerId); lastDist = 0; box.style.cursor = 'grab'; };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('dblclick', () => { vb = [...vb0]; set(); });
  return box;
}
