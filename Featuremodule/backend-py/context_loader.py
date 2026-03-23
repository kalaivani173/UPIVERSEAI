"""
context_loader.py

Reads all files from the /context-files folder and merges them
into the UPI_SYSTEM_CONTEXT so GPT-4o has full knowledge of them.

Supported file types:
  .txt  — plain text (NPCI circulars, notes, specs)
  .pdf  — PDF documents (RBI guidelines, product docs)
  .docx — Word documents (product canvases, templates)
  .md   — Markdown files (wikis, READMEs)
  .json — JSON data (UPI transaction schemas, API specs)

HOW TO USE:
  Drop any file into: Featuremodule/backend-py/context-files/
  The server picks it up on startup or after /api/context/reload.
"""

import os
import json
import pathlib

CONTEXT_DIR = pathlib.Path(__file__).parent / "context-files"
ALLOWED_EXTENSIONS = {".txt", ".pdf", ".docx", ".md", ".json"}
MAX_CHARS_PER_FILE = 120000  # Increased to handle full NPCI spec (~80 KB)


def extract_txt(file_path: pathlib.Path) -> str:
    return file_path.read_text(encoding="utf-8", errors="ignore")


def extract_md(file_path: pathlib.Path) -> str:
    return file_path.read_text(encoding="utf-8", errors="ignore")


def extract_json(file_path: pathlib.Path) -> str:
    raw = file_path.read_text(encoding="utf-8", errors="ignore")
    try:
        parsed = json.loads(raw)
        return json.dumps(parsed, indent=2)
    except Exception:
        return raw


def extract_pdf(file_path: pathlib.Path) -> str:
    try:
        import pdfplumber
        text_parts = []
        with pdfplumber.open(str(file_path)) as pdf:
            for page in pdf.pages:
                t = page.extract_text()
                if t:
                    text_parts.append(t)
        return "\n".join(text_parts)
    except Exception as e:
        return f"[PDF extraction failed: {e}]"


def extract_docx(file_path: pathlib.Path) -> str:
    try:
        from docx import Document
        doc = Document(str(file_path))
        return "\n".join(p.text for p in doc.paragraphs if p.text.strip())
    except Exception as e:
        return f"[DOCX extraction failed: {e}]"


async def load_context_files() -> str:
    """
    Reads every allowed file in context-files/ and returns
    a combined string to append to the system prompt.
    """
    CONTEXT_DIR.mkdir(parents=True, exist_ok=True)

    files = [
        f for f in CONTEXT_DIR.iterdir()
        if f.is_file() and f.suffix.lower() in ALLOWED_EXTENSIONS
    ]

    if not files:
        print("   [i] context-files/ is empty -- using base UPI context only")
        return ""

    print(f"\n   [+] Loading {len(files)} context file(s):")

    sections = []
    for file_path in sorted(files):
        ext = file_path.suffix.lower()
        label = file_path.stem.replace("-", " ").replace("_", " ").upper()

        try:
            if ext == ".txt":
                text = extract_txt(file_path)
            elif ext == ".md":
                text = extract_md(file_path)
            elif ext == ".json":
                text = extract_json(file_path)
            elif ext == ".pdf":
                text = extract_pdf(file_path)
            elif ext == ".docx":
                text = extract_docx(file_path)
            else:
                continue

            trimmed = text.strip()[:MAX_CHARS_PER_FILE]
            sections.append(
                f"\n### CONTEXT FILE: {label}\n"
                f"Source: {file_path.name}\n"
                f"---\n{trimmed}\n---"
            )
            print(f"      [OK] {file_path.name} ({len(trimmed)} chars)")

        except Exception as e:
            print(f"      [WARN] {file_path.name} -- failed to read: {e}")

    if not sections:
        return ""

    return "\n\n## ADDITIONAL KNOWLEDGE BASE (from uploaded context files)\n" + "\n".join(sections)
