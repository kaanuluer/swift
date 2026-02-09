const BASE = ''

export async function getStats() {
  const r = await fetch(`${BASE}/api/stats`)
  if (!r.ok) throw new Error('Stats failed')
  return r.json()
}

export async function getEvents(stage) {
  const q = stage ? `?stage=${stage}` : ''
  const r = await fetch(`${BASE}/api/events${q}`)
  if (!r.ok) throw new Error('Events failed')
  return r.json()
}

export async function getSuspicious() {
  const r = await fetch(`${BASE}/api/suspicious`)
  if (!r.ok) throw new Error('Suspicious failed')
  return r.json()
}

export async function getCases(status) {
  const q = status ? `?status=${status}` : ''
  const r = await fetch(`${BASE}/api/cases${q}`)
  if (!r.ok) throw new Error('Cases failed')
  return r.json()
}

export async function getCase(caseId) {
  const r = await fetch(`${BASE}/api/cases/${caseId}`)
  if (!r.ok) throw new Error('Case failed')
  return r.json()
}

export async function approveCase(caseId, decidedBy, comment) {
  const r = await fetch(`${BASE}/api/cases/${caseId}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decidedBy, comment }),
  })
  if (!r.ok) throw new Error('Approve failed')
  return r.json()
}

export async function rejectCase(caseId, decidedBy, comment) {
  const r = await fetch(`${BASE}/api/cases/${caseId}/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decidedBy, comment }),
  })
  if (!r.ok) throw new Error('Reject failed')
  return r.json()
}

export async function ingest(payload) {
  const r = await fetch(`${BASE}/api/ingest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(err.detail || 'Ingest failed')
  }
  return r.json()
}
