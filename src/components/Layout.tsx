import { NavLink } from 'react-router-dom'
import ThemePicker from './ThemePicker'

const nav = [
  { to: '/', label: 'Closet' },
  { to: '/weather', label: 'Weather' },
  { to: '/sell', label: 'Sell' },
  { to: '/wishlist', label: 'Wishlist' },
  { to: '/favorites', label: 'Favorites' },
  { to: '/people', label: 'People' },
  { to: '/mix-match', label: 'Mix & Match' },
  { to: '/photobooth', label: 'Photobooth' },
]

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="layout">
      <header className="header">
        <div className="header-left">
          <h1 className="logo">
            <span className="logo-accent">D</span>-Wardrobe
          </h1>
          <nav className="nav">
            {nav.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="header-right">
          <ThemePicker />
        </div>
      </header>
      <main className="main">{children}</main>
      <style>{`
        .layout { min-height: 100vh; display: flex; flex-direction: column; }
        .header {
          background: var(--header-bg, var(--bg-elevated));
          border-bottom: 1px solid var(--header-border, var(--border));
          padding: 1rem 1.5rem;
          position: sticky; top: 0; z-index: 10;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 1rem;
        }
        .header-left { flex: 1; min-width: 0; }
        .header-right { flex-shrink: 0; margin-left: auto; }
        .logo {
          font-family: var(--font-display);
          font-size: 1.5rem;
          font-weight: 600;
          margin: 0 0 0.75rem 0;
          letter-spacing: 0.02em;
          color: var(--header-text, var(--text));
        }
        .logo-accent { color: var(--header-text-active, var(--accent)); }
        .nav { display: flex; flex-wrap: wrap; gap: 0.5rem; }
        .nav-link {
          padding: 0.4rem 0.75rem;
          border-radius: var(--radius-sm);
          color: var(--header-text-muted, var(--text-muted));
          font-size: 0.9rem;
          font-weight: 500;
          transition: color 0.2s, background 0.2s;
        }
        .nav-link:hover { color: var(--header-text-active, var(--text)); background: var(--accent-soft); }
        .nav-link.active { color: var(--header-text-active, var(--accent)); background: var(--accent-soft); }
        .main { flex: 1; padding: 1.5rem; max-width: 1200px; margin: 0 auto; width: 100%; }
      `}</style>
    </div>
  )
}
