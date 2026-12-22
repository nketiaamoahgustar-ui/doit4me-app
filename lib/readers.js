const XLSX = require('xlsx');
const mammoth = require('mammoth');
const pdfParse = require('pdf-parse/lib/pdf-parse.js');
const { createWorker } = require('tesseract.js');
const { textToRows, wordsToRows } = require('./rows');

async function readFileRows(file) {
  const name = file.originalname.toLowerCase();

  if (/\.(xlsx|xls|csv)$/.test(name)) {
    const wb = XLSX.read(file.buffer, { type: 'buffer' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    return { rows: XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: '' }), source: 'excel' };
  }

  if (/\.docx$/.test(name)) {
    const { value } = await mammoth.extractRawText({ buffer: file.buffer });
    return { rows: textToRows(value), source: 'word' };
  }

  if (/\.pdf$/.test(name)) {
    const { text } = await pdfParse(file.buffer);
    return { rows: textToRows(text), source: 'pdf' };
  }

  if (/\.(png|jpe?g|webp|bmp|tiff?|gif)$/.test(name)) {
    return { rows: await imageToRows(file.buffer), source: 'ocr' };
  }

  throw new Error('This file type is not supported. Use Excel, CSV, Word, PDF or a photo.');
}

async function imageToRows(buffer) {
  const key = process.env.GOOGLE_VISION_API_KEY;
  if (key) return visionRows(buffer, key);
  return tesseractRows(buffer);
}

async function tesseractRows(buffer) {
  const worker = await createWorker('eng');
  try {
    const { data } = await worker.recognize(buffer, {}, { blocks: true });
    const words = data.words ||
      (data.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words)));
    return wordsToRows(words.map(w => ({ text: w.text, x0: w.bbox.x0, x1: w.bbox.x1, y0: w.bbox.y0, y1: w.bbox.y1 })));
  } finally {
    await worker.terminate();
  }
}

async function visionRows(buffer, key) {
  const res = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requests: [{ image: { content: buffer.toString('base64') }, features: [{ type: 'DOCUMENT_TEXT_DETECTION' }] }]
    })
  });
  const json = await res.json();
  if (!res.ok) throw new Error((json.error && json.error.message) || 'Google Vision request failed');
  const anns = (json.responses[0].textAnnotations || []).slice(1);
  const words = anns.map(a => {
    const v = a.boundingPoly.vertices;
    const xs = v.map(p => p.x || 0), ys = v.map(p => p.y || 0);
    return { text: a.description, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });
  return wordsToRows(words);
}

module.exports = { readFileRows };
