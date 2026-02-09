# Uygulama Yol Haritası

**Hedef:** SWIFT CSP 2025 ve ISO 20022 uyumlu Gerçek Zamanlı SWIFT İşlem İzleme Sistemi için aşamalı uygulama planı.

---

## Faz 1: Temel Altyapı ve Güvenlik (0–3 ay)

| Adım | İş | Çıktı |
|------|-----|-------|
| 1.1 | Secret Management kurulumu (HashiCorp Vault veya Azure Key Vault) | Tüm sırlar vault’ta; uygulama konfigürasyonu vault ile |
| 1.2 | Ağ segmentasyonu: SWIFT Secure Zone, DMZ, Core, Kafka | Firewall/VLAN kuralları; erişim matrisi |
| 1.3 | Kafka cluster (HA, min. 3 broker), topic’ler: swift.raw.mx, swift.validated, swift.suspicious.events, swift.cases | Çalışan event bus |
| 1.4 | Güvenlik açığı taraması (Kontrol 2.7) ve patch süreçleri | Tarama raporu; yama politikası |
| 1.5 | mTLS ve kimlik doğrulama (servis hesapları) | Sıfır Güven ağ erişimi |

---

## Faz 2: Ingestion ve MT→MX (3–5 ay)

| Adım | İş | Çıktı |
|------|-----|-------|
| 2.1 | SWIFT Alliance Access/Cloud bağlantısı (Gateway, TLS/mTLS) | Mesaj alımı testi |
| 2.2 | Ingestion Service: ham mesajları al, vault’tan kimlik bilgisi kullan | Raw event’ler Kafka’ya |
| 2.3 | MT→MX Mapper: MT mesajlarını ISO 20022 (pacs.008) şemasına eşle | swift.validated topic’e MX uyumlu payload |
| 2.4 | Schema validator (JSON Schema / Avro) | Geçersiz mesajlar reddedilir, loglanır |

---

## Faz 3: Analiz Motoru ve Yaptırım (5–7 ay)

| Adım | İş | Çıktı |
|------|-----|-------|
| 3.1 | Kural motoru: AML/yaptırım kuralları; SuspiciousTransactionEvent üretimi | swift.suspicious.events topic dolu |
| 3.2 | Yaptırım Listesi API istemcisi (Fail-Safe pseudocode’a göre) | API hata/timeout → BLOCK |
| 3.3 | Olay şeması: Avro/JSON (SuspiciousTransactionEvent) Kafka’da kullanım | Standart event formatı |
| 3.4 | HA: en az 2 consumer instance; idempotency; dead-letter queue | RTO hedefi için hazırlık |

---

## Faz 4: Agentic AI ve Human-in-the-Loop (7–9 ay)

| Adım | İş | Çıktı |
|------|-----|-------|
| 4.1 | Agentic AI modülü: şüpheli olayları zenginleştirme, ek analiz | Risk skoru ve gerekçe |
| 4.2 | Human-in-the-Loop doğrulama arayüzü ve iş akışı | Onay/red kararı kaydı |
| 4.3 | Onaylanan vakaların swift.cases topic’e yazılması | Vaka yönetimi beslemesi |

---

## Faz 5: Vaka Yönetimi ve DR (9–12 ay)

| Adım | İş | Çıktı |
|------|-----|-------|
| 5.1 | Case Management API ve Compliance Dashboard | Vaka listesi, detay, karar geçmişi |
| 5.2 | İş akışı motoru (onay zinciri, SLA uyarıları) | Tam vaka yaşam döngüsü |
| 5.3 | DR tatbikatı: RTO < 15 dk, RPO < 5 dk | Dokümante edilmiş DR planı ve test raporu |
| 5.4 | CSP self-attestation hazırlığı (kontrol matrisi kanıtları) | Denetim paketi |

---

## Bağımlılık Özeti

```
Faz 1 (Güvenlik + Kafka) → Faz 2 (Ingestion) → Faz 3 (Kurallar + Yaptırım)
                                                      ↓
Faz 5 (Vaka + DR) ← Faz 4 (AI + HITL) ←───────────────┘
```

Tüm fazlarda **güvenlik önce** ilkesi ve **kod içinde hardcoded sır yok** kuralı korunmalıdır.
