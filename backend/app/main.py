"""SWIFT Real-Time Monitoring API."""
from datetime import datetime, timezone
from uuid import uuid4
from fastapi import Body, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.models import (
    Case,
    CaseStatus,
    IngestRequest,
    SuspiciousTransactionEvent,
    SourceSystem,
)
from app.store import store
from app.rules_engine import evaluate_rules
from app.models import SanctionsCheckResult
from app.sanctions import validate_against_sanctions
from app.blacklist import check_blacklist, register_blacklist, list_blacklist_config


def _now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


app = FastAPI(
    title="SWIFT Real-Time Monitoring API",
    description="SWIFT CSP 2025 / ISO 20022 transaction monitoring with OFAC/SDN and institution blacklist checks",
    version="1.0.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/api/ingest")
def ingest(req: IngestRequest):
    """Ingest pacs.008-like transaction; validate, run rules, OFAC/SDN and institution blacklist checks."""
    msg_id = req.messageId
    raw_payload = req.model_dump(mode="json")
    store.add_event("raw", msg_id, {"stage": "raw", **raw_payload})
    store.add_event("validated", msg_id, {"stage": "validated", **raw_payload})

    is_suspicious, rule_ids, reason_codes, risk_score = evaluate_rules(req)

    # OFAC / SDN / EU sanctions list (built-in + data/sanctions_sdn.json)
    result, reason = validate_against_sanctions(
        req.debtor.name if req.debtor else None,
        req.creditor.name if req.creditor else None,
        req.debtor.accountId if req.debtor else None,
        req.creditor.accountId if req.creditor else None,
        use_ofac_sdn_list=True,
    )
    if result == SanctionsCheckResult.BLOCK:
        is_suspicious = True
        rule_ids = list(set(rule_ids) + ["SANCTIONS"])
        reason_codes = list(set(reason_codes) + ["SANCTIONS_HIT"])
        risk_score = max(risk_score, 0.95)
        if reason:
            reason_codes.append(reason[:50])

    # Institution blacklist API (Fail-Safe: API error -> BLOCK)
    inst_id = req.institutionId or "default"
    for party_name, party_account in [
        (req.debtor.name if req.debtor else None, req.debtor.accountId if req.debtor else None),
        (req.creditor.name if req.creditor else None, req.creditor.accountId if req.creditor else None),
    ]:
        bl_result, bl_reason = check_blacklist(inst_id, party_name, party_account)
        if bl_result == SanctionsCheckResult.BLOCK:
            is_suspicious = True
            rule_ids = list(set(rule_ids) | {"BLACKLIST"})
            reason_codes = list(set(reason_codes) | {"BLACKLIST_HIT"})
            risk_score = max(risk_score, 0.95)
            if bl_reason:
                reason_codes.append(bl_reason[:50])
            break

    if is_suspicious:
        event_id = str(uuid4())
        ev = SuspiciousTransactionEvent(
            eventId=event_id,
            eventTimestamp=_now(),
            sourceSystem=req.sourceSystem.value,
            messageId=req.messageId,
            creationDateTime=req.creationDateTime,
            instructionId=req.instructionId,
            endToEndId=req.endToEndId,
            instructedAmount=req.instructedAmount,
            debtor=req.debtor,
            creditor=req.creditor,
            ruleIds=rule_ids,
            riskScore=risk_score,
            reasonCodes=reason_codes,
            humanInTheLoopRequired=True,
            purpose=req.purpose,
            remittanceInformation=req.remittanceInformation,
            rawMessageRef=msg_id,
        )
        store.add_suspicious(ev)
        case = store.create_case(ev)
        store.add_event("suspicious", msg_id, {"eventId": event_id, "caseId": case.caseId, **raw_payload})
        return {
            "status": "suspicious",
            "messageId": msg_id,
            "eventId": event_id,
            "caseId": case.caseId,
            "riskScore": risk_score,
            "ruleIds": rule_ids,
            "reasonCodes": reason_codes,
        }
    else:
        store.add_event("proceeded", msg_id, {"stage": "proceeded", **raw_payload})
        return {"status": "proceeded", "messageId": msg_id}


@app.get("/api/events")
def list_events(stage: str | None = None, limit: int = 50):
    """List events by stage (raw, validated, suspicious, proceeded)."""
    from app.models import EventStage
    s = None
    if stage and stage in ("raw", "validated", "suspicious", "proceeded"):
        s = EventStage(stage)
    return {"events": [e.model_dump() for e in store.get_events(s, limit=limit)]}


@app.get("/api/suspicious")
def list_suspicious(limit: int = 50):
    """List suspicious transaction events."""
    return {"events": [e.model_dump(mode="json") for e in store.get_suspicious(limit=limit)]}


@app.get("/api/cases")
def list_cases(status: str | None = None):
    """List cases (OPEN, APPROVED, REJECTED)."""
    s = None
    if status and status in ("OPEN", "APPROVED", "REJECTED"):
        s = CaseStatus(status)
    return {"cases": [c.model_dump(mode="json") for c in store.get_cases(s)]}


@app.get("/api/cases/{case_id}")
def get_case(case_id: str):
    """Get case detail."""
    c = store.get_case(case_id)
    if not c:
        raise HTTPException(404, "Case not found")
    return c.model_dump(mode="json")


class CaseDecisionBody(BaseModel):
    decidedBy: str | None = "Compliance Officer"
    comment: str | None = None


@app.post("/api/cases/{case_id}/approve")
def approve_case(case_id: str, body: CaseDecisionBody | None = Body(None)):
    """Human-in-the-Loop: approve case."""
    b = body or CaseDecisionBody()
    c = store.update_case_status(case_id, CaseStatus.APPROVED, decided_by=b.decidedBy, comment=b.comment)
    if not c:
        raise HTTPException(404, "Case not found")
    return {"caseId": case_id, "status": "APPROVED"}


@app.post("/api/cases/{case_id}/reject")
def reject_case(case_id: str, body: CaseDecisionBody | None = Body(None)):
    """Human-in-the-Loop: reject case."""
    b = body or CaseDecisionBody()
    c = store.update_case_status(case_id, CaseStatus.REJECTED, decided_by=b.decidedBy, comment=b.comment)
    if not c:
        raise HTTPException(404, "Case not found")
    return {"caseId": case_id, "status": "REJECTED"}


@app.get("/api/stats")
def stats():
    """Dashboard statistics."""
    events = store.events
    by_stage = {}
    for e in events:
        by_stage[e.stage.value] = by_stage.get(e.stage.value, 0) + 1
    return {
        "totalEvents": len(events),
        "byStage": by_stage,
        "suspiciousCount": len(store.suspicious),
        "casesOpen": len([c for c in store.cases if c.status == CaseStatus.OPEN]),
        "casesApproved": len([c for c in store.cases if c.status == CaseStatus.APPROVED]),
        "casesRejected": len([c for c in store.cases if c.status == CaseStatus.REJECTED]),
    }


@app.get("/health")
def health():
    return {"status": "ok"}


# --- Institution blacklist API ---
class BlacklistRegisterBody(BaseModel):
    url: str
    apiKey: str | None = None


@app.post("/api/blacklist/register/{institution_id}")
def blacklist_register(institution_id: str, body: BlacklistRegisterBody):
    """Register institution blacklist endpoint. POST /check with { name, accountId }; respond { block: boolean }."""
    register_blacklist(institution_id, body.url, body.apiKey)
    return {"institutionId": institution_id, "registered": True}


@app.get("/api/blacklist/config")
def blacklist_config():
    """List registered blacklist endpoints (no secrets)."""
    return list_blacklist_config()
