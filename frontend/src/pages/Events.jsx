import { useState, useEffect } from 'react'
import { getEvents } from '../api'

const STAGES = [
  { value: '', label: 'Tümü' },
  { value: 'raw', label: 'Raw' },
  { value: 'validated', label: 'Validated' },
  { value: 'suspicious', label: 'Suspicious' },
  { value: 'proceeded', label: 'Proceeded' },
]

export default function Events() {
  const [stage, setStage] = useState('')
  const [data, setData] = useState({ events: [] })
  const [err, setErr] = useState(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const d = await getEvents(stage || undefined)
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
  }, [stage])

  if (err) return <div style={styles.error}>Error: {err}</div>

  return (
    <div style={styles.wrap}>
      <h1 style={styles.title}>Events</h1>
      <p style={styles.subtitle}>Transaction events by pipeline stage</p>
      <div style={styles.toolbar}>
        <label>
          Stage:
          <select value={stage} onChange={(e) => setStage(e.target.value)} style={styles.select}>
            {STAGES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
      </div>
      <div style={styles.tableWrap}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.thCell}>Time</th>
              <th style={styles.thCell}>Stage</th>
              <th style={styles.thCell}>Message ID</th>
              <th style={styles.thCell}>Summary</th>
            </tr>
          </thead>
          <tbody>
            {data.events.length === 0 && (
              <tr><td colSpan={4} style={styles.empty}>No events yet. Send a transaction from the Send Transaction page.</td></tr>
            )}
            {data.events.map((e) => (
              <tr key={e.id}>
                <td style={{ ...styles.tdCell, ...styles.mono }}>{new Date(e.timestamp).toLocaleString('en-US')}</td>
                <td style={styles.tdCell}><StageBadge stage={e.stage} /></td>
                <td style={{ ...styles.tdCell, ...styles.mono }}>{e.messageId}</td>
                <td style={styles.tdCell}>
                  {e.payload?.instructedAmount && (
                    <span>{e.payload.instructedAmount.value} {e.payload.instructedAmount.currency}</span>
                  )}
                  {e.payload?.debtor?.name && (
                    <span style={styles.muted}> → {e.payload.creditor?.name}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function StageBadge({ stage }) {
  const colors = {
    raw: 'var(--text-muted)',
    validated: 'var(--accent)',
    suspicious: 'var(--warning)',
    proceeded: 'var(--success)',
  }
  return (
    <span style={{ ...styles.badge, background: colors[stage] || 'var(--border)', color: stage === 'validated' || stage === 'suspicious' ? 'var(--bg-deep)' : 'var(--text)' }}>
      {stage}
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
  tableWrap: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', background: 'var(--bg-card)', borderRadius: 'var(--radius)', overflow: 'hidden' },
  thCell: {
    textAlign: 'left',
    padding: '0.75rem 1rem',
    background: 'var(--bg-elevated)',
    borderBottom: '1px solid var(--border)',
    fontWeight: 600,
    fontSize: '0.85rem',
  },
  tdCell: { padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)' },
  mono: { fontFamily: 'var(--font-mono)', fontSize: '0.9rem' },
  muted: { color: 'var(--text-muted)', fontSize: '0.9rem' },
  empty: { color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' },
  badge: { padding: '0.2rem 0.5rem', borderRadius: 4, fontSize: '0.8rem', fontWeight: 500 },
  error: { color: 'var(--danger)', padding: '1rem' },
}
