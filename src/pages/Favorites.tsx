import { useState } from 'react'
import { getClothes, getWishlist, getPeople, updateClothing, updateWishlistItem } from '../storage'
import { useSyncState } from '../hooks/useSyncState'
import type { ClothingItem, WishlistItem } from '../types'

export default function Favorites() {
  const [clothes, setClothes] = useSyncState(getClothes)
  const [wishlist, setWishlist] = useSyncState(getWishlist)
  const people = useSyncState(getPeople)[0]
  const [lastUnhearted, setLastUnhearted] = useState<{ type: 'clothing' | 'wishlist'; id: string } | null>(null)

  const favoritedClothes = clothes.filter((c) => c.isFavorite)
  const favoritedWishlist = wishlist.filter((w) => w.isFavorite)

  const handleUnheartClothing = (id: string) => {
    setLastUnhearted({ type: 'clothing', id })
    updateClothing(id, { isFavorite: false })
    setClothes(getClothes())
  }

  const handleUnheartWishlist = (id: string) => {
    setLastUnhearted({ type: 'wishlist', id })
    updateWishlistItem(id, { isFavorite: false })
    setWishlist(getWishlist())
  }

  const handleUndo = () => {
    if (!lastUnhearted) return
    if (lastUnhearted.type === 'clothing') {
      updateClothing(lastUnhearted.id, { isFavorite: true })
      setClothes(getClothes())
    } else {
      updateWishlistItem(lastUnhearted.id, { isFavorite: true })
      setWishlist(getWishlist())
    }
    setLastUnhearted(null)
  }

  const personName = (personId: string) => people.find((p) => p.id === personId)?.name ?? 'Someone'

  const hasAny = favoritedClothes.length > 0 || favoritedWishlist.length > 0

  return (
    <div className="page favorites-page">
      <div className="page-header">
        <h2 className="page-title">Favorites</h2>
        <p className="page-desc">All your hearted pieces in one place.</p>
      </div>

      {lastUnhearted && (
        <div className="favorites-actions">
          <button type="button" className="btn-secondary" onClick={handleUndo}>Undo remove from favorites</button>
        </div>
      )}

      {!hasAny && (
        <p className="empty-state">No hearted items yet. Open My Closet, Wishlist, or People and tap ♥ on items to add them here.</p>
      )}

      {favoritedClothes.length > 0 && (
        <section className="favorites-section">
          <h3 className="favorites-section-title">From closet & people</h3>
          <div className="favorites-grid">
            {favoritedClothes.map((item: ClothingItem) => (
              <div key={item.id} className="favorite-item-card card">
                <div className="favorite-item-image">
                  <img src={item.imageData} alt="" />
                  <button type="button" className="favorite-item-unheart active" onClick={() => handleUnheartClothing(item.id)} aria-label="Remove from favorites">♥</button>
                </div>
                <div className="favorite-item-meta">
                  <span className="favorite-item-cat">{item.category}</span>
                  {item.personId && <span className="favorite-item-person">({personName(item.personId)})</span>}
                  {(item.whereFrom || item.price) && <span className="favorite-item-detail">{[item.whereFrom, item.price].filter(Boolean).join(' · ')}</span>}
                  {item.note && <span className="favorite-item-note">{item.note}</span>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {favoritedWishlist.length > 0 && (
        <section className="favorites-section">
          <h3 className="favorites-section-title">From wishlist</h3>
          <div className="favorites-grid">
            {favoritedWishlist.map((item: WishlistItem) => (
              <div key={item.id} className="favorite-item-card card">
                <div className="favorite-item-image">
                  {item.imageData ? <img src={item.imageData} alt="" /> : <div className="favorite-item-placeholder">No image</div>}
                  <button type="button" className="favorite-item-unheart active" onClick={() => handleUnheartWishlist(item.id)} aria-label="Remove from favorites">♥</button>
                </div>
                <div className="favorite-item-meta">
                  <span className="favorite-item-name">{item.name}</span>
                  {(item.whereFrom || item.price) && <span className="favorite-item-detail">{[item.whereFrom, item.price].filter(Boolean).join(' · ')}</span>}
                  {item.sizes && <span className="favorite-item-sizes">Size: {item.sizes}</span>}
                  {item.link && <a href={item.link} target="_blank" rel="noopener noreferrer" className="favorite-item-link">Link</a>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <style>{`
        .favorites-page .page-title { font-family: var(--font-display); font-weight: 600; margin: 0 0 0.25rem 0; }
        .favorites-page .page-desc { color: var(--text-muted); font-size: 0.95rem; margin: 0 0 1.5rem 0; }
        .empty-state { color: var(--text-muted); padding: 2rem; text-align: center; }
        .favorites-section { margin-bottom: 2rem; }
        .favorites-section-title { font-size: 1rem; font-weight: 600; margin: 0 0 0.75rem 0; color: var(--accent); }
        .favorites-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 1rem; }
        .favorite-item-card { padding: 0; overflow: hidden; }
        .favorite-item-image { position: relative; aspect-ratio: 1; background: var(--surface); }
        .favorite-item-image img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .favorite-item-placeholder { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; color: var(--text-muted); font-size: 0.9rem; }
        .favorites-actions { margin-bottom: 1rem; }
        .btn-secondary { padding: 0.5rem 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: transparent; color: var(--text); }
        .favorite-item-unheart { position: absolute; top: 0.4rem; right: 0.4rem; width: 28px; height: 28px; border-radius: 50%; border: none; background: var(--accent); color: #fff; font-size: 1rem; line-height: 1; cursor: pointer; display: flex; align-items: center; justify-content: center; padding: 0; }
        .favorite-item-meta { padding: 0.5rem 0.75rem; font-size: 0.85rem; }
        .favorite-item-cat { font-weight: 600; color: var(--accent); }
        .favorite-item-person { color: var(--text-muted); font-weight: normal; }
        .favorite-item-name { font-weight: 600; }
        .favorite-item-detail { display: block; color: var(--text-muted); font-size: 0.8rem; }
        .favorite-item-note { display: block; color: var(--text-muted); font-size: 0.8rem; }
        .favorite-item-sizes { display: block; font-size: 0.8rem; color: var(--text-muted); }
        .favorite-item-link { font-size: 0.8rem; color: var(--accent); }
      `}</style>
    </div>
  )
}
