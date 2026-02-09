import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getSuspicious } from '../api'

export default function Suspicious() {
  const [data, setData] = useState({ events: [] })
  const [err, setErr] = useState(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const d = await getSuspicious()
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
  }, [])

  if (err) return <div style={styles.error}>Error: {err}</div>

  return (
    <div style={styles.wrap}>
      <h1 style={styles.title}>Suspicious transactions</h1>
      <p style={styles.subtitle}>Events triggered by rules or sanctions — routed to cases for Human-in-the-Loop</p>
      <div style={styles.tableWrap}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.thCell}>Time</th>
              <th style={styles.thCell}>Message ID</th>
              <th style={styles.thCell}>Debtor / Creditor</th>
              <th style={styles.thCell}>Amount</th>
              <th style={styles.thCell}>Risk</th>
              <th style={styles.thCell}>Rules</th>
              <th style={styles.thCell}>Case</th>
            </tr>
          </thead>
          <tbody>
            {data.events.length === 0 && (
              <tr><td colSpan={7} style={styles.empty}>No suspicious events.</td></tr>
            )}
            {data.events.map((e) => (
              <tr key={e.eventId}>
                <td style={{ ...styles.tdCell, ...styles.mono }}>{new Date(e.eventTimestamp).toLocaleString('en-US')}</td>
                <td style={{ ...styles.tdCell, ...styles.mono }}>{e.messageId}</td>
                <td style={styles.tdCell}>
                  <div>{e.debtor?.name || '—'}</div>
                  <div style={styles.muted}>→ {e.creditor?.name || '—'}</div>
                </td>
                <td style={{ ...styles.tdCell, ...styles.mono }}>{e.instructedAmount?.value} {e.instructedAmount?.currency}</td>
                <td style={styles.tdCell}>
                  <span style={{ ...styles.risk, color: e.riskScore >= 0.8 ? 'var(--danger)' : 'var(--warning)' }}>
                    {(e.riskScore * 100).toFixed(0)}%
                  </span>
                </td>
                <td style={styles.tdCell}>
                  {(e.ruleIds || []).slice(0, 3).join(', ')}
                  {(e.ruleIds?.length || 0) > 3 && '…'}
                </td>
                <td style={styles.tdCell}>
                  {e.caseId ? (
                    <Link to={`/cases/${e.caseId}`} style={styles.link}>{e.caseId.slice(0, 8)}…</Link>
                  ) : (
                    '—'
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

const styles = {
  wrap: {},
  title: { fontSize: '1.75rem', fontWeight: 700, margin: '0 0 0.25rem' },
  subtitle: { color: 'var(--text-muted)', margin: '0 0 1rem', fontSize: '0.95rem' },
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
  muted: { color: 'var(--text-muted)', fontSize: '0.85rem' },
  empty: { color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' },
  risk: { fontWeight: 600 },
  link: { color: 'var(--accent)' },
  error: { color: 'var(--danger)', padding: '1rem' },
}
