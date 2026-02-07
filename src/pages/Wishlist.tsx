import { useState, useRef } from 'react'
import { getWishlist, addWishlistItem, removeWishlistItem, updateWishlistItem } from '../storage'
import { useSyncState } from '../hooks/useSyncState'
import type { WishlistItem } from '../types'

export default function Wishlist() {
  const [items, setItems] = useSyncState(getWishlist)
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [link, setLink] = useState('')
  const [note, setNote] = useState('')
  const [whereFrom, setWhereFrom] = useState('')
  const [price, setPrice] = useState('')
  const [sizes, setSizes] = useState('')
  const [importantInfo, setImportantInfo] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pendingImage, setPendingImage] = useState<string | null>(null)
  const [lastRemoved, setLastRemoved] = useState<WishlistItem | null>(null)

  const handleAdd = () => {
    if (!name.trim()) return
    addWishlistItem({
      name: name.trim(),
      link: link.trim() || undefined,
      note: note.trim() || undefined,
      whereFrom: whereFrom.trim() || undefined,
      price: price.trim() || undefined,
      sizes: sizes.trim() || undefined,
      importantInfo: importantInfo.trim() || undefined,
      imageData: pendingImage ?? undefined,
    })
    setItems(getWishlist())
    setName('')
    setLink('')
    setNote('')
    setWhereFrom('')
    setPrice('')
    setSizes('')
    setImportantInfo('')
    setPendingImage(null)
    setShowForm(false)
  }

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => setPendingImage(reader.result as string)
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleRemove = (id: string) => {
    const item = items.find((w) => w.id === id)
    if (item) setLastRemoved(item)
    removeWishlistItem(id)
    setItems(getWishlist())
  }

  const handleUndo = () => {
    if (!lastRemoved) return
    addWishlistItem({
      name: lastRemoved.name,
      link: lastRemoved.link,
      note: lastRemoved.note,
      whereFrom: lastRemoved.whereFrom,
      price: lastRemoved.price,
      sizes: lastRemoved.sizes,
      importantInfo: lastRemoved.importantInfo,
      imageData: lastRemoved.imageData,
      isFavorite: lastRemoved.isFavorite,
    })
    setItems(getWishlist())
    setLastRemoved(null)
  }

  return (
    <div className="page wishlist-page">
      <div className="page-header">
        <h2 className="page-title">Wishlist</h2>
        <p className="page-desc">When you want to window shop, spend your payday check, or thinking about your loved ones.</p>
      </div>

      <div className="wishlist-actions wishlist-add-undo-row">
        <button type="button" className="btn-primary" onClick={() => setShowForm(true)}>
          + Add item
        </button>
        <button
          type="button"
          className="btn-secondary btn-undo"
          onClick={handleUndo}
          disabled={!lastRemoved}
          title={lastRemoved ? 'Restore last removed item' : 'Nothing to undo'}
        >
          Undo remove
        </button>
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal card" onClick={(e) => e.stopPropagation()}>
            <h3>Add to wishlist</h3>
            <label className="field field-required">
              <span>Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Navy blazer, White sneakers"
              />
            </label>
            <label className="field">
              <span>Link (optional)</span>
              <input
                type="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="Product or store URL"
              />
            </label>
            <label className="field">
              <span>Store or location (optional)</span>
              <input
                type="text"
                value={whereFrom}
                onChange={(e) => setWhereFrom(e.target.value)}
                placeholder="Store or location"
              />
            </label>
            <label className="field">
              <span>Price (optional)</span>
              <input
                type="text"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="e.g. £45, $20"
              />
            </label>
            <label className="field">
              <span>Sizes (optional)</span>
              <input
                type="text"
                value={sizes}
                onChange={(e) => setSizes(e.target.value)}
                placeholder="e.g. M, 10, 32x30"
              />
            </label>
            <label className="field">
              <span>Other details (e.g. fit, material, care) (optional)</span>
              <input
                type="text"
                value={importantInfo}
                onChange={(e) => setImportantInfo(e.target.value)}
                placeholder="Fit, material, care"
              />
            </label>
            <label className="field">
              <span>Notes (optional)</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Anything else…"
              />
            </label>
            <label className="field">
              <span>Image (optional)</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFile}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                className="btn-brown"
                style={{ backgroundColor: '#8c5b4a', color: '#fff', border: 'none', padding: '0.5rem 1rem', borderRadius: 'var(--radius-sm)', fontWeight: 500 }}
                onClick={() => fileInputRef.current?.click()}
              >
                {pendingImage ? 'Change image' : 'Choose image'}
              </button>
              {pendingImage && <img src={pendingImage} alt="" className="wishlist-preview-img" />}
            </label>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="button" className="btn-primary" onClick={handleAdd} disabled={!name.trim()}>Add</button>
            </div>
          </div>
        </div>
      )}

      <div className="wishlist-grid">
        {items.length === 0 ? (
          <p className="empty-state">Nothing in your wishlist yet. Add items you’re interested in buying.</p>
        ) : (
          items.map((item) => (
            <WishlistCard
              key={item.id}
              item={item}
              onRemove={() => handleRemove(item.id)}
              onToggleFavorite={() => {
                updateWishlistItem(item.id, { isFavorite: !item.isFavorite })
                setItems(getWishlist())
              }}
            />
          ))
        )}
      </div>

      <style>{`
        .wishlist-page .page-title { font-family: var(--font-display); font-weight: 600; margin: 0 0 0.25rem 0; }
        .wishlist-page .page-desc { color: var(--text-muted); font-size: 0.95rem; margin: 0 0 1rem 0; }
        .wishlist-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 1rem; }
        .empty-state { color: var(--text-muted); padding: 2rem; text-align: center; grid-column: 1 / -1; }
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 20; padding: 1rem; }
        .modal { max-width: 400px; width: 100%; }
        .modal h3 { margin: 0 0 1rem 0; font-size: 1.1rem; }
        .field { display: block; margin-bottom: 1rem; }
        .field span { display: block; font-size: 0.85rem; color: var(--text-muted); margin-bottom: 0.35rem; }
        .field input { width: 100%; padding: 0.5rem 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text); }
        .wishlist-preview-img { margin-top: 0.5rem; max-width: 120px; max-height: 120px; object-fit: cover; border-radius: var(--radius-sm); }
        .modal-actions { display: flex; gap: 0.75rem; justify-content: flex-end; margin-top: 1.25rem; }
        .btn-primary { padding: 0.5rem 1rem; border-radius: var(--radius-sm); background: var(--accent); color: var(--bg); border: none; font-weight: 500; }
        .btn-brown { padding: 0.5rem 1rem; border-radius: var(--radius-sm); background: var(--brown, #8c5b4a); color: #fff; border: none; font-weight: 500; }
        .btn-brown:hover { filter: brightness(1.1); }
        .btn-secondary { padding: 0.5rem 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: transparent; color: var(--text); }
        .wishlist-card { position: relative; }
        .wishlist-card-image { aspect-ratio: 1; background: var(--surface); border-radius: var(--radius-sm); overflow: hidden; }
        .wishlist-card-image img { width: 100%; height: 100%; object-fit: cover; }
        .wishlist-card-placeholder { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; color: var(--text-muted); font-size: 0.9rem; }
        .wishlist-card-body { padding: 0.5rem 0 0; }
        .wishlist-card-name { font-weight: 600; font-size: 0.95rem; }
        .wishlist-card-link { font-size: 0.85rem; color: var(--accent); word-break: break-all; }
        .wishlist-card-note { font-size: 0.85rem; color: var(--text-muted); margin-top: 0.2rem; }
        .wishlist-card-remove { position: absolute; top: 0.4rem; right: 0.4rem; width: 28px; height: 28px; border-radius: 50%; border: none; background: rgba(0,0,0,0.6); color: #fff; font-size: 1.1rem; line-height: 1; cursor: pointer; }
        .wishlist-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-bottom: 1.5rem; }
        .wishlist-add-undo-row { flex-wrap: nowrap; }
        .wishlist-add-undo-row .btn-undo:disabled { opacity: 0.6; cursor: not-allowed; color: var(--text-muted); }
        .wishlist-card-fav { position: absolute; top: 0.4rem; left: 0.4rem; width: 28px; height: 28px; border-radius: 50%; border: none; background: rgba(255,255,255,0.9); color: var(--text-muted); font-size: 1rem; line-height: 1; cursor: pointer; display: flex; align-items: center; justify-content: center; padding: 0; }
        .wishlist-card-fav.active { background: var(--accent); color: #fff; }
        .wishlist-card-detail { font-size: 0.8rem; color: var(--text-muted); }
        .wishlist-card-sizes { font-size: 0.8rem; color: var(--text-muted); margin-top: 0.2rem; }
        .wishlist-card-important { font-size: 0.8rem; color: var(--text); margin-top: 0.2rem; font-style: italic; }
      `}</style>
    </div>
  )
}

function WishlistCard({ item, onRemove, onToggleFavorite }: { item: WishlistItem; onRemove: () => void; onToggleFavorite: () => void }) {
  return (
    <div className="wishlist-card card">
      <div className="wishlist-card-image">
        {item.imageData ? (
          <img src={item.imageData} alt="" />
        ) : (
          <div className="wishlist-card-placeholder">No image</div>
        )}
      </div>
      <button type="button" className="wishlist-card-remove" onClick={onRemove} aria-label="Remove">×</button>
      <button type="button" className={`wishlist-card-fav ${item.isFavorite ? 'active' : ''}`} onClick={onToggleFavorite} aria-label={item.isFavorite ? 'Remove from favorites' : 'Add to favorites'}>♥</button>
      <div className="wishlist-card-body">
        <div className="wishlist-card-name">{item.name}</div>
        {(item.whereFrom || item.price) && <div className="wishlist-card-detail">{[item.whereFrom, item.price].filter(Boolean).join(' · ')}</div>}
        {item.sizes && <div className="wishlist-card-sizes">Size: {item.sizes}</div>}
        {item.importantInfo && <div className="wishlist-card-important">{item.importantInfo}</div>}
        {item.link && (
          <a href={item.link} target="_blank" rel="noopener noreferrer" className="wishlist-card-link">
            Link
          </a>
        )}
        {item.note && <div className="wishlist-card-note">{item.note}</div>}
      </div>
    </div>
  )
}
