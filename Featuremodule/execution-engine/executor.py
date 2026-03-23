"""
Execution pipeline orchestrator.
Coordinates: generate → apply → test → fix → retry
"""
import asyncio
from typing import Callable, Optional
from code_generator import generate_classes, fix_compilation_errors
from patch_applier import apply_patches
from test_runner import run_tests, extract_error_text

MAX_RETRIES = 5

state: dict = {
    "status":      "idle",
    "currentStep": None,
    "retryCount":  0,
    "steps":       [],
    "testSummary": None,
    "diffs":       [],
    "logs":        [],
}

_broadcast: Optional[Callable] = None


def set_broadcast(fn: Callable):
    global _broadcast
    _broadcast = fn


async def _emit(event_type: str, payload: dict):
    if _broadcast:
        await _broadcast({"type": event_type, **payload})


async def _log(text: str, level: str = "info"):
    state["logs"].append(text)
    await _emit("log", {"text": text, "level": level})


async def _set_step(step_id: str, status: str, label: str = ""):
    state["currentStep"] = step_id
    existing = next((s for s in state["steps"] if s["id"] == step_id), None)
    entry = {"id": step_id, "label": label or step_id, "status": status}
    if existing:
        existing.update(entry)
    else:
        state["steps"].append(entry)
    await _emit("step", {"step": step_id, "status": status, "label": label})


async def run_pipeline(cr: dict):
    state.update({
        "status": "running", "currentStep": "start", "retryCount": 0,
        "steps": [], "testSummary": None, "diffs": [], "logs": [],
    })

    feature_name = cr.get("featureName", "Unknown Feature")
    feature_desc = cr.get("featureDescription", "")
    xsd_schema   = cr.get("xsdSchema", "")
    api_specs    = cr.get("apiSpecs", "")
    cr_id        = cr.get("changeRequestId", "CR-000")

    await _log("═══════════════════════════════════════════")
    await _log(f"  NPCI Change Execution Engine v1.0")
    await _log(f"  Change Request : {cr_id}")
    await _log(f"  Feature        : {feature_name}")
    await _log("═══════════════════════════════════════════")

    generated_files = []
    retry = 0

    # STEP 1 — Parse CR
    await _set_step("parse", "active", "Parse Change Request")
    await _log(f"[parse] CR: {cr_id}")
    await _log(f"[parse] Feature: {feature_name}")
    await _log(f"[parse] XSD present: {'yes' if xsd_schema else 'no'}")
    await asyncio.sleep(0.3)
    await _set_step("parse", "done", "Parse Change Request")

    # STEP 2 — Generate Code
    await _set_step("generate", "active", "Generate Java Code")
    await _log("[generate] Calling LLM to generate Java classes…")
    try:
        generated_files = await generate_classes(feature_name, feature_desc, xsd_schema, api_specs)
        await _log(f"[generate] Generated {len(generated_files)} file(s):")
        for f in generated_files:
            await _log(f"[generate]   {'[NEW]' if f.get('isNew') else '[MOD]'} {f['subpkg']}/{f['fileName']}")
        await _set_step("generate", "done", "Generate Java Code")
    except Exception as e:
        await _log(f"[generate] ERROR: {e}", "error")
        await _set_step("generate", "failed", "Generate Java Code")
        state["status"] = "failed"
        await _emit("status", {"status": "failed", "error": str(e)})
        return

    # STEP 3+ — Apply + Test + Retry loop
    while retry <= MAX_RETRIES:
        suffix = f" (retry {retry})" if retry > 0 else ""

        # Apply patches
        await _set_step("apply", "active", f"Apply Code Patches{suffix}")
        await _log(f"[apply{suffix}] Writing {len(generated_files)} file(s) to UPISim…")
        try:
            diffs = apply_patches(generated_files)
            state["diffs"] = diffs
            for d in diffs:
                await _emit("diff", {
                    "fileName": d["fileName"], "subpkg": d["subpkg"],
                    "oldCode":  d["oldCode"],  "newCode": d["newCode"],
                    "diff":     d["diff"],     "isNew":   d["isNew"],
                })
                await _log(f"[apply]   ✓ {d['subpkg']}/{d['fileName']} ({len(d['newCode'].splitlines())} lines)")
            await _set_step("apply", "done", f"Apply Code Patches{suffix}")
        except Exception as e:
            await _log(f"[apply] ERROR: {e}", "error")
            await _set_step("apply", "failed", f"Apply Code Patches{suffix}")
            state["status"] = "failed"
            await _emit("status", {"status": "failed"})
            return

        # Run tests
        await _set_step("test", "active", f"Run Maven Tests{suffix}")
        await _log(f"[test{suffix}] Running mvn clean test…")
        log_lines = []

        async def log_cb(line: str):
            log_lines.append(line)
            await _log(line)

        try:
            summary = await run_tests(log_cb)
        except Exception as e:
            await _log(f"[test] ERROR: {e}", "error")
            summary = {"total": 0, "passed": 0, "failed": 1, "success": False,
                       "compileError": str(e), "time": "0s", "failures": []}

        state["testSummary"] = summary
        await _emit("test", summary)

        if summary.get("success"):
            await _set_step("test", "done", f"Run Maven Tests{suffix}")
            await _log(f"[test] ✅ ALL TESTS PASSED — {summary['passed']}/{summary['total']} in {summary['time']}")
            break
        else:
            await _set_step("test", "failed", f"Run Maven Tests{suffix}")
            await _log(f"[test] ❌ {summary.get('failed','?')} test(s) failed", "error")
            for fail in summary.get("failures", [])[:3]:
                await _log(f"[test]   ✗ {fail['test']}: {fail['message']}", "error")

            if retry >= MAX_RETRIES:
                await _log(f"[fix] Max retries ({MAX_RETRIES}) reached", "error")
                break

            retry += 1
            state["retryCount"] = retry
            await _set_step(f"fix_{retry}", "active", f"AI Fix Attempt {retry}/{MAX_RETRIES}")
            await _log(f"[fix] Attempt {retry}/{MAX_RETRIES}: asking LLM to fix errors…")

            error_text = extract_error_text(log_lines)
            if summary.get("compileError"):
                error_text = summary["compileError"] + "\n" + error_text

            try:
                generated_files = await fix_compilation_errors(generated_files, error_text)
                await _log(f"[fix] LLM provided fixes for {len(generated_files)} file(s)")
                await _set_step(f"fix_{retry}", "done", f"AI Fix Attempt {retry}/{MAX_RETRIES}")
            except Exception as e:
                await _log(f"[fix] LLM error: {e}", "error")
                await _set_step(f"fix_{retry}", "failed", f"AI Fix Attempt {retry}/{MAX_RETRIES}")
                break

    final_ok = state.get("testSummary", {}).get("success", False)
    state["status"] = "success" if final_ok else "failed"
    await _log("═══════════════════════════════════════════")
    if final_ok:
        await _log("  ✅ EXECUTION COMPLETE — Changes applied successfully")
    else:
        await _log("  ❌ EXECUTION FAILED — Review errors above")
    await _log("═══════════════════════════════════════════")
    await _emit("status", {"status": state["status"]})
