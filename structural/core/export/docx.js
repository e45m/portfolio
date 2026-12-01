// Escritor mínimo de .docx (OOXML) sin dependencias.
import { zipStore } from './zip.js';

export const xmlEscape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ' ');
const run = (t, bold) => `<w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${xmlEscape(t)}</w:t></w:r>`;

export class Docx {
  constructor() { this.body = ''; }
  title(t) { this.body += `<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr>${run(t)}</w:p>`; }
  heading(l, t) { l = Math.min(3, Math.max(1, l)); this.body += `<w:p><w:pPr><w:pStyle w:val="Heading${l}"/></w:pPr>${run(t)}</w:p>`; }
  para(t, bold = false) { this.body += `<w:p>${run(t, bold)}</w:p>`; }
  bullet(t) { this.body += `<w:p><w:pPr><w:pStyle w:val="ListBullet"/></w:pPr>${run(t)}</w:p>`; }
  pageBreak() { this.body += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'; }
  table(rows, widths = []) {
    if (!rows.length) return;
    const nc = Math.max(...rows.map((r) => r.length)), total = 9360;
    let w = Array(nc).fill(Math.floor(total / nc));
    if (widths.length === nc) { const s = widths.reduce((a, b) => a + b, 0); w = widths.map((x) => Math.floor((total * x) / s)); }
    let t = `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:tblBorders>`;
    for (const e of ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']) t += `<w:${e} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`;
    t += '</w:tblBorders></w:tblPr><w:tblGrid>' + w.map((x) => `<w:gridCol w:w="${x}"/>`).join('') + '</w:tblGrid>';
    rows.forEach((r, ri) => {
      t += '<w:tr>' + (ri === 0 ? '<w:trPr><w:tblHeader/></w:trPr>' : '');
      for (let c = 0; c < nc; c++) {
        const v = c < r.length ? r[c] : '';
        t += `<w:tc><w:tcPr><w:tcW w:w="${w[c]}" w:type="dxa"/>${ri === 0 ? '<w:shd w:val="clear" w:color="auto" w:fill="D9E2F3"/>' : ''}</w:tcPr><w:p><w:pPr><w:spacing w:before="20" w:after="20"/></w:pPr>${run(v, ri === 0)}</w:p></w:tc>`;
      }
      t += '</w:tr>';
    });
    this.body += t + '</w:tbl><w:p/>';
  }
  bytes() {
    const ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', hd = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const ct = `${hd}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`;
    const rels = `${hd}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
    const drels = `${hd}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    const sty = (id, name, sz, bold, before, extra = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="${before}" w:after="120"/>${extra}</w:pPr><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>${bold ? '<w:b/>' : ''}<w:sz w:val="${sz}"/></w:rPr></w:style>`;
    const styles = `${hd}<w:styles ${ns}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="20"/><w:lang w:val="es-CO"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:after="80"/></w:pPr></w:style>` +
      sty('Title', 'Title', 40, true, 0) + sty('Heading1', 'heading 1', 30, true, 280, '<w:outlineLvl w:val="0"/>') + sty('Heading2', 'heading 2', 24, true, 200, '<w:outlineLvl w:val="1"/>') + sty('Heading3', 'heading 3', 21, true, 160, '<w:outlineLvl w:val="2"/>') +
      '<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="360" w:hanging="260"/></w:pPr></w:style></w:styles>';
    const doc = `${hd}<w:document ${ns}><w:body>${this.body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    return zipStore([{ name: '[Content_Types].xml', data: ct }, { name: '_rels/.rels', data: rels }, { name: 'word/document.xml', data: doc }, { name: 'word/_rels/document.xml.rels', data: drels }, { name: 'word/styles.xml', data: styles }]);
  }
}
