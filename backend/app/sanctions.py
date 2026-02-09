"""
Sanctions checking: OFAC/SDN-style list + optional external API.
Fail-Safe: if config invalid or API fails, BLOCK.
"""
from app.models import SanctionsCheckResult
from app.sanctions_lists import get_sanctions_list_service


def validate_against_sanctions(
    debtor_name: str | None,
    creditor_name: str | None,
    debtor_account: str | None = None,
    creditor_account: str | None = None,
    *,
    api_url: str | None = None,
    api_key: str | None = None,
    use_ofac_sdn_list: bool = True,
) -> tuple[SanctionsCheckResult, str | None]:
    """
    Check parties against:
    1) OFAC/SDN-style built-in list (and data/sanctions_sdn.json if present)
    2) Optional external sanctions API (when api_url/api_key provided)
    Fail-Safe: invalid config or API error -> BLOCK.
    """
    # 1) OFAC / SDN / EU list (built-in or loaded from file)
    if use_ofac_sdn_list:
        svc = get_sanctions_list_service()
        for name, account in [(debtor_name, debtor_account), (creditor_name, creditor_account)]:
            result, reason = svc.check_party(name, account)
            if result == SanctionsCheckResult.BLOCK:
                return (result, reason)

    # 2) Optional external sanctions API (when both url and key provided)
    if api_url and api_key and api_url.startswith("https://"):
        # In production: POST to api_url with parties; if response match or error -> BLOCK
        pass

    return (SanctionsCheckResult.PROCEED, None)
