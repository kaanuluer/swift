import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getStats } from '../api'

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const d = await getStats()
        if (!cancelled) setStats(d)
      } catch (e) {
        if (!cancelled) setErr(e.message)
      }
    }
    load()
    const t = setInterval(load, 5000)
    return () => {
      cancelled = true
      clearInterval(t)
    }
  }, [])

  if (err) return <div style={styles.error}>API connection error: {err}. Is the backend running? (port 8000)</div>
  if (!stats) return <div style={styles.loading}>Loading…</div>

  const cards = [
    { label: 'Total events', value: stats.totalEvents, color: 'var(--text)' },
    { label: 'Suspicious', value: stats.suspiciousCount, color: 'var(--warning)' },
    { label: 'Open cases', value: stats.casesOpen, color: 'var(--accent)', to: '/cases?status=OPEN' },
    { label: 'Approved', value: stats.casesApproved, color: 'var(--success)' },
    { label: 'Rejected', value: stats.casesRejected, color: 'var(--danger)' },
  ]

  return (
    <div style={styles.wrap}>
      <h1 style={styles.title}>Dashboard</h1>
      <p style={styles.subtitle}>SWIFT CSP 2025 / ISO 20022 — Real-Time Monitoring</p>
      <div style={styles.grid}>
        {cards.map((c) => (
          <div key={c.label} style={styles.card}>
            {c.to ? (
              <Link to={c.to} style={{ ...styles.cardInner, color: c.color }}>
                <span style={styles.cardValue}>{c.value}</span>
                <span style={styles.cardLabel}>{c.label}</span>
              </Link>
            ) : (
              <div style={styles.cardInner}>
                <span style={{ ...styles.cardValue, color: c.color }}>{c.value}</span>
                <span style={styles.cardLabel}>{c.label}</span>
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={styles.pipeline}>
        <h2 style={styles.sectionTitle}>Pipeline summary</h2>
        <div style={styles.stages}>
          <Stage label="Raw" count={stats.byStage?.raw ?? 0} />
          <Stage label="Validated" count={stats.byStage?.validated ?? 0} />
          <Stage label="Suspicious" count={stats.byStage?.suspicious ?? 0} />
          <Stage label="Proceeded" count={stats.byStage?.proceeded ?? 0} />
        </div>
      </div>
      <div style={styles.actions}>
        <Link to="/ingest" style={styles.primaryBtn}>+ Send transaction</Link>
        <Link to="/cases" style={styles.secondaryBtn}>View cases</Link>
      </div>
    </div>
  )
}

function Stage({ label, count }) {
  return (
    <div style={styles.stage}>
      <span style={styles.stageLabel}>{label}</span>
      <span style={styles.stageCount}>{count}</span>
    </div>
  )
}

const styles = {
  wrap: { maxWidth: 900 },
  error: { color: 'var(--danger)', padding: '1rem', background: 'var(--bg-card)', borderRadius: 'var(--radius)' },
  loading: { color: 'var(--text-muted)' },
  title: { fontSize: '1.75rem', fontWeight: 700, margin: '0 0 0.25rem' },
  subtitle: { color: 'var(--text-muted)', margin: '0 0 1.5rem', fontSize: '0.95rem' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
    gap: '1rem',
    marginBottom: '2rem',
  },
  card: {
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    overflow: 'hidden',
  },
  cardInner: {
    padding: '1.25rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
    textDecoration: 'none',
  },
  cardValue: { fontSize: '1.75rem', fontWeight: 700, fontFamily: 'var(--font-mono)' },
  cardLabel: { fontSize: '0.85rem', color: 'var(--text-muted)' },
  pipeline: { marginBottom: '1.5rem' },
  sectionTitle: { fontSize: '1.1rem', marginBottom: '0.75rem' },
  stages: {
    display: 'flex',
    gap: '1rem',
    flexWrap: 'wrap',
  },
  stage: {
    background: 'var(--bg-elevated)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    padding: '0.75rem 1.25rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  stageLabel: { color: 'var(--text-muted)' },
  stageCount: { fontFamily: 'var(--font-mono)', fontWeight: 600 },
  actions: { display: 'flex', gap: '0.75rem', flexWrap: 'wrap' },
  primaryBtn: {
    display: 'inline-block',
    background: 'var(--accent)',
    color: 'var(--bg-deep)',
    padding: '0.6rem 1.25rem',
    borderRadius: 'var(--radius)',
    fontWeight: 600,
  },
  secondaryBtn: {
    display: 'inline-block',
    background: 'var(--bg-card)',
    color: 'var(--accent)',
    border: '1px solid var(--border)',
    padding: '0.6rem 1.25rem',
    borderRadius: 'var(--radius)',
    fontWeight: 500,
  },
}
