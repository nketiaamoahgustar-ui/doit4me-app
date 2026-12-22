const path = require('path');
const express = require('express');
const multer = require('multer');
const { rowsToStudents, textToRows } = require('./lib/rows');
const { readFileRows } = require('./lib/readers');
const { toXlsx, toDocx, toPptx } = require('./lib/exporters');

const app = express();
const PORT = process.env.PORT || 3000;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Import a file (multipart field "file") or pasted text (JSON field "text")
app.post('/api/import', upload.single('file'), async (req, res) => {
  try {
    let rows, source;
    if (req.file) {
      ({ rows, source } = await readFileRows(req.file));
    } else {
      rows = textToRows((req.body && req.body.text) || '');
      source = 'paste';
    }
    const { labels, students } = rowsToStudents(rows, source === 'excel');
    if (!students.length) {
      return res.status(422).json({ error: 'No student rows were found. Check the file or the pasted text.' });
    }
    res.json({ source, labels, students });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

const EXPORTERS = {
  xlsx: { fn: toXlsx, type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name: 'doit4me_scores.xlsx' },
  docx: { fn: toDocx, type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', name: 'doit4me_scores.docx' },
  pptx: { fn: toPptx, type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', name: 'doit4me_scores.pptx' }
};

// Export approved students only
app.post('/api/export/:kind', async (req, res) => {
  const ex = EXPORTERS[req.params.kind];
  if (!ex) return res.status(404).json({ error: 'Unknown export type.' });
  try {
    const { students = [], labels = [], pct = 30 } = req.body || {};
    const approved = students.filter(s => s.approved && Array.isArray(s.parts) && s.parts.length);
    if (!approved.length) return res.status(400).json({ error: 'Nothing is approved yet.' });
    const buf = await ex.fn({ students: approved, labels, pct: Number(pct) || 30 });
    res.setHeader('Content-Type', ex.type);
    res.setHeader('Content-Disposition', `attachment; filename="${ex.name}"`);
    res.send(buf);
  } catch (err) {
    res.status(500).json({ error: 'Export failed: ' + err.message });
  }
});

app.listen(PORT, () => console.log(`DOIT4ME running at http://localhost:${PORT}`));
