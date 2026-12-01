// Mini-biblioteca de interfaz (DOM puro, sin dependencias).
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && k !== 'list' && k !== 'type') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; el.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return el;
}
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

// Campo enlazado a un objeto: field('f\'m', obj, 'fm', { unit:'kN/m²', step:100 })
export function field(label, obj, key, o = {}) {
  const type = o.type || (typeof obj[key] === 'number' ? 'number' : typeof obj[key] === 'boolean' ? 'check' : 'text');
  const onCh = () => o.onChange && o.onChange(obj[key]);
  let input;
  if (type === 'select') {
    input = h('select', { onchange: (e) => { const v = e.target.value; obj[key] = typeof obj[key] === 'number' ? Number(v) : v; onCh(); } },
      o.options.map(([val, txt]) => h('option', { value: val, selected: String(val) === String(obj[key]) }, txt)));
  } else if (type === 'check') {
    input = h('input', { type: 'checkbox', checked: !!obj[key], onchange: (e) => { obj[key] = e.target.checked; onCh(); } });
  } else if (type === 'number') {
    input = h('input', { type: 'number', value: obj[key], step: o.step ?? 'any', min: o.min, max: o.max, inputMode: 'decimal',
      oninput: (e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) { obj[key] = v; onCh(); } } });
  } else {
    input = h('input', { type: 'text', value: obj[key] ?? '', oninput: (e) => { obj[key] = e.target.value; onCh(); } });
  }
  return h('label', { class: 'field' + (type === 'check' ? ' check' : ''), title: o.hint || '' },
    h('span', { class: 'lab' }, label, o.unit ? h('em', {}, ' ' + o.unit) : null), input, o.hint ? h('small', {}, o.hint) : null);
}
export const grid = (...kids) => h('div', { class: 'grid' }, kids);
export const card = (title, ...kids) => h('section', { class: 'card' }, title ? h('h3', {}, title) : null, kids);
export const note = (txt, tone = '') => h('p', { class: 'note ' + tone }, txt);

export function badge(text, tone = '') { return h('span', { class: 'badge ' + tone }, text); }
export function stat(label, value, tone = '', sub = '') {
  return h('div', { class: 'stat ' + tone }, h('div', { class: 'v' }, value), h('div', { class: 'l' }, label), sub ? h('div', { class: 's' }, sub) : null);
}

// Tabla de solo lectura. rows: arrays de celdas (string | Node | { t, tone }).
export function dataTable(headers, rows, o = {}) {
  const cell = (c, tag = 'td') => { const isObj = c && typeof c === 'object' && !c.nodeType; return h(tag, { class: (isObj && c.tone) || '' }, isObj ? c.t : c); };
  return h('div', { class: 'tablewrap' + (o.scroll ? ' scroll' : '') }, h('table', { class: 'data' },
    h('thead', {}, h('tr', {}, headers.map((x) => cell(x, 'th')))),
    h('tbody', {}, rows.map((r) => h('tr', { class: r.tone || '' }, (r.cells || r).map((c) => cell(c)))))));
}

// Tabla editable. cols: [{ key, label, type:'text'|'number'|'select', options, step, w }]
export function editTable(cols, rows, o = {}) {
  const wrap = h('div', { class: 'tablewrap scroll edit' + (o.tall ? ' tall' : '') });
  const render = () => {
    clear(wrap);
    const tb = h('tbody');
    rows.forEach((r, i) => {
      const tr = h('tr', {}, h('td', { class: 'idx' }, i + 1), cols.map((c) => {
        let inp;
        if (c.type === 'select') inp = h('select', { onchange: (e) => { r[c.key] = e.target.value; o.onChange && o.onChange(); } }, c.options.map((v) => h('option', { value: v, selected: v === r[c.key] }, v)));
        else if (c.type === 'number') inp = h('input', { type: 'number', step: c.step ?? 'any', value: r[c.key], inputMode: 'decimal', oninput: (e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) { r[c.key] = v; o.onChange && o.onChange(); } } });
        else inp = h('input', { type: 'text', value: r[c.key] ?? '', oninput: (e) => { r[c.key] = e.target.value; o.onChange && o.onChange(); } });
        return h('td', {}, inp);
      }), h('td', { class: 'act' }, h('button', { class: 'ico', title: 'Eliminar fila', type: 'button', onclick: () => { rows.splice(i, 1); render(); o.onChange && o.onChange(); } }, '×')));
      tb.append(tr);
    });
    wrap.append(h('table', { class: 'data' }, h('thead', {}, h('tr', {}, h('th', {}, '#'), cols.map((c) => h('th', { style: c.w ? { minWidth: c.w } : {} }, c.label)), h('th'))), tb));
  };
  render();
  const add = () => { rows.push(o.newRow ? o.newRow(rows) : {}); render(); o.onChange && o.onChange(); wrap.scrollTop = wrap.scrollHeight; };
  const bar = h('div', { class: 'row-actions' }, h('button', { class: 'btn small', type: 'button', onclick: add }, '+ Agregar fila'), h('span', { class: 'count' }, ''));
  return h('div', { class: 'edit-wrap' }, wrap, bar, o.help ? h('small', { class: 'help' }, o.help) : null);
}

export function tabs(items, o = {}) {
  const bar = h('div', { class: 'tabs', role: 'tablist' }), body = h('div', { class: 'tabbody' });
  let cur = -1;
  const buttons = items.map((it, i) => h('button', { class: 'tab', type: 'button', role: 'tab', onclick: () => select(i) }, it.label));
  bar.append(...buttons);
  function select(i) {
    cur = i; buttons.forEach((b, k) => b.classList.toggle('on', k === i));
    clear(body); const c = items[i].render(); body.append(c);
    try { sessionStorage.setItem(o.key || 'tab', String(i)); } catch (e) { /* sin almacenamiento */ }
  }
  let start = o.start ?? 0;
  try { const s = sessionStorage.getItem(o.key || 'tab'); if (s != null && +s < items.length) start = +s; } catch (e) { /* ignorar */ }
  select(start);
  return { el: h('div', { class: 'tabs-wrap' }, bar, body), select, current: () => cur };
}

let toastEl;
export function toast(msg, tone = '') {
  if (!toastEl) { toastEl = h('div', { class: 'toast-host' }); document.body.append(toastEl); }
  const t = h('div', { class: 'toast ' + tone }, msg); toastEl.append(t);
  setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3700);
}

// Persistencia ligera por herramienta (localStorage con try/catch)
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
};

// Selector de archivo → texto
export function pickFile(accept, asText = true) {
  return new Promise((res) => {
    const inp = h('input', { type: 'file', accept }); inp.onchange = () => {
      const f = inp.files[0]; if (!f) return res(null);
      const r = new FileReader(); r.onload = () => res({ name: f.name, data: r.result }); asText ? r.readAsText(f) : r.readAsArrayBuffer(f);
    }; inp.click();
  });
}
