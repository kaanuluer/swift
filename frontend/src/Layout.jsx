import { NavLink } from 'react-router-dom'

const nav = [
  { to: '/', label: 'Dashboard' },
  { to: '/ingest', label: 'Send Transaction' },
  { to: '/events', label: 'Events' },
  { to: '/suspicious', label: 'Suspicious' },
  { to: '/cases', label: 'Cases' },
]

export default function Layout({ children }) {
  return (
    <div style={styles.wrapper}>
      <header style={styles.header}>
        <div style={styles.logo}>
          <span style={styles.logoIcon}>◇</span>
          SWIFT Monitoring
        </div>
        <nav style={styles.nav}>
          {nav.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              style={({ isActive }) => ({
                ...styles.navLink,
                ...(isActive ? styles.navLinkActive : {}),
              })}
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main style={styles.main}>{children}</main>
    </div>
  )
}

const styles = {
  wrapper: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
  },
  header: {
    background: 'var(--bg-card)',
    borderBottom: '1px solid var(--border)',
    padding: '0.75rem 1.5rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '1rem',
  },
  logo: {
    fontSize: '1.25rem',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  logoIcon: {
    color: 'var(--accent)',
    fontSize: '1.1rem',
  },
  nav: {
    display: 'flex',
    gap: '0.25rem',
  },
  navLink: {
    padding: '0.5rem 0.75rem',
    borderRadius: 'var(--radius)',
    color: 'var(--text-muted)',
    fontWeight: 500,
  },
  navLinkActive: {
    color: 'var(--accent)',
    background: 'rgba(0, 212, 170, 0.1)',
  },
  main: {
    flex: 1,
    padding: '1.5rem',
    maxWidth: 1400,
    margin: '0 auto',
    width: '100%',
  },
}
