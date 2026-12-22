const XLSX = require('xlsx');
const { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, WidthType } = require('docx');
const PptxGenJS = require('pptxgenjs');
const { totalOf } = require('./rows');

const finalOf = (s, pct) => Number((totalOf(s) * pct / 100).toFixed(2));

// Excel: Student Name | one column per score | Total (SUM formula) | Final (Total x pct / 100 formula)
function toXlsx({ students, labels, pct }) {
  const n = labels.length, C = i => XLSX.utils.encode_col(i), tot = n + 1, fin = n + 2;
  const aoa = [['Student Name', ...labels, 'Total Score', `Final ${pct}%`]];
  students.forEach(s => aoa.push([s.name, ...s.parts.map(p => (p === '' ? 0 : Number(p))), null, null]));
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  students.forEach((s, k) => {
    const row = k + 2;
    ws[C(tot) + row] = { t: 'n', f: `SUM(${C(1)}${row}:${C(n)}${row})` };
    ws[C(fin) + row] = { t: 'n', f: `${C(tot)}${row}*${pct}/100` };
  });
  ws['!ref'] = `A1:${C(fin)}${students.length + 1}`;
  ws['!cols'] = [{ wch: 30 }, ...labels.map(() => ({ wch: 14 })), { wch: 12 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Scores');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

async function toDocx({ students, pct }) {
  const cell = t => new TableCell({ width: { size: 3000, type: WidthType.DXA }, children: [new Paragraph(String(t))] });
  const data = [['Student Name', 'Total Score', `Final ${pct}%`], ...students.map(s => [s.name, String(totalOf(s)), String(finalOf(s, pct))])];
  const rows = data.map(r => new TableRow({ children: r.map(cell) }));
  const doc = new Document({
    sections: [{
      children: [
        new Paragraph({ children: [new TextRun({ text: 'Student Scores', bold: true, size: 32 })] }),
        new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } })
      ]
    }]
  });
  return Packer.toBuffer(doc);
}

async function toPptx({ students, pct }) {
  const p = new PptxGenJS();
  p.layout = 'LAYOUT_WIDE';
  const s0 = p.addSlide();
  s0.addText('Student Scores', { x: 0.6, y: 0.5, w: 12, h: 0.9, fontSize: 34, bold: true });
  s0.addText(`${students.length} students, final mark at ${pct}% of total`, { x: 0.6, y: 1.5, w: 12, h: 0.5, fontSize: 18 });
  for (let i = 0; i < students.length; i += 12) {
    const sl = p.addSlide();
    sl.addText(`Scores (${i / 12 + 1})`, { x: 0.6, y: 0.4, w: 12, h: 0.8, fontSize: 28, bold: true });
    const hdr = ['Student Name', 'Total Score', `Final ${pct}%`].map(t => ({ text: t, options: { bold: true } }));
    const body = students.slice(i, i + 12).map(s => [s.name, String(totalOf(s)), String(finalOf(s, pct))]);
    sl.addTable([hdr, ...body], {
      x: 0.6, y: 1.4, w: 12, colW: [6, 3, 3], fontSize: 14,
      border: { type: 'solid', color: 'BBBBBB', pt: 1 }
    });
  }
  return p.write({ outputType: 'nodebuffer' });
}

module.exports = { toXlsx, toDocx, toPptx };
