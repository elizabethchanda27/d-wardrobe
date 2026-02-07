import { useState } from 'react'

const WELCOME_KEY = 'd-wardrobe-welcome-seen'

export function hasSeenWelcome(): boolean {
  try {
    return localStorage.getItem(WELCOME_KEY) === 'true'
  } catch {
    return false
  }
}

export function setWelcomeSeen(): void {
  try {
    localStorage.setItem(WELCOME_KEY, 'true')
  } catch {}
}

interface WelcomeProps {
  onEnter: () => void
}

export default function Welcome({ onEnter }: WelcomeProps) {
  const [leaving, setLeaving] = useState(false)

  const handleEnter = () => {
    setLeaving(true)
    setWelcomeSeen()
    setTimeout(() => onEnter(), 400)
  }

  return (
    <div
      className={`welcome-screen ${leaving ? 'welcome-leaving' : ''}`}
      role="presentation"
    >
      <div className="welcome-content">
        <h1 className="welcome-title">
          <span className="welcome-accent">D</span>-Wardrobe
        </h1>
        <p className="welcome-subtitle">Your closet organized by the one and only ;)</p>
        <button
          type="button"
          className="welcome-btn"
          onClick={handleEnter}
          aria-label="Enter app"
        >
          Enter
        </button>
      </div>
      <style>{`
        .welcome-screen {
          position: fixed;
          inset: 0;
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(
            -45deg,
            var(--bg),
            var(--surface),
            var(--accent-soft),
            var(--surface),
            var(--bg)
          );
          background-size: 400% 400%;
          animation: welcome-bg 10s ease-in-out infinite;
          transition: opacity 0.4s ease, visibility 0.4s ease;
        }
        @keyframes welcome-bg {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        .welcome-screen.welcome-leaving {
          opacity: 0;
          visibility: hidden;
        }
        .welcome-content {
          text-align: center;
          padding: 2rem;
          animation: welcome-in 0.6s ease;
        }
        @keyframes welcome-in {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .welcome-title {
          font-family: var(--font-display);
          font-size: clamp(2rem, 8vw, 3rem);
          font-weight: 600;
          margin: 0 0 0.5rem 0;
          letter-spacing: 0.02em;
          color: var(--text);
        }
        .welcome-accent {
          color: var(--accent);
        }
        .welcome-subtitle {
          font-size: 1.15rem;
          color: var(--text-muted);
          margin: 0 0 2rem 0;
        }
        .welcome-btn {
          padding: 0.75rem 2rem;
          font-size: 1.1rem;
          font-weight: 600;
          border-radius: var(--radius);
          border: none;
          background: var(--accent);
          color: var(--bg);
          cursor: pointer;
          transition: transform 0.2s, box-shadow 0.2s;
        }
        .welcome-btn:hover {
          transform: scale(1.03);
          box-shadow: var(--accent-shadow);
        }
      `}</style>
    </div>
  )
}
