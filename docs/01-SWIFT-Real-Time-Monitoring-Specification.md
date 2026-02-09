# Gerçek Zamanlı SWIFT İşlem İzleme Sistemi — Teknik Spesifikasyon

**Versiyon:** 1.0  
**Tarih:** 2025-02-08  
**Uyumluluk:** SWIFT CSP 2025, ISO 20022 (MX)

---

## 1. Yönetici Özeti

Bu belge, SWIFT Alliance Access/Cloud kaynaklı mesajların gerçek zamanlı alımı, ISO 20022 (MX) uyumlu işlenmesi, olay güdümlü analizi ve şüpheli işlem vaka yönetimine kadar tüm akışı tanımlar. Güvenlik önce gelir; Sıfır Güven, OWASP Top 10 (2025) önlemleri ve SWIFT Güvenli Bölge segmentasyonu zorunludur.

---

## 2. Sistem Mimarisi Diyagramı (Mermaid.js)

Aşağıdaki diyagram: **SWIFT Alliance Access/Cloud → Alım (Ingestion) → Kafka → Analiz Motoru → Vaka Yönetimi** akışını ve güvenlik katmanlarını gösterir.

```mermaid
flowchart TB
    subgraph SWIFT["SWIFT Güvenli Bölge (Secure Zone)"]
        direction TB
        AA["SWIFT Alliance Access / Alliance Cloud"]
        SG["SWIFT Gateway (TLS/mTLS)"]
        AA --> SG
    end

    subgraph DMZ["DMZ - Sınırlı Erişim"]
        direction TB
        ING["Ingestion Service (Adapter)"]
        VAL["MT→MX Mapper & Schema Validator"]
        SG --> ING
        ING --> VAL
    end

    subgraph EVENT["Event Bus (Kafka Cluster - HA)"]
        direction LR
        K1["Topic: swift.raw.mx"]
        K2["Topic: swift.validated"]
        K3["Topic: swift.suspicious.events"]
        K4["Topic: swift.cases"]
        K1 --> K2
        K2 --> K3
        K3 --> K4
    end

    subgraph CORE["Core - Zero Trust Segment"]
        direction TB
        RULES["Kural Motoru (AML/Yaptırım)"]
        AI["Agentic AI Modülü (Şüpheli Analiz)"]
        HITL["Human-in-the-Loop Doğrulama"]
        RULES --> AI
        AI --> HITL
    end

    subgraph CASE["Vaka Yönetimi"]
        CM["Case Management API"]
        UI["Compliance Dashboard"]
        WF["İş Akışı Motoru"]
        CM --> UI
        CM --> WF
    end

    VAL -->|"ISO 20022 MX"| K1
    K1 --> K2
    K2 --> RULES
    RULES -->|"Şüpheli"| K3
    K3 --> AI
    HITL -->|"Onaylı vaka"| K4
    K4 --> CM

    subgraph SEC["Güvenlik Katmanları"]
        WAF["WAF"]
        IDS["IDS/IPS"]
        VAULT["Secret Vault"]
    end

    ING -.-> VAULT
    RULES -.-> VAULT
```

### 2.1 Akış Özeti

| Aşama | Bileşen | Açıklama |
|-------|---------|----------|
| 1 | SWIFT Alliance Access/Cloud | MT/MX mesajları SWIFT Gateway üzerinden çıkar |
| 2 | Ingestion Service | DMZ’de TLS/mTLS ile alır; kimlik bilgisi Vault’tan |
| 3 | MT→MX Mapper | Eski MT mesajları ISO 20022 şemasına eşlenir |
| 4 | Kafka | `swift.raw.mx` → `swift.validated` → `swift.suspicious.events` → `swift.cases` |
| 5 | Kural Motoru | AML/yaptırım kuralları; şüpheli işlemler `swift.suspicious.events`’e |
| 6 | Agentic AI | Şüpheli olayları zenginleştirir; **Human-in-the-Loop** zorunlu |
| 7 | Vaka Yönetimi | Onaylanan vakalar Case Management ve dashboard’a gider |

---

## 3. Güvenlik Öncelikleri (Özet)

- **OWASP Top 10 (2025):** Input validation, parameterized queries, CSP, secure session, secret management, minimal privilege, logging.
- **Sıfır Güven:** Tüm servisler kimlik doğrulamalı (mTLS/service accounts), en az yetki, mikro-segmentasyon.
- **Sır Yönetimi:** HashiCorp Vault / Azure Key Vault; kod içinde hardcoded kimlik bilgisi yok.
- **SWIFT Secure Zone:** Alliance Access/Cloud sadece tanımlı gateway ile konuşur; ağ segmentasyonu ve erişim listesi uygulanır.

---

## 4. HA/DR Hedefleri

- **RTO (Kurtarma Süresi Hedefi):** < 15 dakika  
- **RPO (Kurtarma Noktası Hedefi):** < 5 dakika (Kafka replication + per-topic retention)  
- Kafka: Çoklu broker, min. 3 replica; kritik topic’ler `acks=all`.  
- Ingestion/Analiz: En az 2 aktif instance, health check ve otomatik failover.

---

## 5. İlgili Belgeler

- Veri modeli: `schemas/SuspiciousTransactionEvent.avsc` ve `schemas/SuspiciousTransactionEvent.json`
- Güvenlik matrisi: `docs/02-Security-Control-Matrix.md`
- Yaptırım doğrulama mantığı: `docs/03-Sanctions-Check-Pseudocode.md`
