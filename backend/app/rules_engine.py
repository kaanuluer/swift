"""Basit kural motoru: tutar eşiği, zorunlu alanlar."""
from app.models import IngestRequest, ActiveCurrencyAndAmount

# Demo: 1M EUR/USD üzeri şüpheli
AMOUNT_THRESHOLD = 1_000_000.0
HIGH_RISK_CURRENCIES = {"USD", "EUR", "GBP"}


def evaluate_rules(payload: IngestRequest) -> tuple[bool, list[str], list[str], float]:
    """
    İşlemi değerlendirir.
    Returns: (is_suspicious, rule_ids, reason_codes, risk_score 0.0-1.0)
    """
    rule_ids: list[str] = []
    reason_codes: list[str] = []
    risk_score = 0.0

    try:
        amount_val = float(payload.instructedAmount.value)
        currency = payload.instructedAmount.currency or ""
    except (ValueError, TypeError):
        rule_ids.append("RULE-001")
        reason_codes.append("INVALID_AMOUNT")
        return (True, rule_ids, reason_codes, 1.0)

    # Yüksek tutar
    if currency in HIGH_RISK_CURRENCIES and amount_val >= AMOUNT_THRESHOLD:
        rule_ids.append("RULE-002")
        reason_codes.append("HIGH_VALUE")
        risk_score = max(risk_score, 0.7)
    if amount_val >= AMOUNT_THRESHOLD * 2:
        rule_ids.append("RULE-003")
        reason_codes.append("VERY_HIGH_VALUE")
        risk_score = max(risk_score, 0.9)

    # Eksik taraf bilgisi
    if not (payload.debtor.name or payload.debtor.accountId):
        rule_ids.append("RULE-004")
        reason_codes.append("MISSING_DEBTOR_INFO")
        risk_score = max(risk_score, 0.5)
    if not (payload.creditor.name or payload.creditor.accountId):
        rule_ids.append("RULE-005")
        reason_codes.append("MISSING_CREDITOR_INFO")
        risk_score = max(risk_score, 0.5)

    is_suspicious = len(rule_ids) > 0
    if is_suspicious and risk_score == 0:
        risk_score = 0.5
    return (is_suspicious, rule_ids, reason_codes, risk_score)
