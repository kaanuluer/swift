"""
Institution blacklist API mechanism.
Institutions register their blacklist endpoint; we call it during transaction check.
Fail-Safe: if blacklist API fails (timeout, 5xx, 4xx), we BLOCK the transaction.
"""
from __future__ import annotations

import urllib.request
import urllib.error
import json
import ssl
from typing import Any

from app.models import SanctionsCheckResult

# In production: load from config/Vault per institution
# Format: { "institution_id": { "url": "https://...", "apiKeyRef": "vault/path" } }
BLACKLIST_CONFIG: dict[str, dict[str, str]] = {}


def register_blacklist(institution_id: str, url: str, api_key: str | None = None) -> None:
    """Register a blacklist API endpoint for an institution."""
    if not url.startswith("https://") and not url.startswith("http://"):
        raise ValueError("Blacklist URL must be http(s)")
    BLACKLIST_CONFIG[institution_id] = {"url": url.rstrip("/"), "apiKey": api_key or ""}


def check_blacklist(
    institution_id: str,
    party_name: str | None,
    party_account: str | None = None,
    timeout_seconds: float = 5.0,
) -> tuple[SanctionsCheckResult, str | None]:
    """
    Call institution blacklist API. Expects POST with JSON body:
    { "name": "...", "accountId": "..." }
    Response 200 with { "block": true } or { "match": true } -> BLOCK.
    Response 200 with { "block": false } / { "match": false } -> PROCEED.
    Any error (timeout, non-200, invalid JSON) -> BLOCK (Fail-Safe).
    """
    cfg = BLACKLIST_CONFIG.get(institution_id)
    if not cfg:
        return (SanctionsCheckResult.PROCEED, None)  # No blacklist configured

    url = cfg["url"]
    if "/check" not in url and not url.endswith("/"):
        url = url + "/check"
    elif not url.endswith("/check"):
        url = url.rstrip("/") + "/check"

    payload = json.dumps({"name": party_name or "", "accountId": party_account or ""}).encode("utf-8")
    headers = {"Content-Type": "application/json"}
    if cfg.get("apiKey"):
        headers["Authorization"] = f"Bearer {cfg['apiKey']}"

    req = urllib.request.Request(url, data=payload, headers=headers, method="POST")
    try:
        ctx = ssl.create_default_context()
        with urllib.request.urlopen(req, timeout=timeout_seconds, context=ctx) as resp:
            if resp.status != 200:
                return (SanctionsCheckResult.BLOCK, f"BLACKLIST_API_ERROR:HTTP_{resp.status}")
            body = json.loads(resp.read().decode("utf-8"))
            if body.get("block") is True or body.get("match") is True:
                return (SanctionsCheckResult.BLOCK, body.get("reason", "BLACKLIST_HIT"))
            if body.get("block") is False or body.get("match") is False:
                return (SanctionsCheckResult.PROCEED, None)
            return (SanctionsCheckResult.BLOCK, "BLACKLIST_API_AMBIGUOUS")
    except urllib.error.HTTPError as e:
        return (SanctionsCheckResult.BLOCK, f"BLACKLIST_API_ERROR:HTTP_{e.code}")
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        return (SanctionsCheckResult.BLOCK, f"BLACKLIST_API_UNAVAILABLE:{type(e).__name__}")
    except json.JSONDecodeError:
        return (SanctionsCheckResult.BLOCK, "BLACKLIST_API_INVALID_RESPONSE")


def list_blacklist_config() -> dict[str, Any]:
    """Return registered blacklist endpoints (without secrets)."""
    return {
        inst: {"url": c["url"], "hasApiKey": bool(c.get("apiKey"))}
        for inst, c in BLACKLIST_CONFIG.items()
    }
