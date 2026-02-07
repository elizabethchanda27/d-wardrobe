import { useState } from 'react'
import { getClothes, updateClothing } from '../storage'
import { useSyncState } from '../hooks/useSyncState'
import type { ClothingItem, ListingStatus } from '../types'

export default function Sell() {
  const [clothes, setClothes] = useSyncState(getClothes)
  const [lastStatusChange, setLastStatusChange] = useState<{ id: string; previousStatus: ListingStatus } | null>(null)
  const forSale = clothes.filter((c) => (c.listingStatus ?? 'available') === 'for_sale')
  const sold = clothes.filter((c) => c.listingStatus === 'sold')

  const handleStatusChange = (id: string, status: ListingStatus) => {
    const item = clothes.find((c) => c.id === id)
    const prev = (item?.listingStatus ?? 'available') as ListingStatus
    setLastStatusChange({ id, previousStatus: prev })
    updateClothing(id, { listingStatus: status })
    setClothes(getClothes())
  }

  const handleUndo = () => {
    if (!lastStatusChange) return
    updateClothing(lastStatusChange.id, { listingStatus: lastStatusChange.previousStatus })
    setClothes(getClothes())
    setLastStatusChange(null)
  }

  return (
    <div className="page sell-page">
      <div className="page-header">
        <h2 className="page-title">Sell</h2>
        <p className="page-desc">Don't want to have it anymore? Sell it here :3</p>
      </div>

      {lastStatusChange && (
        <div className="sell-actions">
          <button type="button" className="btn-secondary" onClick={handleUndo}>Undo</button>
        </div>
      )}

      <section className="sell-section">
        <h3 className="section-title">For sale</h3>
        {forSale.length === 0 ? (
          <p className="empty-state">No items for sale.</p>
        ) : (
          <div className="sell-grid">
            {forSale.map((item) => (
              <SellCard
                key={item.id}
                item={item}
                onMarkSold={() => handleStatusChange(item.id, 'sold')}
                onMarkAvailable={() => handleStatusChange(item.id, 'available')}
              />
            ))}
          </div>
        )}
      </section>

      <section className="sell-section">
        <h3 className="section-title">Sold</h3>
        {sold.length === 0 ? (
          <p className="empty-state">No sold items yet.</p>
        ) : (
          <div className="sell-grid">
            {sold.map((item) => (
              <SellCard
                key={item.id}
                item={item}
                sold
                onMarkAvailable={() => handleStatusChange(item.id, 'available')}
                onMarkForSale={() => handleStatusChange(item.id, 'for_sale')}
              />
            ))}
          </div>
        )}
      </section>

      <style>{`
        .sell-page .page-title { font-family: var(--font-display); font-weight: 600; margin: 0 0 0.25rem 0; }
        .sell-page .page-desc { color: var(--text-muted); font-size: 0.95rem; margin: 0 0 1rem 0; }
        .sell-actions { margin-bottom: 1rem; }
        .btn-secondary { padding: 0.5rem 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: transparent; color: var(--text); }
        .sell-section { margin-bottom: 2rem; }
        .section-title { font-size: 1rem; font-weight: 600; margin: 0 0 1rem 0; color: var(--accent); }
        .sell-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 1rem; }
        .empty-state { color: var(--text-muted); padding: 1rem 0; }
        .sell-card { position: relative; }
        .sell-card img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: var(--radius-sm); }
        .sell-card.sold img { opacity: 0.7; }
        .sell-card-actions { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.5rem; }
        .sell-card-actions button { padding: 0.3rem 0.6rem; font-size: 0.75rem; border-radius: 6px; border: none; background: var(--surface); color: var(--text); }
        .sell-card-actions button.primary { background: var(--accent); color: var(--bg); }
        .sell-card-meta { font-size: 0.8rem; color: var(--text-muted); display: block; margin-top: 0.35rem; }
      `}</style>
    </div>
  )
}

function SellCard({
  item,
  sold,
  onMarkSold,
  onMarkAvailable,
  onMarkForSale,
}: {
  item: ClothingItem
  sold?: boolean
  onMarkSold?: () => void
  onMarkAvailable?: () => void
  onMarkForSale?: () => void
}) {
  const [showActions, setShowActions] = useState(false)
  return (
    <div className={`sell-card card ${sold ? 'sold' : ''}`}>
      <div onClick={() => setShowActions(!showActions)}>
        <img src={item.imageData} alt="" />
        <span className="sell-card-meta">{item.category}{item.note ? ` · ${item.note}` : ''}</span>
      </div>
      {showActions && (
        <div className="sell-card-actions">
          {!sold && onMarkSold && <button type="button" className="primary" onClick={onMarkSold}>Mark sold</button>}
          {onMarkAvailable && <button type="button" onClick={onMarkAvailable}>Back to closet</button>}
          {sold && onMarkForSale && <button type="button" onClick={onMarkForSale}>For sale again</button>}
        </div>
      )}
    </div>
  )
}
