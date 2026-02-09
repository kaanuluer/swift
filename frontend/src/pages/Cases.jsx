import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getCases } from '../api'

const STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'OPEN', label: 'Open' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
]

export default function Cases() {
  const [searchParams] = useSearchParams()
  const statusFilter = searchParams.get('status') || ''
  const [status, setStatus] = useState(statusFilter)
  const [data, setData] = useState({ cases: [] })
  const [err, setErr] = useState(null)

  useEffect(() => {
    setStatus(statusFilter)
  }, [statusFilter])

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const d = await getCases(status || undefined)
        if (!cancelled) setData(d)
      } catch (e) {
        if (!cancelled) setErr(e.message)
      }
    }
    load()
    const t = setInterval(load, 4000)
    return () => {
      cancelled = true
      clearInterval(t)
    }
  }, [status])

  if (err) return <div style={styles.error}>Error: {err}</div>

  return (
    <div style={styles.wrap}>
      <h1 style={styles.title}>Case management</h1>
      <p style={styles.subtitle}>Human-in-the-Loop: approve or reject suspicious transactions</p>
      <div style={styles.toolbar}>
        <label>
          Status:
          <select value={status} onChange={(e) => setStatus(e.target.value)} style={styles.select}>
            {STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
      </div>
      <div style={styles.grid}>
        {data.cases.length === 0 && (
          <div style={styles.empty}>No cases. They appear here when you send a suspicious transaction.</div>
        )}
        {data.cases.map((c) => (
          <Link key={c.caseId} to={`/cases/${c.caseId}`} style={styles.card}>
            <div style={styles.cardHeader}>
              <span style={styles.mono}>{c.caseId.slice(0, 8)}…</span>
              <StatusBadge status={c.status} />
            </div>
            {c.event && (
              <>
                <div style={styles.cardRow}>
                  {c.event.debtor?.name} → {c.event.creditor?.name}
                </div>
                <div style={styles.cardRowMuted}>
                  {c.event.instructedAmount?.value} {c.event.instructedAmount?.currency} · Risk {(c.event.riskScore * 100).toFixed(0)}%
                </div>
              </>
            )}
            <div style={styles.cardFooter}>
              {new Date(c.createdAt).toLocaleString('en-US')}
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

function StatusBadge({ status }) {
  const colors = {
    OPEN: 'var(--warning)',
    APPROVED: 'var(--success)',
    REJECTED: 'var(--danger)',
  }
  const labels = { OPEN: 'Open', APPROVED: 'Approved', REJECTED: 'Rejected' }
  return (
    <span style={{ ...styles.badge, background: colors[status] || 'var(--border)', color: status === 'OPEN' ? 'var(--bg-deep)' : 'var(--bg-deep)' }}>
      {labels[status] || status}
    </span>
  )
}

const styles = {
  wrap: {},
  title: { fontSize: '1.75rem', fontWeight: 700, margin: '0 0 0.25rem' },
  subtitle: { color: 'var(--text-muted)', margin: '0 0 1rem', fontSize: '0.95rem' },
  toolbar: { marginBottom: '1rem' },
  select: {
    marginLeft: '0.5rem',
    padding: '0.35rem 0.75rem',
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    color: 'var(--text)',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
    gap: '1rem',
  },
  card: {
    display: 'block',
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    padding: '1rem',
    textDecoration: 'none',
    color: 'inherit',
  },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' },
  mono: { fontFamily: 'var(--font-mono)', fontSize: '0.85rem' },
  cardRow: { fontSize: '0.95rem', marginBottom: '0.25rem' },
  cardRowMuted: { color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '0.5rem' },
  cardFooter: { color: 'var(--text-muted)', fontSize: '0.8rem' },
  badge: { padding: '0.2rem 0.5rem', borderRadius: 4, fontSize: '0.75rem', fontWeight: 600 },
  empty: { color: 'var(--text-muted)', padding: '2rem', gridColumn: '1 / -1' },
  error: { color: 'var(--danger)', padding: '1rem' },
}
