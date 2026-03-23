"""
Run Maven tests on UPISim and stream output line-by-line.
"""
import asyncio
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import AsyncGenerator
import os
from dotenv import load_dotenv

load_dotenv()

UPISIM = Path(os.getenv("UPISIM_PATH", ""))


async def run_tests(log_callback) -> dict:
    await log_callback("[runner] Starting: mvn clean test")

    proc = await asyncio.create_subprocess_exec(
        "mvn", "clean", "test", "-f", str(UPISIM / "pom.xml"),
        "--no-transfer-progress",
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT,
        cwd=str(UPISIM),
    )

    log_lines = []

    async for line in _read_lines(proc):
        clean = line.rstrip()
        log_lines.append(clean)
        if len(log_lines) > 120:
            log_lines.pop(0)
        await log_callback(clean)

    await proc.wait()
    return_code = proc.returncode

    summary = _parse_surefire(UPISIM / "target/surefire-reports")

    if return_code != 0 and summary["total"] == 0:
        error_lines = [l for l in log_lines if "ERROR" in l or "error:" in l or "COMPILATION ERROR" in l]
        summary["compileError"] = "\n".join(error_lines[:30])
        summary["passed"] = 0
        summary["failed"] = 1
        summary["total"] = 1

    summary["returnCode"] = return_code
    summary["success"] = return_code == 0
    return summary


async def _read_lines(proc) -> AsyncGenerator[str, None]:
    while True:
        line = await proc.stdout.readline()
        if not line:
            break
        yield line.decode("utf-8", errors="replace")


def _parse_surefire(reports_dir: Path) -> dict:
    total = passed = failed = skipped = 0
    time_total = 0.0
    failures = []

    if not reports_dir.exists():
        return {"total": 0, "passed": 0, "failed": 0, "skipped": 0, "time": "0s", "failures": []}

    for xml_file in reports_dir.glob("TEST-*.xml"):
        try:
            tree = ET.parse(xml_file)
            root = tree.getroot()
            total   += int(root.attrib.get("tests",    0))
            failed  += int(root.attrib.get("failures", 0)) + int(root.attrib.get("errors", 0))
            skipped += int(root.attrib.get("skipped",  0))
            time_total += float(root.attrib.get("time", 0))
            for tc in root.findall(".//testcase"):
                for fail in tc.findall("failure") + tc.findall("error"):
                    failures.append({
                        "test":    f"{tc.attrib.get('classname','')}.{tc.attrib.get('name','')}",
                        "message": fail.attrib.get("message", ""),
                        "detail":  (fail.text or "")[:300],
                    })
        except Exception:
            pass

    passed = total - failed - skipped
    return {
        "total": total, "passed": passed, "failed": failed,
        "skipped": skipped, "time": f"{time_total:.1f}s", "failures": failures,
    }


def extract_error_text(logs: list) -> str:
    relevant = []
    capture = False
    for line in logs:
        if any(k in line for k in ["ERROR", "COMPILATION ERROR", "error:", "Tests run:", "BUILD FAILURE"]):
            capture = True
        if capture:
            relevant.append(line)
        if len(relevant) > 60:
            break
    return "\n".join(relevant)
