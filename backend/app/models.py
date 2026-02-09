"""ISO 20022 pacs.008 uyumlu modeller ve olay tipleri."""
from datetime import datetime
from enum import Enum
from typing import Optional
from uuid import UUID, uuid4
from pydantic import BaseModel, Field


class SourceSystem(str, Enum):
    SWIFT_Alliance_Access = "SWIFT_Alliance_Access"
    SWIFT_Alliance_Cloud = "SWIFT_Alliance_Cloud"


class SanctionsCheckResult(str, Enum):
    PROCEED = "PROCEED"
    BLOCK = "BLOCK"


class ActiveCurrencyAndAmount(BaseModel):
    value: str
    currency: str


class PartyIdentification(BaseModel):
    name: Optional[str] = None
    accountId: Optional[str] = None
    agentBic: Optional[str] = None
    agentName: Optional[str] = None


class IngestRequest(BaseModel):
    """Ingest payload (pacs.008-like)."""
    messageId: str
    creationDateTime: str
    instructionId: str
    endToEndId: str
    instructedAmount: ActiveCurrencyAndAmount
    debtor: PartyIdentification
    creditor: PartyIdentification
    purpose: Optional[str] = None
    remittanceInformation: Optional[str] = None
    sourceSystem: SourceSystem = SourceSystem.SWIFT_Alliance_Access
    institutionId: Optional[str] = None  # For institution blacklist lookup


class SuspiciousTransactionEvent(BaseModel):
    eventId: str
    eventTimestamp: str
    sourceSystem: str
    messageId: str
    creationDateTime: str
    instructionId: str
    endToEndId: str
    instructedAmount: ActiveCurrencyAndAmount
    debtor: PartyIdentification
    creditor: PartyIdentification
    ruleIds: list[str]
    riskScore: float
    reasonCodes: list[str]
    humanInTheLoopRequired: bool = True
    caseId: Optional[str] = None
    rawMessageRef: Optional[str] = None
    purpose: Optional[str] = None
    remittanceInformation: Optional[str] = None


class CaseStatus(str, Enum):
    OPEN = "OPEN"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"


class Case(BaseModel):
    caseId: str
    eventId: str
    status: CaseStatus
    createdAt: str
    updatedAt: Optional[str] = None
    decidedBy: Optional[str] = None
    comment: Optional[str] = None
    event: Optional[SuspiciousTransactionEvent] = None


class EventStage(str, Enum):
    RAW = "raw"
    VALIDATED = "validated"
    SUSPICIOUS = "suspicious"
    PROCEEDED = "proceeded"


class StoredEvent(BaseModel):
    id: str
    stage: EventStage
    timestamp: str
    payload: dict
    messageId: str
