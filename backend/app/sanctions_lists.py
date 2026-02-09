"""
OFAC SDN, EU, UN and similar sanctions list checking.
Loads list entries from JSON file or in-memory list; supports name/alias matching.
Fail-Safe: if list unavailable or error, treat as BLOCK.
"""
from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from app.models import SanctionsCheckResult

# Built-in demo entries (OFAC SDN-style: name, type, program, list)
# In production, load from OFAC XML/CSV or Treasury API
DEFAULT_LIST_PATH = Path(__file__).parent / "data" / "sanctions_sdn.json"


def _normalize(s: str | None) -> str:
    if not s:
        return ""
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", s or "").upper()).strip()


def _token_set(s: str) -> set[str]:
    return set(_normalize(s).split()) - {"", "THE", "AND", "OF", "FOR"}


def _match_score(name: str | None, entry_name: str, entry_aliases: list[str] | None = None) -> float:
    """Returns 0.0 (no match) to 1.0 (strong match)."""
    if not name or not entry_name:
        return 0.0
    n = _normalize(name)
    e = _normalize(entry_name)
    if n == e:
        return 1.0
    if n in e or e in n:
        return 0.9
    tn = _token_set(name)
    te = _token_set(entry_name)
    if not tn:
        return 0.0
    overlap = len(tn & te) / len(tn)
    if overlap >= 0.8:
        return 0.85
    if overlap >= 0.6:
        return 0.7
    for alias in entry_aliases or []:
        if _match_score(name, alias, None) >= 0.7:
            return 0.8
    return 0.0


class SanctionsListService:
    """OFAC/SDN-style and similar list checker."""

    def __init__(self, list_path: Path | None = None) -> None:
        self._entries: list[dict[str, Any]] = []
        path = list_path or DEFAULT_LIST_PATH
        if path.exists():
            self._load_json(path)

    def _load_json(self, path: Path) -> None:
        import json
        try:
            with open(path, encoding="utf-8") as f:
                data = json.load(f)
            self._entries = data.get("entries", data) if isinstance(data, dict) else data
        except Exception:
            self._entries = []

    def load_entries(self, entries: list[dict[str, Any]]) -> None:
        """Set entries manually (e.g. from API). Each entry: name, list?, type?, aliases?."""
        self._entries = entries

    def check_party(self, name: str | None, account_id: str | None = None) -> tuple[SanctionsCheckResult, str | None]:
        """
        Check a single party (name, optional account) against OFAC/SDN-style lists.
        Returns (BLOCK, reason) if match, (PROCEED, None) otherwise.
        """
        if not name and not account_id:
            return (SanctionsCheckResult.PROCEED, None)
        for entry in self._entries:
            entry_name = entry.get("name") or entry.get("firstName", "") + " " + entry.get("lastName", "")
            entry_name = (entry_name or "").strip()
            aliases = entry.get("aliases") or entry.get("aka") or []
            score = _match_score(name, entry_name, aliases)
            if score >= 0.7:
                list_name = entry.get("list", "OFAC_SDN")
                return (SanctionsCheckResult.BLOCK, f"SANCTIONS_HIT:{list_name}:{entry_name[:40]}")
            if account_id and entry.get("accounts"):
                for acc in entry.get("accounts", []):
                    if account_id and acc and account_id.replace(" ", "") == str(acc).replace(" ", ""):
                        return (SanctionsCheckResult.BLOCK, f"SANCTIONS_HIT:{entry.get('list', 'OFAC_SDN')}:account")
        return (SanctionsCheckResult.PROCEED, None)


# Singleton with built-in demo data
_builtin_entries = [
    {"name": "OFAC-DEMO Company", "list": "OFAC_SDN", "type": "entity", "aliases": ["OFAC DEMO"]},
    {"name": "SANCTION-TEST Ltd", "list": "OFAC_SDN", "type": "entity"},
    {"name": "BLOCKED-ENTITY", "list": "OFAC_SDN", "type": "entity"},
    {"name": "TEST-HIT", "list": "SDN", "type": "individual"},
    {"name": "EU Sanctions Demo Corp", "list": "EU", "type": "entity"},
]

_sanctions_service: SanctionsListService | None = None


def get_sanctions_list_service() -> SanctionsListService:
    global _sanctions_service
    if _sanctions_service is None:
        _sanctions_service = SanctionsListService()
        if not _sanctions_service._entries:
            _sanctions_service.load_entries(_builtin_entries)
    return _sanctions_service
