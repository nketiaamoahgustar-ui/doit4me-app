# DOIT4ME

Student score capture, checking and export.

- Search by name, or by a score such as 70.
- Upload Excel, CSV, Word, PDF or a photo, or paste a table.
- Photos are read with OCR. You can rotate, adjust contrast and crop before reading.
- The table looks like a spreadsheet: column letters, row numbers, editable cells.
- Tick rows to approve them. Only approved rows are exported.
- Export to Excel (with live formulas), Word or PowerPoint.

## Run it on your computer (VS Code)

1. Install Node.js 18 or newer from https://nodejs.org.
2. Open this folder in VS Code.
3. Open the terminal (Terminal → New Terminal) and run:

   ```
   npm install
   npm start
   ```

4. Open http://localhost:3000 in your browser.

Stop the server with Ctrl+C.

## Optional: Google Cloud Vision OCR

By default, photos are read on the server with Tesseract, which is free. The first photo takes longer because it downloads English language data, so it needs an internet connection.

For better handwriting accuracy, set a Google Cloud Vision API key as an environment variable. The key stays on the server and is never sent to the browser.

- Windows PowerShell: `$env:GOOGLE_VISION_API_KEY="your-key"; npm start`
- macOS / Linux: `GOOGLE_VISION_API_KEY=your-key npm start`

Vision charges per page, so check pricing before using it on large batches.

## Deploy it

Any host that runs Node.js will work, such as Render, Railway or Fly.io.

1. Push this folder to a GitHub repository. Do not commit `node_modules`.
2. Create a new Web Service from the repository.
3. Build command: `npm install`
4. Start command: `npm start`
5. Add `GOOGLE_VISION_API_KEY` in the host's environment settings if you want Vision OCR.

The host sets the `PORT` variable automatically, and the server already uses it.

## Limits to know about

- Scanned PDFs are not read yet. Export each page as a photo, or use a text-based PDF.
- Word and PDF files are read as plain text, so the table columns depend on how the file is laid out. Excel and CSV are the most reliable.
- Your work is saved in the browser of the device you use. It is not shared between computers. Connecting to your school's records would need a database, which is not included yet.
- Photos are sent to the server for OCR, so use a deployment you trust for student data.
