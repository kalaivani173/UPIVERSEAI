"""
Feature Store — persistent JSON storage for Feature Builder features.
Stores all 7-step workflow data, version history, comments, and export status.
"""
import uuid
import json
import pathlib
from datetime import datetime
from typing import Optional

STORE_PATH = pathlib.Path(__file__).parent / "features_store.json"


def _load() -> dict:
    if STORE_PATH.exists():
        try:
            with open(STORE_PATH, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception:
            return {}
    return {}


def _save(data: dict) -> None:
    tmp = STORE_PATH.with_suffix('.tmp')
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    tmp.replace(STORE_PATH)


def generate_id() -> str:
    date_part = datetime.now().strftime("%Y%m%d")
    short_uuid = uuid.uuid4().hex[:8]
    return f"feat-{date_part}-{short_uuid}"


def _compute_status(record: dict) -> str:
    completed = record.get("completedSteps", [])
    cr_id = record.get("crId")
    cr_status = record.get("crStatus")
    if cr_status == "Deployed":
        return "Deployed"
    if cr_id:
        return "Exported"
    if 7 in completed:
        return "Completed"
    if len(completed) >= 2:
        return "In Progress"
    return "Draft"


def list_features(status: str = None, search: str = None) -> list:
    store = _load()
    features = list(store.values())
    if status and status != "All":
        features = [f for f in features if f.get("status") == status]
    if search:
        q = search.lower()
        features = [f for f in features if
                    q in f.get("featureName", "").lower() or
                    q in f.get("featureDescription", "").lower()]
    features.sort(key=lambda x: x.get("updatedAt", ""), reverse=True)
    return features


def get_feature(feature_id: str) -> Optional[dict]:
    return _load().get(feature_id)


def create_feature(payload: dict) -> dict:
    store = _load()
    now = datetime.utcnow().isoformat()
    feature_id = generate_id()
    record = {
        "id": feature_id,
        "featureName": payload.get("featureName", ""),
        "featureDescription": payload.get("featureDescription", ""),
        "currentStep": payload.get("currentStep", 1),
        "completedSteps": payload.get("completedSteps", []),
        "status": "Draft",
        "canvas": payload.get("canvas"),
        "researchReport": payload.get("researchReport", ""),
        "comms": payload.get("comms"),
        "guidelines": payload.get("guidelines", ""),
        "deployment": payload.get("deployment", ""),
        "prototypeHtml": payload.get("prototypeHtml"),
        "apiSpecs": payload.get("apiSpecs", ""),
        "messageDumps": payload.get("messageDumps", ""),
        "xsdSchema": payload.get("xsdSchema", ""),
        "crId": None,
        "crStatus": None,
        "exportedAt": None,
        "parentCrId": None,
        "comments": [],
        "versionHistory": [],
        "createdAt": now,
        "updatedAt": now,
        "tags": [],
    }
    record["status"] = _compute_status(record)
    store[feature_id] = record
    _save(store)
    return record


def update_feature(feature_id: str, payload: dict, comment: str = None) -> Optional[dict]:
    store = _load()
    record = store.get(feature_id)
    if not record:
        return None
    now = datetime.utcnow().isoformat()

    # Track canvas version diffs
    old_canvas = record.get("canvas") or {}
    new_canvas = payload.get("canvas")
    if new_canvas and isinstance(new_canvas, dict):
        changed_fields = [k for k in new_canvas if new_canvas.get(k) != old_canvas.get(k)]
        if changed_fields:
            snapshot = {k: old_canvas.get(k) for k in changed_fields}
            version_entry = {
                "version": len(record.get("versionHistory", [])) + 1,
                "changedAt": now,
                "changedBy": "user",
                "fields_changed": changed_fields,
                "snapshot": snapshot,
            }
            record.setdefault("versionHistory", []).append(version_entry)

    updatable = [
        "featureName", "featureDescription", "currentStep", "completedSteps",
        "canvas", "researchReport", "comms", "guidelines", "deployment",
        "prototypeHtml", "apiSpecs", "messageDumps", "xsdSchema",
        "crId", "crStatus", "exportedAt", "parentCrId", "tags",
    ]
    for key in updatable:
        if key in payload:
            record[key] = payload[key]

    if comment:
        record.setdefault("comments", []).append({
            "id": uuid.uuid4().hex[:8],
            "text": comment,
            "createdAt": now,
            "author": "PM",
        })

    record["updatedAt"] = now
    record["status"] = _compute_status(record)
    store[feature_id] = record
    _save(store)
    return record


def delete_feature(feature_id: str) -> bool:
    store = _load()
    if feature_id not in store:
        return False
    del store[feature_id]
    _save(store)
    return True


def add_comment(feature_id: str, text: str, author: str = "PM") -> Optional[dict]:
    store = _load()
    record = store.get(feature_id)
    if not record:
        return None
    now = datetime.utcnow().isoformat()
    record.setdefault("comments", []).append({
        "id": uuid.uuid4().hex[:8],
        "text": text,
        "createdAt": now,
        "author": author,
    })
    record["updatedAt"] = now
    store[feature_id] = record
    _save(store)
    return record


def restore_version(feature_id: str, version: int) -> Optional[dict]:
    store = _load()
    record = store.get(feature_id)
    if not record:
        return None
    history = record.get("versionHistory", [])
    entry = next((e for e in history if e["version"] == version), None)
    if not entry:
        return None
    now = datetime.utcnow().isoformat()
    current_canvas = record.get("canvas") or {}
    record["canvas"] = {**current_canvas, **entry["snapshot"]}
    record["versionHistory"].append({
        "version": len(history) + 1,
        "changedAt": now,
        "changedBy": "user",
        "fields_changed": entry["fields_changed"],
        "snapshot": {k: current_canvas.get(k) for k in entry["fields_changed"]},
        "restoredFrom": version,
    })
    record["updatedAt"] = now
    store[feature_id] = record
    _save(store)
    return record
