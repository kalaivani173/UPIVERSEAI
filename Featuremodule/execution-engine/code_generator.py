"""
LLM-based Java code generator for UPISim Spring Boot project.
Reads existing source structure and generates new classes.
"""
import os
import re
from pathlib import Path
from openai import AsyncOpenAI
from dotenv import load_dotenv

load_dotenv()

client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))
MODEL  = os.getenv("LLM_MODEL", "gpt-4o-mini")
UPISIM = Path(os.getenv("UPISIM_PATH", ""))
PKG    = os.getenv("BASE_PACKAGE", "com.npci.UPISim")


def _src(subpkg: str) -> Path:
    return UPISIM / "src/main/java" / PKG.replace(".", "/") / subpkg


def _test_src() -> Path:
    return UPISIM / "src/test/java" / PKG.replace(".", "/")


def _read_sample(subpkg: str, n=2) -> str:
    """Read first n Java files from a package for style reference."""
    p = _src(subpkg)
    if not p.exists():
        return ""
    files = list(p.glob("*.java"))[:n]
    parts = []
    for f in files:
        parts.append(f"// === {f.name} ===\n" + f.read_text(encoding="utf-8"))
    return "\n\n".join(parts)


async def generate_classes(feature_name: str, feature_desc: str, xsd_schema: str, api_specs: str) -> list[dict]:
    """
    Returns list of: {fileName, package, subpkg, content, isNew}
    """
    # Derive a clean class name prefix from feature name
    class_prefix = re.sub(r'[^a-zA-Z0-9]', '', feature_name.title().replace(" ", ""))
    if not class_prefix:
        class_prefix = "NewFeature"

    # Read existing code samples for style
    dto_sample      = _read_sample("dto", 2)
    ctrl_sample     = _read_sample("controller", 2)
    svc_sample      = _read_sample("service", 2)

    system = f"""You are a senior Java Spring Boot engineer working on UPISim — NPCI's UPI switch simulator.
Package: {PKG}
Project structure:
  - dto/       → JAXB XML DTOs with @XmlRootElement, @XmlAccessorType, @XmlAttribute/@XmlElement
  - controller/ → @RestController with @RequestMapping("/upi"), consumes/produces APPLICATION_XML_VALUE
  - service/    → @Service classes with business logic
  - validation/ → Validator classes
  - util/       → Utility classes (XmlUtil, UPILogUtil exist)

Generate ONLY valid, compilable Java code. No markdown fences. No explanations.
Return a JSON array of objects. Each object must have EXACTLY these keys:
  fileName    (e.g. "ReqLiteTopUp.java")
  subpkg      (e.g. "dto" or "controller" or "service")
  content     (full Java source, properly formatted)
  isNew       (true = new file, false = modified existing)
"""

    user = f"""Feature: {feature_name}
Description: {feature_desc}

XSD Schema:
{xsd_schema or "(no XSD provided - infer from feature description)"}

API Specs:
{api_specs or "(no api specs - infer from feature description)"}

Existing DTO examples for style reference:
{dto_sample[:1500] if dto_sample else "(none)"}

Existing Controller examples:
{ctrl_sample[:1500] if ctrl_sample else "(none)"}

Existing Service examples:
{svc_sample[:1500] if svc_sample else "(none)"}

Generate:
1. One DTO class (in dto/ package) named {class_prefix}Request.java  — JAXB annotated, with Head field and relevant request fields from XSD/feature
2. One Controller class (in controller/ package) named {class_prefix}Controller.java — POST endpoint at /upi/{class_prefix}, XML in/out, delegates to service
3. One Service class (in service/ package) named {class_prefix}Service.java — processes request, returns Ack XML string

Return ONLY a valid JSON array. Example format:
[
  {{"fileName": "...", "subpkg": "dto", "content": "package ...", "isNew": true}},
  ...
]"""

    response = await client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": system},
            {"role": "user",   "content": user},
        ],
        max_tokens=4000,
        temperature=0.2,
    )

    raw = response.choices[0].message.content.strip()
    # Strip markdown if present
    raw = re.sub(r'^```json\s*', '', raw)
    raw = re.sub(r'^```\s*', '', raw)
    raw = re.sub(r'```\s*$', '', raw)

    import json
    return json.loads(raw)


async def fix_compilation_errors(files: list[dict], errors: str) -> list[dict]:
    """Given compile/test errors, ask LLM to fix the generated files."""
    import json

    files_json = json.dumps([{"fileName": f["fileName"], "subpkg": f["subpkg"], "content": f["content"]} for f in files], indent=2)

    user = f"""The following Java files were generated but failed to compile/test.

ERRORS:
{errors[:3000]}

GENERATED FILES:
{files_json[:3000]}

Fix ALL compilation errors. Return the SAME JSON array format with corrected content.
Return ONLY valid JSON — no markdown, no explanation."""

    response = await client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": "You are a Java expert. Fix compilation errors in Spring Boot code. Return only JSON."},
            {"role": "user",   "content": user},
        ],
        max_tokens=4000,
        temperature=0.1,
    )

    raw = response.choices[0].message.content.strip()
    raw = re.sub(r'^```json\s*', '', raw)
    raw = re.sub(r'^```\s*', '', raw)
    raw = re.sub(r'```\s*$', '', raw)

    fixed = json.loads(raw)
    # Merge isNew from original
    orig_map = {f["fileName"]: f.get("isNew", True) for f in files}
    for f in fixed:
        f["isNew"] = orig_map.get(f["fileName"], True)
    return fixed
