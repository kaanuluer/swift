import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ingest as apiIngest } from '../api'

const defaultPayload = {
  messageId: `MSG-${Date.now()}`,
  creationDateTime: new Date().toISOString(),
  instructionId: `INST-${Date.now()}`,
  endToEndId: `E2E-${Date.now()}`,
  sourceSystem: 'SWIFT_Alliance_Access',
  instructedAmount: { value: '150000.00', currency: 'EUR' },
  debtor: { name: 'Acme Corp', accountId: 'DE89370400440532013000', agentBic: 'DEUTDEFF' },
  creditor: { name: 'Global Trade Ltd', accountId: 'GB82WEST12345698765432', agentBic: 'NWBKGB2L' },
  purpose: 'Payment for goods',
  remittanceInformation: 'Invoice REF-001',
}

// Yaptırım tetiklemek için: debtor veya creditor name'e OFAC-DEMO, SANCTION-TEST, BLOCKED-ENTITY veya TEST-HIT ekle
const sanctionDemoPayload = {
  ...defaultPayload,
  messageId: `MSG-SANCTION-${Date.now()}`,
  instructionId: `INST-SANCTION-${Date.now()}`,
  endToEndId: `E2E-SANCTION-${Date.now()}`,
  creationDateTime: new Date().toISOString(),
  debtor: { name: 'OFAC-DEMO Company', accountId: 'DE89370400440532013000', agentBic: 'DEUTDEFF' },
  creditor: { name: 'Global Trade Ltd', accountId: 'GB82WEST12345698765432', agentBic: 'NWBKGB2L' },
}

export default function Ingest() {
  const navigate = useNavigate()
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [payload, setPayload] = useState(() => JSON.stringify(defaultPayload, null, 2))

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setResult(null)
    setLoading(true)
    try {
      const body = JSON.parse(payload)
      const res = await apiIngest(body)
      setResult(res)
      if (res.caseId) setTimeout(() => navigate(`/cases/${res.caseId}`), 1500)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function loadDemo(normal = true) {
    setPayload(JSON.stringify(normal ? defaultPayload : sanctionDemoPayload, null, 2))
    setResult(null)
    setError(null)
  }

  return (
    <div style={styles.wrap}>
      <h1 style={styles.title}>Send transaction (Ingestion)</h1>
      <p style={styles.subtitle}>pacs.008 / ISO 20022 JSON. Transactions are validated against rules, OFAC/SDN and institution blacklist.</p>
      <div style={styles.actions}>
        <button type="button" onClick={() => loadDemo(true)} style={styles.demoBtn}>Normal sample</button>
        <button type="button" onClick={() => loadDemo(false)} style={styles.demoBtnDanger}>Sanctions-trigger sample</button>
      </div>
      <form onSubmit={handleSubmit} style={styles.form}>
        <label style={styles.label}>JSON payload</label>
        <textarea
          value={payload}
          onChange={(e) => setPayload(e.target.value)}
          style={styles.textarea}
          rows={18}
          spellCheck={false}
        />
        {error && <div style={styles.err}>{error}</div>}
        {result && (
          <div style={result.status === 'suspicious' ? styles.resultSuspicious : styles.resultOk}>
            <strong>{result.status === 'suspicious' ? 'Suspicious' : 'Proceeded'}</strong>
            {result.caseId && (
              <span> — Case: <a href={`/cases/${result.caseId}`} style={styles.link}>{result.caseId}</a></span>
            )}
            {result.riskScore != null && ` — Risk: ${(result.riskScore * 100).toFixed(0)}%`}
          </div>
        )}
        <button type="submit" disabled={loading} style={styles.submit}>
          {loading ? 'Sending…' : 'Send'}
        </button>
      </form>
    </div>
  )
}

const styles = {
  wrap: { maxWidth: 720 },
  title: { fontSize: '1.75rem', fontWeight: 700, margin: '0 0 0.25rem' },
  subtitle: { color: 'var(--text-muted)', margin: '0 0 1rem', fontSize: '0.95rem' },
  actions: { display: 'flex', gap: '0.5rem', marginBottom: '1rem' },
  demoBtn: {
    background: 'var(--bg-elevated)',
    color: 'var(--text)',
    border: '1px solid var(--border)',
    padding: '0.4rem 0.75rem',
    borderRadius: 'var(--radius)',
    fontSize: '0.9rem',
  },
  demoBtnDanger: {
    background: 'rgba(255,107,107,0.15)',
    color: 'var(--danger)',
    border: '1px solid var(--danger)',
    padding: '0.4rem 0.75rem',
    borderRadius: 'var(--radius)',
    fontSize: '0.9rem',
  },
  form: {},
  label: { display: 'block', marginBottom: '0.5rem', fontWeight: 500 },
  textarea: {
    width: '100%',
    fontFamily: 'var(--font-mono)',
    fontSize: '0.85rem',
    padding: '1rem',
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    color: 'var(--text)',
    resize: 'vertical',
    marginBottom: '0.75rem',
  },
  err: { color: 'var(--danger)', marginBottom: '0.75rem' },
  resultOk: {
    padding: '0.75rem',
    background: 'rgba(0,212,170,0.1)',
    border: '1px solid var(--success)',
    borderRadius: 'var(--radius)',
    marginBottom: '0.75rem',
  },
  resultSuspicious: {
    padding: '0.75rem',
    background: 'rgba(255,193,7,0.1)',
    border: '1px solid var(--warning)',
    borderRadius: 'var(--radius)',
    marginBottom: '0.75rem',
  },
  link: { color: 'var(--accent)' },
  submit: {
    background: 'var(--accent)',
    color: 'var(--bg-deep)',
    padding: '0.6rem 1.5rem',
    fontWeight: 600,
  },
}
