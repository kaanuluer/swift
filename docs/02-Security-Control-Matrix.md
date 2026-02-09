# SWIFT CSP 2025 Güvenlik Kontrol Matrisi

**Amaç:** Gerçek Zamanlı SWIFT İşlem İzleme Sistemi bileşenlerini SWIFT Customer Security Controls Framework (CSCF) v2025 kontrolleriyle eşleştirmek.

**Semboller:** M = Zorunlu (Mandatory), A = Danışmanlık (Advisory)

---

## 1. Kontrol–Bileşen Eşleştirme Tablosu

| SWIFT CSP Kontrolü | Kontrol Açıklaması | İlgili Bileşen(ler) | Uygulama Önlemi |
|--------------------|--------------------|----------------------|------------------|
| **2.7** | **Güvenlik Açığı Taraması (Vulnerability Scanning)** | Tüm uygulama ve altyapı: Ingestion Service, Kafka, Kural Motoru, AI Modülü, Case Management, Vault istemcileri | Otomatik VA/DA (örn. Nessus, Qualys); haftalık tarama; kritik/ yüksek açıklar 7 gün içinde yama veya risk kabulü; CI/CD pipeline’da SAST/SCA. |
| 2.1 | Uygulama Yazılımı Güvenliği | Ingestion, MT→MX Mapper, Kural Motoru, API servisleri | Secure SDLC; kod incelemesi; dependency taraması (OWASP Dependency-Check); whitelist/ signed binaries. |
| 2.2 | İşletim Sistemi Yama Yönetimi | Tüm sunucular (SWIFT Secure Zone, DMZ, Core, Kafka) | Merkezi patch yönetimi; kritik yamalar 30 gün; test ortamında önce doğrulama. |
| 2.3 | Sistem Erişim Kontrolü | Tüm bileşenler, özellikle SWIFT Gateway, DMZ, Core | Sıfır Güven: MFA, RBAC, en az yetki; ağ mikro-segmentasyonu; jump host / PAM. |
| 2.4 | Veri Akışı Koruması (Back-Office) | DMZ ↔ Core, Kafka ↔ tüketiciler | TLS 1.3/mTLS; veri sınıflandırması; DLP kuralları; loglama. |
| 2.5 | Secure Zone Segmentasyonu | SWIFT Alliance Access/Cloud, SWIFT Gateway | Ayrı VLAN/segment; sadece tanımlı gateway ile iletişim; erişim listesi ve IDS. |
| 2.6 | Kritik Sistem İzolasyonu | Kural Motoru, Yaptırım API istemcisi, Vaka Yönetimi | Kritik işlemler izole segmentte; ağ kuralları ile sınırlı erişim. |
| 2.8 | Dış Kaynaklı Kritik Faaliyet Koruması | Kafka (managed), Vault (HashiCorp/Azure), AI servisi (varsa SaaS) | Sözleşmede güvenlik maddeleri; CSP kontrol eşlemesi; periyodik denetim. |
| 3.1 | Fiziksel Güvenlik | Veri merkezi / bulut bölgesi | Erişim kontrolü, kamera, ziyaretçi kaydı (bulut için provider sertifikasyonları). |
| 4.1 | Sır Yönetimi | Tüm servisler (DB, Kafka, API anahtarları, SWIFT kimlik bilgileri) | HashiCorp Vault / Azure Key Vault; kod içinde hardcoded sır yok; rotasyon politikası. |
| 4.2 | Kimlik Bilgisi Güvenliği ve Depolama | Vault, uygulama konfigürasyonu | Şifreleme at rest; erişim audit; MFA vault erişimi. |
| 5.1 | Loglama ve İzlenebilirlik | Ingestion, Kafka, Kural Motoru, AI, Case Management | Merkezi SIEM; kritik olaylar (red, yaptırım eşleşmesi, hata) loglanır; log bütünlüğü. |
| 5.2 | Olay Tepki Planı | Tüm bileşenler | IR planı; rolleri tanımlı; tabletop tatbikatları; RTO < 15 dk hedefi. |
| 6.1 | Siber Tehdit Bilgisi | IDS/IPS, WAF, SIEM | Tehdit istihbaratı entegrasyonu; imza güncellemesi; SWIFT bilgilendirmeleri. |

---

## 2. OWASP Top 10 (2025) – Bileşen Bazlı Önlemler

| OWASP Riski | Bileşen Odaklı Önlem |
|-------------|----------------------|
| A01: Broken Access Control | RBAC, Sıfır Güven ağ segmentasyonu, API yetkilendirme (JWT/OAuth2), en az yetki. |
| A02: Cryptographic Failures | TLS 1.3, güçlü cipher; veri at rest AES-256; sırlar Vault’ta. |
| A03: Injection | Parametreli sorgular/ORM; input validation; MX şema validasyonu; CSP header. |
| A04: Insecure Design | Tehdit modelleme; güvenli mimari incelemesi; Fail-Safe (yaptırım API hatasında blok). |
| A05: Security Misconfiguration | Sertleştirilmiş base image; gereksiz port/service kapalı; otomatik config review. |
| A06: Vulnerable Components | SCA (Software Composition Analysis); 2.7 taraması; güncel bağımlılıklar. |
| A07: Auth/Session Failures | MFA, güçlü oturum yönetimi, timeout, secure cookie. |
| A08: Software/Data Integrity | Signed artifacts; supply chain (SBOM); integrity checks. |
| A09: Logging/Monitoring Failures | 5.1 ile uyumlu; kritik aksiyonlar loglanır; alerting. |
| A10: SSRF | Outbound çağrı whitelist (Yaptırım API URL); internal IP engelleme. |

---

## 3. Kontrol 2.7 Detayı (Güvenlik Açığı Taraması)

| Alt Başlık | Uygulama |
|------------|----------|
| Kapsam | Tüm sunucular (OS), konteyner imajları, uygulama bağımlılıkları, ağ cihazları (SWIFT segmentinde). |
| Sıklık | En az aylık (tercihen haftalık) otomatik tarama. |
| Çıktı Yönetimi | Kritik/Yüksek: 7/30 gün içinde yama veya dokümante risk kabulü. Orta: planlı yama penceresi. |
| Araçlar | Nessus, Qualys, OpenVAS; CI/CD: Snyk, Trivy, OWASP Dependency-Check. |
| Raporlama | CSP self-attestation için kanıt; yönetim raporu. |

---

## 4. Sır Yönetimi Stratejisi (Kontrol 4.x)

- **Vault:** HashiCorp Vault veya Azure Key Vault; tüm sırlar (DB, Kafka, API anahtarları, SWIFT credentials) vault’ta.
- **Erişim:** Servis kimlikleri (mTLS veya JWT); insan erişimi MFA + audit.
- **Rotasyon:** Otomatik rotasyon politikası; uygulamalar vault’tan güncel değer okur.
- **Kod:** Hiçbir ortamda hardcoded secret; config/env vault inject veya sidecar.

Bu matris, SWIFT CSP self-attestation ve iç denetimde referans olarak kullanılabilir.
