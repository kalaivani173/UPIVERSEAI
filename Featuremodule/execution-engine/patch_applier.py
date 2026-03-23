"""
Safely write generated Java files into UPISim source tree.
Keeps backups and generates unified diffs.
"""
import difflib
import shutil
from pathlib import Path
from typing import Optional
import os
from dotenv import load_dotenv

load_dotenv()

UPISIM = Path(os.getenv("UPISIM_PATH", ""))
PKG    = os.getenv("BASE_PACKAGE", "com.npci.UPISim")

_backups: dict[str, str] = {}  # path → original content


def _target_path(subpkg: str, file_name: str) -> Path:
    return UPISIM / "src/main/java" / PKG.replace(".", "/") / subpkg / file_name


def apply_patches(files: list[dict]) -> list[dict]:
    """
    Write each file to disk. Returns list of diff objects.
    Each diff: {fileName, subpkg, oldCode, newCode, diff, isNew}
    """
    diffs = []
    for f in files:
        path = _target_path(f["subpkg"], f["fileName"])
        path.parent.mkdir(parents=True, exist_ok=True)

        old_code = ""
        if path.exists():
            old_code = path.read_text(encoding="utf-8")
            _backups[str(path)] = old_code

        new_code = f["content"]
        path.write_text(new_code, encoding="utf-8")

        diff = _make_diff(old_code, new_code, f["fileName"])
        diffs.append({
            "fileName": f["fileName"],
            "subpkg":   f["subpkg"],
            "oldCode":  old_code,
            "newCode":  new_code,
            "diff":     diff,
            "isNew":    f.get("isNew", True),
        })

    return diffs


def restore_backups():
    """Roll back all written files to their original state."""
    for path_str, original in _backups.items():
        p = Path(path_str)
        if original:
            p.write_text(original, encoding="utf-8")
        else:
            p.unlink(missing_ok=True)
    _backups.clear()


def _make_diff(old: str, new: str, filename: str) -> str:
    old_lines = old.splitlines(keepends=True) if old else []
    new_lines = new.splitlines(keepends=True)
    result = difflib.unified_diff(
        old_lines, new_lines,
        fromfile=f"a/{filename}",
        tofile=f"b/{filename}",
        lineterm=""
    )
    return "\n".join(result)
