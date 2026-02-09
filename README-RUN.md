# How to run

## Requirements

- **Backend:** Python 3.10+
- **Frontend:** Node.js 18+

## 1. Backend (API)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- API: http://127.0.0.1:8000  
- Docs: http://127.0.0.1:8000/docs  

## 2. Frontend (UI)

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

- UI: http://localhost:5173  

Vite proxies `/api` to `http://127.0.0.1:8000`.

## Quick test

1. Open http://localhost:5173.
2. Go to **Send transaction**; click **Normal sample** and **Send** → transaction **proceeded**.
3. Click **Sanctions-trigger sample** (debtor name: OFAC-DEMO Company) and **Send** → **suspicious**, case created.
4. Open **Cases**, open the case, then **Approve** or **Reject** (Human-in-the-Loop).

## Register an institution blacklist (optional)

```bash
curl -X POST http://127.0.0.1:8000/api/blacklist/register/mybank \
  -H "Content-Type: application/json" \
  -d '{"url": "https://mybank.example.com/compliance/blacklist", "apiKey": "optional-secret"}'
```

Then send an ingest with `"institutionId": "mybank"` so the system calls your blacklist endpoint (POST with `{ "name", "accountId" }`; your API must return `{ "block": true }` or `{ "block": false }`). Fail-Safe: if your API fails, the transaction is blocked.
