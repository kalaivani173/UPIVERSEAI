/**
 * contextLoader.js
 *
 * Reads all files from the /context-files folder and merges them
 * into the UPI_SYSTEM_CONTEXT so GPT-4o has full knowledge of them.
 *
 * Supported file types:
 *   .txt  — plain text (NPCI circulars, notes, specs)
 *   .pdf  — PDF documents (RBI guidelines, product docs)
 *   .docx — Word documents (product canvases, templates)
 *   .md   — Markdown files (wikis, READMEs)
 *   .json — JSON data (UPI transaction schemas, API specs)
 *
 * HOW TO USE:
 *   Just drop any file into:
 *   Featuremodule/backend/context-files/
 *   The server will automatically pick it up on next restart.
 */

const fs   = require('fs');
const path = require('path');

// Lazy-load heavy parsers only when needed
let pdfParse = null;
let mammoth  = null;

const CONTEXT_DIR = path.join(__dirname, 'context-files');

// ─────────────────────────────────────────────────────
// Extractors for each file type
// ─────────────────────────────────────────────────────

async function extractTxt(filePath) {
  return fs.readFileSync(filePath, 'utf-8');
}

async function extractMd(filePath) {
  return fs.readFileSync(filePath, 'utf-8');
}

async function extractJson(filePath) {
  const raw = fs.readFileSync(filePath, 'utf-8');
  try {
    const parsed = JSON.parse(raw);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return raw;
  }
}

async function extractPdf(filePath) {
  if (!pdfParse) pdfParse = require('pdf-parse');
  const buffer = fs.readFileSync(filePath);
  const data   = await pdfParse(buffer);
  return data.text;
}

async function extractDocx(filePath) {
  if (!mammoth) mammoth = require('mammoth');
  const result = await mammoth.extractRawText({ path: filePath });
  return result.value;
}

// ─────────────────────────────────────────────────────
// Main loader — reads all files in context-files/
// ─────────────────────────────────────────────────────

async function loadContextFiles() {
  // Make sure the folder exists
  if (!fs.existsSync(CONTEXT_DIR)) {
    fs.mkdirSync(CONTEXT_DIR, { recursive: true });
    console.log('   📁 context-files/ folder created (empty)');
    return '';
  }

  const files = fs.readdirSync(CONTEXT_DIR).filter(f => {
    const ext = path.extname(f).toLowerCase();
    return ['.txt', '.pdf', '.docx', '.md', '.json'].includes(ext);
  });

  if (files.length === 0) {
    console.log('   📁 context-files/ is empty — using base UPI context only');
    return '';
  }

  console.log(`\n   📂 Loading ${files.length} context file(s):`);

  const sections = [];

  for (const file of files) {
    const filePath = path.join(CONTEXT_DIR, file);
    const ext      = path.extname(file).toLowerCase();
    const label    = file.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ').toUpperCase();

    try {
      let text = '';

      if (ext === '.txt')  text = await extractTxt(filePath);
      if (ext === '.md')   text = await extractMd(filePath);
      if (ext === '.json') text = await extractJson(filePath);
      if (ext === '.pdf')  text = await extractPdf(filePath);
      if (ext === '.docx') text = await extractDocx(filePath);

      // Trim and cap each file at 8000 chars to stay within token limits
      const trimmed = text.trim().substring(0, 8000);

      sections.push(`
### CONTEXT FILE: ${label}
Source: ${file}
---
${trimmed}
---`);

      console.log(`      ✅ ${file} (${trimmed.length} chars)`);
    } catch (err) {
      console.log(`      ⚠️  ${file} — failed to read: ${err.message}`);
    }
  }

  return sections.length > 0
    ? `\n\n## ADDITIONAL KNOWLEDGE BASE (from uploaded context files)\n${sections.join('\n')}`
    : '';
}

module.exports = { loadContextFiles };
