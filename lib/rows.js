const isNum = s => /^\d+(\.\d+)?$/.test(String(s).trim()) && +s <= 100;

const clean = rows =>
  rows.map(r => (Array.isArray(r) ? r : []).map(c => (c == null ? '' : String(c).trim())));

// Plain text: one row per line, columns split by tabs or two or more spaces
function textToRows(text) {
  return String(text)
    .split(/\r?\n/)
    .filter(l => l.trim())
    .map(l => l.trim().split(/\t|\s{2,}/));
}

// OCR words with bounding boxes -> rows of cell text
function wordsToRows(words) {
  const ws = words.filter(w => w.text && w.text.trim()).sort((a, b) => a.y0 - b.y0);
  if (!ws.length) return [];
  const hs = ws.map(w => w.y1 - w.y0).sort((a, b) => a - b);
  const h = hs[hs.length >> 1] || 10;
  const lines = [];
  for (const w of ws) {
    const cy = (w.y0 + w.y1) / 2;
    const last = lines[lines.length - 1];
    if (last && Math.abs(cy - last.cy) < h * 0.6) {
      last.words.push(w);
      last.cy = (last.cy * (last.words.length - 1) + cy) / last.words.length;
    } else {
      lines.push({ cy, words: [w] });
    }
  }
  return lines.map(l => {
    const cells = [];
    for (const w of l.words.sort((a, b) => a.x0 - b.x0)) {
      const c = cells[cells.length - 1];
      if (c && w.x0 - c.x1 < h * 1.2) {
        c.t += ' ' + w.text.trim();
        c.x1 = w.x1;
      } else {
        cells.push({ t: w.text.trim(), x1: w.x1 });
      }
    }
    return cells.map(c => c.t);
  });
}

// Table rows -> { labels, students }
function rowsToStudents(input, approved) {
  const rows = clean(input);
  const hi = rows.findIndex(r => r.filter(c => c && !isNum(c)).length >= 2);
  const hasHeader = hi >= 0;
  const H = hasHeader ? rows[hi] : [];
  const data = rows.slice(hasHeader ? hi + 1 : 0).filter(r => r.some(c => c));
  const width = Math.max(0, ...rows.map(r => r.length));

  let nameCol = H.findIndex(h => /name/i.test(h));
  if (nameCol < 0) {
    nameCol = [...Array(width).keys()].find(j => data.some(r => r[j] && !isNum(r[j])));
    if (nameCol === undefined) nameCol = 0;
  }

  const cols = [];
  const labels = [];
  for (let j = nameCol + 1; j < width; j++) {
    const h = H[j] || '';
    if (/total|final|average|grade|highest|lowest|calc|%|note|remark|comment|status|rank|position/i.test(h)) continue;
    if (data.some(r => isNum(r[j]))) {
      cols.push(j);
      labels.push(h || `Score ${cols.length}`);
    }
  }

  const students = [];
  for (const r of data) {
    const name = r[nameCol] || '';
    if (!name || isNum(name) || /total|highest|lowest|average|^name$|student name/i.test(name)) continue;
    students.push({ name, parts: cols.map(j => (r[j] || '').replace(/\s/g, '')), approved: !!approved });
  }
  return { labels, students };
}

const totalOf = s => s.parts.reduce((a, p) => a + (p === '' ? 0 : +p), 0);

module.exports = { isNum, textToRows, wordsToRows, rowsToStudents, totalOf };
