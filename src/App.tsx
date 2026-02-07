import { useState, useEffect } from 'react'
import { Routes, Route } from 'react-router-dom'
import Closet from './pages/Closet'
import Favorites from './pages/Favorites'
import People from './pages/People'
import MixMatch from './pages/MixMatch'
import Photobooth from './pages/Photobooth'
import Gallery from './pages/Gallery'
import Sell from './pages/Sell'
import Wishlist from './pages/Wishlist'
import Weather from './pages/Weather'
import Layout from './components/Layout'
import Welcome, { hasSeenWelcome } from './components/Welcome'

function App() {
  const [showWelcome, setShowWelcome] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setShowWelcome(!hasSeenWelcome())
    setMounted(true)
  }, [])

  return (
    <>
      {mounted && showWelcome && (
        <Welcome onEnter={() => setShowWelcome(false)} />
      )}
      <div className={mounted && !showWelcome ? 'app-visible' : 'app-hidden'}>
        <Layout>
          <Routes>
            <Route path="/" element={<Closet />} />
            <Route path="/favorites" element={<Favorites />} />
            <Route path="/people" element={<People />} />
            <Route path="/mix-match" element={<MixMatch />} />
            <Route path="/sell" element={<Sell />} />
            <Route path="/wishlist" element={<Wishlist />} />
            <Route path="/photobooth" element={<Photobooth />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/weather" element={<Weather />} />
          </Routes>
        </Layout>
      </div>
      <style>{`
        .app-hidden { opacity: 0; }
        .app-visible { animation: app-fade-in 0.5s ease forwards; }
        @keyframes app-fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
    </>
  )
}

export default App
