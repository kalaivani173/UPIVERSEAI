"""
LLM Response Cache
==================
Disk-backed SQLite cache for LLM API calls.

Environment variables (set in .env):
  LLM_CACHE_ENABLED   true | false   (default: true)
  LLM_CACHE_TTL_DAYS  integer        (default: 30 days; 0 = never expire)
  LLM_CACHE_DB        file path      (default: llm_cache.db next to this file)
"""
import hashlib
import json
import logging
import os
import sqlite3
import time
from pathlib import Path

logger = logging.getLogger("llm_cache")

# ── Configuration (reads from env at import time) ──────────────────────────
CACHE_ENABLED: bool  = os.getenv("LLM_CACHE_ENABLED",  "true").lower() in ("true", "1", "yes")
CACHE_TTL_DAYS: int  = int(os.getenv("LLM_CACHE_TTL_DAYS", "30"))
CACHE_TTL_SECS: int  = CACHE_TTL_DAYS * 86400
_DEFAULT_DB = Path(__file__).parent / "llm_cache.db"
CACHE_DB_PATH: Path  = Path(os.getenv("LLM_CACHE_DB", str(_DEFAULT_DB)))


# ── Internal helpers ────────────────────────────────────────────────────────
def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(str(CACHE_DB_PATH))
    conn.execute("""
        CREATE TABLE IF NOT EXISTS llm_cache (
            cache_key  TEXT PRIMARY KEY,
            response   TEXT NOT NULL,
            model      TEXT DEFAULT '',
            created_at INTEGER NOT NULL
        )
    """)
    conn.commit()
    return conn


# ── Public API ──────────────────────────────────────────────────────────────
def make_key(*parts) -> str:
    """Stable SHA-256 key from any combination of strings / dicts / lists."""
    canonical = json.dumps(parts, sort_keys=True, ensure_ascii=False, default=str)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def get(key: str) -> str | None:
    """Return cached response string, or None on miss / disabled / expired."""
    if not CACHE_ENABLED:
        return None
    try:
        conn = _connect()
        row = conn.execute(
            "SELECT response, created_at FROM llm_cache WHERE cache_key = ?", (key,)
        ).fetchone()
        conn.close()
        if row:
            age = time.time() - row[1]
            if CACHE_TTL_SECS <= 0 or age < CACHE_TTL_SECS:
                logger.info("[LLM CACHE] HIT  key=%s…", key[:12])
                return row[0]
            logger.info("[LLM CACHE] EXPIRED key=%s…", key[:12])
    except Exception as exc:
        logger.warning("[LLM CACHE] read error: %s", exc)
    return None


def put(key: str, response: str, model: str = "") -> None:
    """Store a response in the cache."""
    if not CACHE_ENABLED:
        return
    try:
        conn = _connect()
        conn.execute(
            "INSERT OR REPLACE INTO llm_cache (cache_key, response, model, created_at) "
            "VALUES (?, ?, ?, ?)",
            (key, response, model, int(time.time())),
        )
        conn.commit()
        conn.close()
        logger.info("[LLM CACHE] STORED key=%s… model=%s", key[:12], model)
    except Exception as exc:
        logger.warning("[LLM CACHE] write error: %s", exc)


def clear_all() -> int:
    """Delete every entry. Returns rows deleted."""
    try:
        conn = _connect()
        n = conn.execute("DELETE FROM llm_cache").rowcount
        conn.commit()
        conn.close()
        logger.info("[LLM CACHE] cleared %d entries", n)
        return n
    except Exception as exc:
        logger.warning("[LLM CACHE] clear error: %s", exc)
        return 0


def stats() -> dict:
    """Return a dict with cache statistics."""
    try:
        conn = _connect()
        total  = conn.execute("SELECT COUNT(*) FROM llm_cache").fetchone()[0]
        oldest = conn.execute("SELECT MIN(created_at) FROM llm_cache").fetchone()[0]
        newest = conn.execute("SELECT MAX(created_at) FROM llm_cache").fetchone()[0]
        if CACHE_TTL_SECS > 0:
            expired = conn.execute(
                "SELECT COUNT(*) FROM llm_cache WHERE ? - created_at > ?",
                (int(time.time()), CACHE_TTL_SECS),
            ).fetchone()[0]
        else:
            expired = 0
        conn.close()
        return {
            "enabled":   CACHE_ENABLED,
            "total":     total,
            "active":    total - expired,
            "expired":   expired,
            "ttl_days":  CACHE_TTL_DAYS,
            "db_path":   str(CACHE_DB_PATH),
            "oldest_ts": oldest,
            "newest_ts": newest,
        }
    except Exception as exc:
        return {"enabled": CACHE_ENABLED, "error": str(exc)}


# ── Async convenience wrapper (for direct openai async client) ──────────────
async def cached_chat_complete(
    client,
    *,
    model: str,
    messages: list,
    temperature: float = 0,
    **kwargs,
) -> str:
    """
    Drop-in async replacement for client.chat.completions.create().
    Returns the message content string.
    Streaming calls are NOT cached — use the raw client for those.
    """
    key = make_key(model, messages, temperature, kwargs)
    cached = get(key)
    if cached is not None:
        return cached

    response = await client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=temperature,
        **kwargs,
    )
    content = response.choices[0].message.content or ""
    put(key, content, model)
    return content


# ── Sync convenience wrapper (for LangChain llm.invoke) ────────────────────
def cached_invoke(llm, prompt: str) -> str:
    """
    Drop-in sync replacement for llm.invoke(prompt).
    Returns the response content string.
    """
    model_name  = getattr(llm, "model_name",  getattr(llm, "model", "unknown"))
    temperature = getattr(llm, "temperature", 0)
    key = make_key(model_name, prompt, temperature)
    cached = get(key)
    if cached is not None:
        return cached

    response = llm.invoke(prompt)
    content  = response.content if hasattr(response, "content") else str(response)
    put(key, content, model_name)
    return content
