# Yaptırım Listesi API Doğrulama — Fail-Safe Sözde Kod

**Prensip:** Yaptırım (Sanctions) kontrolünde **Güvenli Başarısızlık (Fail-Safe)**: API erişilemez veya hata dönerse işlem **İZİN VERİLMEZ**, **BLOKE EDİLİR**.

---

## 1. Davranış Özeti

| Koşul | Sonuç |
|-------|--------|
| API yanıt verir, eşleşme YOK | İşlem geçer (PROCEED) |
| API yanıt verir, eşleşme VAR | İşlem bloke (BLOCK) |
| API timeout / ağ hatası / 5xx | **BLOCK** (Fail-Safe) |
| API 4xx (istek hatası) | **BLOCK** (belirsizlik kabul edilmez) |
| Konfigürasyon hatası (URL/secret yok) | **BLOCK** |

---

## 2. Python Pseudocode

```python
# Pseudocode: Yaptırım Listesi API'sine karşı işlem doğrulama
# Fail-Safe: API çökerse veya belirsizse işlem BLOKE edilir.

from enum import Enum
from typing import Optional

class SanctionsCheckResult(Enum):
    PROCEED = "PROCEED"   # Eşleşme yok, işlem devam edebilir
    BLOCK = "BLOCK"       # Eşleşme var veya hata (Fail-Safe)

def validate_against_sanctions_api(
    debtor_name: str,
    debtor_account: Optional[str],
    creditor_name: str,
    creditor_account: Optional[str],
    # Secret ve URL ortamdan veya Vault'tan alınır — HARDCODED YOK
    sanctions_api_url: str,   # Vault/config'den
    api_key_secret_ref: str,  # Vault path
    timeout_seconds: float = 5.0,
) -> tuple[SanctionsCheckResult, Optional[str]]:
    """
    Yaptırım listesi API'sine sorgu atar.
    Returns: (PROCEED | BLOCK, hata_mesajı veya eşleşme açıklaması)
    """
    # 1) Girdi doğrulama — boş/güvensiz istek gönderme
    if not sanctions_api_url or not sanctions_api_url.startswith("https://"):
        return (SanctionsCheckResult.BLOCK, "CONFIG_ERROR: Sanctions API URL missing or invalid")

    # 2) API çağrısı — try/except ile tüm hatalar yakalanır
    try:
        api_key = get_secret_from_vault(api_key_secret_ref)  # Vault'tan, hardcoded değil
        if not api_key:
            return (SanctionsCheckResult.BLOCK, "CONFIG_ERROR: Sanctions API key not found in Vault")

        payload = {
            "debtor_name": debtor_name,
            "debtor_account": debtor_account,
            "creditor_name": creditor_name,
            "creditor_account": creditor_account,
        }
        headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}

        response = requests.post(
            sanctions_api_url,
            json=payload,
            headers=headers,
            timeout=timeout_seconds,
        )

        # 3) HTTP durumuna göre karar — Fail-Safe
        if response.status_code == 200:
            body = response.json()
            if body.get("match") is True or body.get("sanctions_hit") is True:
                return (SanctionsCheckResult.BLOCK, body.get("reason", "SANCTIONS_HIT"))
            # Açıkça "no match" ise PROCEED
            if body.get("match") is False and body.get("sanctions_hit") is False:
                return (SanctionsCheckResult.PROCEED, None)
            # Belirsiz yanıt (alan yok / farklı format)
            return (SanctionsCheckResult.BLOCK, "API_RESPONSE_AMBIGUOUS")

        if response.status_code >= 500:
            # Sunucu hatası — kontrol yapılamadı, güvenli tarafta kal
            return (SanctionsCheckResult.BLOCK, f"SANCTIONS_API_UNAVAILABLE: HTTP {response.status_code}")

        if 400 <= response.status_code < 500:
            # İstemci hatası — yine de belirsizlik, blok
            return (SanctionsCheckResult.BLOCK, f"SANCTIONS_API_CLIENT_ERROR: HTTP {response.status_code}")

        # Diğer kodlar (örn. 204, 301) — politikaya göre blok önerilir
        return (SanctionsCheckResult.BLOCK, f"SANCTIONS_API_UNEXPECTED: HTTP {response.status_code}")

    except requests.Timeout:
        return (SanctionsCheckResult.BLOCK, "SANCTIONS_API_TIMEOUT")
    except requests.ConnectionError:
        return (SanctionsCheckResult.BLOCK, "SANCTIONS_API_CONNECTION_ERROR")
    except Exception as e:
        # Her türlü beklenmeyen hata → BLOCK
        return (SanctionsCheckResult.BLOCK, f"SANCTIONS_CHECK_FAILED: {type(e).__name__}")

# Kullanım (işlem pipeline'ında):
# result, reason = validate_against_sanctions_api(...)
# if result == SanctionsCheckResult.BLOCK:
#     reject_transaction(transaction_id, reason=reason)
#     publish_to_suspicious_events(transaction_id, reason)
# else:
#     allow_transaction_to_proceed(transaction_id)
```

---

## 3. Go Pseudocode

```go
// Pseudocode: Yaptırım Listesi API'sine karşı işlem doğrulama
// Fail-Safe: API çökerse veya belirsizse işlem BLOKE edilir.

package sanctions

import (
	"context"
	"encoding/json"
	"net/http"
	"time"
)

type SanctionsCheckResult int

const (
	Proceed SanctionsCheckResult = iota
	Block
)

func (r SanctionsCheckResult) String() string {
	if r == Proceed { return "PROCEED" }
	return "BLOCK"
}

type SanctionsAPIResponse struct {
	Match        *bool  `json:"match"`
	SanctionsHit *bool  `json:"sanctions_hit"`
	Reason       string `json:"reason"`
}

// ValidateAgainstSanctionsAPI returns (result, reason).
// reason is non-empty only when result == Block.
func ValidateAgainstSanctionsAPI(
	ctx context.Context,
	debtorName, debtorAccount, creditorName, creditorAccount string,
	apiURL, apiKeySecretPath string,
	timeout time.Duration,
) (SanctionsCheckResult, string) {
	if apiURL == "" || !strings.HasPrefix(apiURL, "https://") {
		return Block, "CONFIG_ERROR: Sanctions API URL missing or invalid"
	}
	apiKey, err := GetSecretFromVault(ctx, apiKeySecretPath)
	if err != nil || apiKey == "" {
		return Block, "CONFIG_ERROR: Sanctions API key not found in Vault"
	}

	payload := map[string]string{
		"debtor_name":    debtorName,
		"debtor_account": debtorAccount,
		"creditor_name":  creditorName,
		"creditor_account": creditorAccount,
	}
	body, _ := json.Marshal(payload)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, apiURL, bytes.NewReader(body))
	if err != nil {
		return Block, "SANCTIONS_CHECK_FAILED: request build error"
	}
	req.Header.Set("Authorization", "Bearer "+apiKey)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: timeout}
	resp, err := client.Do(req)
	if err != nil {
		// Timeout, connection error, etc. → Fail-Safe BLOCK
		return Block, "SANCTIONS_API_UNAVAILABLE: " + err.Error()
	}
	defer resp.Body.Close()

	switch {
	case resp.StatusCode == http.StatusOK:
		var apiResp SanctionsAPIResponse
		if err := json.NewDecoder(resp.Body).Decode(&apiResp); err != nil {
			return Block, "API_RESPONSE_PARSE_ERROR"
		}
		if apiResp.Match != nil && *apiResp.Match {
			return Block, firstNonEmpty(apiResp.Reason, "SANCTIONS_HIT")
		}
		if apiResp.SanctionsHit != nil && *apiResp.SanctionsHit {
			return Block, firstNonEmpty(apiResp.Reason, "SANCTIONS_HIT")
		}
		if apiResp.Match != nil && !*apiResp.Match && (apiResp.SanctionsHit == nil || !*apiResp.SanctionsHit) {
			return Proceed, ""
		}
		return Block, "API_RESPONSE_AMBIGUOUS"

	case resp.StatusCode >= 500:
		return Block, fmt.Sprintf("SANCTIONS_API_UNAVAILABLE: HTTP %d", resp.StatusCode)
	case resp.StatusCode >= 400:
		return Block, fmt.Sprintf("SANCTIONS_API_CLIENT_ERROR: HTTP %d", resp.StatusCode)
	default:
		return Block, fmt.Sprintf("SANCTIONS_API_UNEXPECTED: HTTP %d", resp.StatusCode)
	}
}

func firstNonEmpty(a, b string) string {
	if a != "" { return a }
	return b
}

// Kullanım:
// result, reason := ValidateAgainstSanctionsAPI(ctx, ...)
// if result == Block {
//     RejectTransaction(transactionID, reason)
//     PublishSuspiciousEvent(transactionID, reason)
//     return
// }
// AllowTransaction(transactionID)
```

---

## 4. Özet

- **Fail-Safe:** Timeout, connection error, 5xx, 4xx veya belirsiz yanıt → **BLOCK**.
- **Sadece** 200 OK ve açık `match: false` / `sanctions_hit: false` → **PROCEED**.
- Kimlik bilgileri ve URL **Vault/config’den**; kod içinde **hardcoded secret yok**.

Bu mantık, SWIFT işlem izleme pipeline’ında yaptırım kontrolü adımında kullanılabilir ve CSP/denetim gereksinimleriyle uyumludur.
