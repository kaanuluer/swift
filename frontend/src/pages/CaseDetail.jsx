import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getCase, approveCase, rejectCase } from '../api'

export default function CaseDetail() {
  const { caseId } = useParams()
  const navigate = useNavigate()
  const [caseData, setCaseData] = useState(null)
  const [err, setErr] = useState(null)
  const [decidedBy, setDecidedBy] = useState('Compliance Officer')
  const [comment, setComment] = useState('')
  const [action, setAction] = useState(null) // 'approve' | 'reject'
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const d = await getCase(caseId)
        if (!cancelled) setCaseData(d)
      } catch (e) {
        if (!cancelled) setErr(e.message)
      }
    }
    load()
  }, [caseId])

  async function handleDecision(decision) {
    setLoading(true)
    setErr(null)
    try {
      if (decision === 'approve') {
        await approveCase(caseId, decidedBy, comment || undefined)
      } else {
        await rejectCase(caseId, decidedBy, comment || undefined)
      }
      setCaseData((prev) => (prev ? { ...prev, status: decision === 'approve' ? 'APPROVED' : 'REJECTED', updatedAt: new Date().toISOString(), decidedBy, comment } : null))
      setAction(null)
    } catch (e) {
      setErr(e.message)
    } finally {
      setLoading(false)
    }
  }

  if (err && !caseData) return <div style={styles.error}>Error: {err}</div>
  if (!caseData) return <div style={styles.loading}>Loading…</div>

  const e = caseData.event
  const isOpen = caseData.status === 'OPEN'

  return (
    <div style={styles.wrap}>
      <div style={styles.header}>
        <h1 style={styles.title}>Case: {caseData.caseId.slice(0, 8)}…</h1>
        <span style={{
          ...styles.statusBadge,
          background: caseData.status === 'OPEN' ? 'var(--warning)' : caseData.status === 'APPROVED' ? 'var(--success)' : 'var(--danger)',
          color: 'var(--bg-deep)',
        }}>
          {caseData.status === 'OPEN' ? 'Open' : caseData.status === 'APPROVED' ? 'Approved' : 'Rejected'}
        </span>
      </div>

      {e && (
        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>Transaction details</h2>
          <dl style={styles.dl}>
            <dt style={styles.dtStyle}>Message ID</dt><dd style={{ ...styles.ddStyle, ...styles.mono }}>{e.messageId}</dd>
            <dt style={styles.dtStyle}>Time</dt><dd style={styles.ddStyle}>{new Date(e.eventTimestamp).toLocaleString('en-US')}</dd>
            <dt style={styles.dtStyle}>Debtor</dt><dd style={styles.ddStyle}>{e.debtor?.name} {e.debtor?.accountId && `(${e.debtor.accountId})`}</dd>
            <dt style={styles.dtStyle}>Creditor</dt><dd style={styles.ddStyle}>{e.creditor?.name} {e.creditor?.accountId && `(${e.creditor.accountId})`}</dd>
            <dt style={styles.dtStyle}>Amount</dt><dd style={{ ...styles.ddStyle, ...styles.mono }}>{e.instructedAmount?.value} {e.instructedAmount?.currency}</dd>
            <dt style={styles.dtStyle}>Risk score</dt><dd style={styles.ddStyle}>{(e.riskScore * 100).toFixed(0)}%</dd>
            <dt style={styles.dtStyle}>Triggered rules</dt><dd style={styles.ddStyle}>{(e.ruleIds || []).join(', ')}</dd>
            <dt style={styles.dtStyle}>Reason codes</dt><dd style={styles.ddStyle}>{(e.reasonCodes || []).join(', ')}</dd>
          </dl>
        </div>
      )}

      {caseData.updatedAt && (
        <div style={styles.section}>
          <p style={styles.muted}>
            Decision: {caseData.decidedBy} — {new Date(caseData.updatedAt).toLocaleString('en-US')}
            {caseData.comment && ` — ${caseData.comment}`}
          </p>
        </div>
      )}

      {isOpen && (
        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>Human-in-the-Loop decision</h2>
          {err && <div style={styles.err}>{err}</div>}
          <div style={styles.form}>
            <label style={styles.label}>
              Decided by
              <input
                value={decidedBy}
                onChange={(e) => setDecidedBy(e.target.value)}
                style={styles.input}
              />
            </label>
            <label style={styles.label}>
              Comment (optional)
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                style={styles.textarea}
                rows={2}
              />
            </label>
            <div style={styles.buttons}>
              <button
                type="button"
                onClick={() => handleDecision('approve')}
                disabled={loading}
                style={{ ...styles.btn, ...styles.btnApprove }}
              >
                {loading ? 'Processing…' : 'Approve'}
              </button>
              <button
                type="button"
                onClick={() => handleDecision('reject')}
                disabled={loading}
                style={{ ...styles.btn, ...styles.btnReject }}
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      )}

      <button type="button" onClick={() => navigate('/cases')} style={styles.back}>
        ← Back to cases
      </button>
    </div>
  )
}

const styles = {
  wrap: { maxWidth: 640 },
  loading: { color: 'var(--text-muted)' },
  error: { color: 'var(--danger)', padding: '1rem' },
  header: { display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' },
  title: { fontSize: '1.5rem', fontWeight: 700, margin: 0 },
  statusBadge: { padding: '0.35rem 0.75rem', borderRadius: 'var(--radius)', fontWeight: 600, fontSize: '0.9rem' },
  section: { marginBottom: '1.5rem', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '1.25rem' },
  sectionTitle: { fontSize: '1rem', margin: '0 0 0.75rem' },
  dl: { display: 'grid', gridTemplateColumns: '140px 1fr', gap: '0.5rem 1rem', margin: 0 },
  dtStyle: { color: 'var(--text-muted)', fontWeight: 500 },
  ddStyle: { margin: 0 },
  mono: { fontFamily: 'var(--font-mono)', fontSize: '0.9rem' },
  muted: { color: 'var(--text-muted)', fontSize: '0.9rem' },
  form: {},
  label: { display: 'block', marginBottom: '0.75rem' },
  input: {
    display: 'block',
    width: '100%',
    maxWidth: 320,
    padding: '0.5rem',
    background: 'var(--bg-deep)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    color: 'var(--text)',
    marginTop: '0.25rem',
  },
  textarea: {
    display: 'block',
    width: '100%',
    padding: '0.5rem',
    background: 'var(--bg-deep)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    color: 'var(--text)',
    marginTop: '0.25rem',
    resize: 'vertical',
  },
  buttons: { display: 'flex', gap: '0.75rem', marginTop: '1rem' },
  btn: { padding: '0.5rem 1.25rem', borderRadius: 'var(--radius)', fontWeight: 600 },
  btnApprove: { background: 'var(--success)', color: 'var(--bg-deep)' },
  btnReject: { background: 'var(--danger)', color: 'white' },
  back: {
    background: 'transparent',
    color: 'var(--text-muted)',
    padding: '0.5rem 0',
  },
  err: { color: 'var(--danger)', marginBottom: '0.75rem' },
}
