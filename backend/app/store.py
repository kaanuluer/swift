"""In-memory event ve case store (demo)."""
from datetime import datetime, timezone
from uuid import uuid4
from app.models import (
    Case,
    CaseStatus,
    EventStage,
    StoredEvent,
    SuspiciousTransactionEvent,
)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


class Store:
    events: list[StoredEvent]
    suspicious: list[SuspiciousTransactionEvent]
    cases: list[Case]

    def __init__(self) -> None:
        self.events = []
        self.suspicious = []
        self.cases = []

    def add_event(self, stage: EventStage, message_id: str, payload: dict) -> StoredEvent:
        e = StoredEvent(
            id=str(uuid4()),
            stage=stage,
            timestamp=_now(),
            messageId=message_id,
            payload=payload,
        )
        self.events.append(e)
        return e

    def add_suspicious(self, event: SuspiciousTransactionEvent) -> None:
        self.suspicious.append(event)

    def get_events(self, stage: EventStage | None = None, limit: int = 100) -> list[StoredEvent]:
        out = self.events
        if stage is not None:
            out = [e for e in out if e.stage == stage]
        return sorted(out, key=lambda x: x.timestamp, reverse=True)[:limit]

    def get_suspicious(self, limit: int = 100) -> list[SuspiciousTransactionEvent]:
        return list(reversed(self.suspicious[-limit:]))

    def create_case(self, event: SuspiciousTransactionEvent) -> Case:
        case_id = str(uuid4())
        c = Case(
            caseId=case_id,
            eventId=event.eventId,
            status=CaseStatus.OPEN,
            createdAt=_now(),
            event=event,
        )
        self.cases.append(c)
        # Event'taki caseId güncelle (referans)
        event.caseId = case_id
        return c

    def get_cases(self, status: CaseStatus | None = None) -> list[Case]:
        out = self.cases
        if status is not None:
            out = [c for c in out if c.status == status]
        return sorted(out, key=lambda x: x.createdAt, reverse=True)

    def get_case(self, case_id: str) -> Case | None:
        for c in self.cases:
            if c.caseId == case_id:
                return c
        return None

    def update_case_status(
        self,
        case_id: str,
        status: CaseStatus,
        decided_by: str | None = None,
        comment: str | None = None,
    ) -> Case | None:
        c = self.get_case(case_id)
        if not c:
            return None
        c.status = status
        c.updatedAt = _now()
        c.decidedBy = decided_by
        c.comment = comment
        return c


store = Store()
