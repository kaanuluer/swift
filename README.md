# SWIFT Real-Time Transaction Monitoring System

SWIFT CSP 2025 and ISO 20022 (MX) compliant transaction monitoring with **OFAC/SDN sanctions list checks** and **institution blacklist API** support.

**License:** All Rights Reserved. See [LICENSE](LICENSE). Unauthorized copying or use is prohibited.

---

## Features

- **Backend** (`backend/`): FastAPI — ingestion, rules engine, **OFAC/SDN-style sanctions list** (built-in + JSON file), **institution blacklist API** (configurable per institution), case management, Human-in-the-Loop.
- **Frontend** (`frontend/`): React + Vite — Dashboard, Send Transaction, Events, Suspicious list, Case management (approve/reject).

### Sanctions (OFAC, SDN, EU-style)

- Built-in list and optional `backend/app/data/sanctions_sdn.json` (OFAC SDN–style entries: `name`, `list`, `type`, `aliases`).
- Name and alias matching with configurable threshold; account ID matching when present.
- Fail-Safe: if list or external API is unavailable, the transaction is **blocked**.

### Institution blacklist API

- Institutions register a blacklist endpoint: `POST /api/blacklist/register/{institution_id}` with body `{ "url": "https://...", "apiKey": "optional" }`.
- The system calls `POST {url}/check` with `{ "name", "accountId" }`. Response must include `block: true/false` or `match: true/false`. Fail-Safe: API error → block transaction.
- Optional `institutionId` in ingest payload to select which blacklist to use (default: `"default"`).

---

## Run locally

See [README-RUN.md](README-RUN.md). Summary:

```bash
# Backend (port 8000)
cd backend && python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt && uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Frontend (port 5173)
cd frontend && npm install && npm run dev
```

Open http://localhost:5173

---

## API (selection)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/ingest` | Ingest pacs.008-like transaction (rules + OFAC/SDN + blacklist). |
| GET | `/api/events` | List events (optional `?stage=raw\|validated\|suspicious\|proceeded`). |
| GET | `/api/suspicious` | List suspicious events. |
| GET | `/api/cases` | List cases (`?status=OPEN\|APPROVED\|REJECTED`). |
| POST | `/api/cases/{id}/approve` | Human-in-the-Loop: approve. |
| POST | `/api/cases/{id}/reject` | Human-in-the-Loop: reject. |
| POST | `/api/blacklist/register/{institution_id}` | Register institution blacklist URL (+ optional apiKey). |
| GET | `/api/blacklist/config` | List registered blacklists (no secrets). |
| GET | `/api/stats` | Dashboard stats. |

---

## Docs and schemas

| File | Description |
|------|-------------|
| `docs/01-SWIFT-Real-Time-Monitoring-Specification.md` | Architecture (Mermaid), flow. |
| `docs/02-Security-Control-Matrix.md` | SWIFT CSP control mapping. |
| `docs/03-Sanctions-Check-Pseudocode.md` | Fail-Safe sanctions check (Python/Go). |
| `docs/04-Implementation-Roadmap.md` | Implementation phases. |
| `schemas/SuspiciousTransactionEvent.avsc` | Avro schema (pacs.008-based). |
| `schemas/SuspiciousTransactionEvent.json` | JSON Schema. |

---

## Publish to GitHub

1. Create a new repository on GitHub (do **not** initialize with README if you already have one).
2. In the project root:

```bash
git init
git add .
git commit -m "Initial commit: SWIFT monitoring with OFAC/SDN and blacklist"
git branch -M main
git remote add origin [https://github.com/YOUR_USERNAME/YOUR_REPO](https://github.com/kaanuluer/swift).git
git push -u origin main
```

3. The repository includes [LICENSE](LICENSE) (All Rights Reserved). Only you may grant usage rights.
