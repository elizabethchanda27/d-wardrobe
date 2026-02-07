import { useState, useEffect } from 'react'
import { THEMES, getStoredTheme, setStoredTheme, type ThemeId } from '../themes'

export default function ThemePicker() {
  const [theme, setTheme] = useState<ThemeId>(getStoredTheme())
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setTheme(getStoredTheme())
  }, [])

  const handleSelect = (id: ThemeId) => {
    setStoredTheme(id)
    setTheme(id)
    setOpen(false)
  }

  return (
    <div className="theme-picker-wrap">
      <button
        type="button"
        className="theme-picker-trigger"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="Choose theme"
      >
        <span className="theme-picker-label">Theme</span>
        <span
          className="theme-picker-swatch"
          style={{ background: THEMES.find((t) => t.id === theme)?.swatch ?? '#ff7aa2' }}
        />
      </button>
      {open && (
        <>
          <div className="theme-picker-backdrop" onClick={() => setOpen(false)} aria-hidden />
          <div className="theme-picker-dropdown" role="listbox">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`theme-picker-option ${theme === t.id ? 'active' : ''}`}
                onClick={() => handleSelect(t.id)}
                role="option"
                aria-selected={theme === t.id}
              >
                <span className="theme-picker-option-swatch" style={{ background: t.swatch }} />
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <style>{`
        .theme-picker-wrap { position: relative; }
        .theme-picker-trigger {
          display: inline-flex; align-items: center; gap: 0.5rem;
          padding: 0.35rem 0.65rem; border-radius: var(--radius-sm);
          border: 1px solid var(--border); background: var(--bg-elevated);
          color: var(--text-muted); font-size: 0.85rem; font-weight: 500;
          cursor: pointer;
        }
        .theme-picker-trigger:hover { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
        .theme-picker-swatch {
          width: 18px; height: 18px; border-radius: 50%;
          border: 2px solid rgba(255,255,255,0.8); box-shadow: 0 1px 3px rgba(0,0,0,0.15);
        }
        .theme-picker-backdrop { position: fixed; inset: 0; z-index: 5; }
        .theme-picker-dropdown {
          position: absolute; top: 100%; right: 0; margin-top: 0.35rem;
          min-width: 120px; padding: 0.5rem;
          background: var(--bg-elevated); border: 1px solid var(--border);
          border-radius: var(--radius-sm); box-shadow: var(--shadow);
          z-index: 10; display: flex; flex-direction: column; gap: 0.25rem;
        }
        .theme-picker-option {
          display: flex; align-items: center; gap: 0.5rem;
          padding: 0.4rem 0.6rem; border: none; border-radius: 6px;
          background: transparent; color: var(--text); font-size: 0.9rem;
          text-align: left; cursor: pointer;
        }
        .theme-picker-option:hover { background: var(--accent-soft); color: var(--accent); }
        .theme-picker-option.active { background: var(--accent-soft); color: var(--accent); font-weight: 500; }
        .theme-picker-option-swatch { width: 16px; height: 16px; border-radius: 50%; flex-shrink: 0; border: 1px solid rgba(0,0,0,0.1); }
      `}</style>
    </div>
  )
}
