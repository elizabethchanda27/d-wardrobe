import { useState } from 'react'
import { getClothes, getOutfits, addOutfit, removeOutfit } from '../storage'
import { useSyncState } from '../hooks/useSyncState'
import { CLOSET_CATEGORIES, type ClosetCategory } from '../types'
import type { ClothingItem } from '../types'
import type { Outfit } from '../types'

const OUTFIT_ORDER: ClosetCategory[] = [
  'Tops',
  'Dresses & Jumpsuits',
  'Outerwear',
  'Bottoms',
  'Shoes',
  'Accessories',
  'Active & Lounge',
  'Sleep & Under',
]

const FULL_OUTFIT_REQUIRED: ClosetCategory[] = ['Tops', 'Bottoms', 'Shoes']
const FULL_OUTFIT_OPTIONAL: ClosetCategory[] = ['Outerwear', 'Accessories', 'Active & Lounge', 'Sleep & Under']

function pickRandomOutfit(closet: ClothingItem[]): Set<string> {
  const available = closet.filter((c) => (c.listingStatus ?? 'available') !== 'sold')
  if (available.length === 0) return new Set()
  const byCategory = new Map<ClosetCategory, ClothingItem[]>()
  for (const item of available) {
    const list = byCategory.get(item.category) ?? []
    list.push(item)
    byCategory.set(item.category, list)
  }
  const ids: string[] = []
  for (const cat of FULL_OUTFIT_REQUIRED) {
    const list = byCategory.get(cat)
    if (list?.length) {
      const pick = list[Math.floor(Math.random() * list.length)]
      ids.push(pick.id)
    }
  }
  const hasTop = ids.some((id) => {
    const item = available.find((c) => c.id === id)
    return item && (item.category === 'Tops' || item.category === 'Dresses & Jumpsuits')
  })
  if (!hasTop && byCategory.get('Dresses & Jumpsuits')?.length) {
    const list = byCategory.get('Dresses & Jumpsuits')!
    const pick = list[Math.floor(Math.random() * list.length)]
    ids.push(pick.id)
  }
  for (const cat of FULL_OUTFIT_OPTIONAL) {
    const list = byCategory.get(cat)
    if (list?.length && !ids.some((id) => available.find((c) => c.id === id)?.category === cat)) {
      const pick = list[Math.floor(Math.random() * list.length)]
      ids.push(pick.id)
    }
  }
  return new Set(ids)
}

export default function MixMatch() {
  const [clothes] = useSyncState(getClothes)
  const [outfits, setOutfits] = useSyncState(getOutfits)
  const [filter, setFilter] = useState<ClosetCategory | 'All'>('All')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [outfitName, setOutfitName] = useState('')
  const [showSave, setShowSave] = useState(false)
  const [viewMode, setViewMode] = useState<'list' | 'outfit'>('outfit')
  const [lastRemovedOutfit, setLastRemovedOutfit] = useState<Outfit | null>(null)

  const mainCloset = clothes.filter((c) => !c.personId)
  const filtered = filter === 'All'
    ? mainCloset
    : mainCloset.filter((c) => c.category === filter)

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleRandom = () => {
    setSelectedIds(pickRandomOutfit(mainCloset))
  }

  const handleSaveOutfit = () => {
    if (selectedIds.size === 0) return
    addOutfit({
      name: outfitName || undefined,
      itemIds: Array.from(selectedIds),
      date: new Date().toISOString().slice(0, 10),
    })
    setOutfits(getOutfits())
    setOutfitName('')
    setSelectedIds(new Set())
    setShowSave(false)
  }

  const selectedItems = mainCloset.filter((c) => selectedIds.has(c.id))
  const selectedSorted = [...selectedItems].sort(
    (a, b) => OUTFIT_ORDER.indexOf(a.category) - OUTFIT_ORDER.indexOf(b.category)
  )

  return (
    <div className="page mixmatch-page">
      <div className="page-header">
        <h2 className="page-title">Mix & Match</h2>
        <p className="page-desc">Build looks from your closet — mix and match pieces or hit Random for a head-to-toe suggestion.</p>
      </div>

      <div className="mixmatch-layout">
        <section className="picker-section">
          <div className="filter-pills">
            <button type="button" className={`pill ${filter === 'All' ? 'active' : ''}`} onClick={() => setFilter('All')}>All</button>
            {CLOSET_CATEGORIES.map((c) => (
              <button key={c} type="button" className={`pill ${filter === c ? 'active' : ''}`} onClick={() => setFilter(c)}>{c}</button>
            ))}
          </div>
          <div className="picker-grid">
            {filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`picker-item ${selectedIds.has(item.id) ? 'selected' : ''}`}
                onClick={() => toggle(item.id)}
              >
                <img src={item.imageData} alt="" />
                <span className="picker-cat">{item.category}</span>
              </button>
            ))}
          </div>
          {mainCloset.length === 0 && (
            <p className="empty-state">Add items in Closet first (main closet only).</p>
          )}
        </section>

        <section className="outfit-section card">
          <div className="outfit-section-header">
            <h3>Today&apos;s pick</h3>
            <div className="outfit-section-header-actions">
              <div className="view-toggle">
                <button type="button" className={viewMode === 'outfit' ? 'active' : ''} onClick={() => setViewMode('outfit')}>As outfit</button>
                <button type="button" className={viewMode === 'list' ? 'active' : ''} onClick={() => setViewMode('list')}>List</button>
              </div>
              <button type="button" className="btn-random" onClick={handleRandom} title="Pick a random outfit">
                Random outfit
              </button>
            </div>
          </div>
          {selectedItems.length === 0 ? (
            <p className="empty-inline">Select items from the left or hit &quot;Random outfit&quot;.</p>
          ) : (
            <>
              {viewMode === 'outfit' ? (
                <div className="outfit-lay">
                  {selectedSorted.map((item, i) => (
                    <div key={item.id} className={`outfit-cutout outfit-cutout-${i}`} data-category={item.category}>
                      <div className="outfit-cutout-inner">
                        <img src={item.imageData} alt="" />
                      </div>
                      <span className="outfit-cutout-label">{item.category}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="outfit-preview">
                  {selectedItems.map((item) => (
                    <div key={item.id} className="outfit-item">
                      <img src={item.imageData} alt="" />
                      <span>{item.category}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {selectedIds.size > 0 && (
            <button type="button" className="btn-primary" onClick={() => setShowSave(true)}>
              Save this outfit
            </button>
          )}
        </section>
      </div>

      {showSave && (
        <div className="modal-overlay" onClick={() => setShowSave(false)}>
          <div className="modal card" onClick={(e) => e.stopPropagation()}>
            <h3>Save outfit</h3>
            <label className="field">
              <span>Name (optional)</span>
              <input
                type="text"
                value={outfitName}
                onChange={(e) => setOutfitName(e.target.value)}
                placeholder="e.g. Friday casual"
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setShowSave(false)}>Cancel</button>
              <button type="button" className="btn-primary" onClick={handleSaveOutfit}>Save</button>
            </div>
          </div>
        </div>
      )}

      <section className="saved-outfits saved-outfits-fixed">
        <div className="saved-outfits-header">
          <h3>Saved outfits</h3>
          {lastRemovedOutfit && (
            <button type="button" className="btn-secondary btn-undo" onClick={() => { addOutfit({ name: lastRemovedOutfit.name, itemIds: lastRemovedOutfit.itemIds, date: lastRemovedOutfit.date }); setOutfits(getOutfits()); setLastRemovedOutfit(null); }}>Undo remove</button>
          )}
        </div>
        {outfits.length === 0 ? (
          <p className="empty-state">No saved outfits yet.</p>
        ) : (
          <div className="outfits-list">
            {outfits.map((outfit) => {
              const items = outfit.itemIds
                .map((id) => clothes.find((c) => c.id === id))
                .filter(Boolean) as typeof clothes
              return (
                <div key={outfit.id} className="saved-outfit card">
                  <div className="saved-outfit-images">
                    {items.map((item) => (
                      <div key={item.id} className="saved-outfit-img">
                        <img src={item.imageData} alt="" />
                      </div>
                    ))}
                  </div>
                  <div className="saved-outfit-meta">
                    <span>{outfit.name || 'Unnamed'}</span>
                    {outfit.date && <span className="date">{outfit.date}</span>}
                  </div>
                  <button type="button" className="btn-ghost danger" onClick={() => { setLastRemovedOutfit(outfit); removeOutfit(outfit.id); setOutfits(getOutfits()); }}>Remove</button>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <style>{`
        .mixmatch-page .page-title { font-family: var(--font-display); font-weight: 600; margin: 0 0 0.25rem 0; }
        .mixmatch-page .page-desc { color: var(--text-muted); font-size: 0.95rem; margin: 0 0 1.5rem 0; }
        .mixmatch-layout { display: grid; grid-template-columns: 1fr 280px; gap: 1.5rem; margin-bottom: 2rem; }
        @media (max-width: 768px) { .mixmatch-layout { grid-template-columns: 1fr; } }
        .picker-section .filter-pills { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 1rem; }
        .pill { padding: 0.4rem 0.85rem; border-radius: 999px; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-muted); font-size: 0.85rem; }
        .pill:hover, .pill.active { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
        .picker-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 0.75rem; }
        .picker-item { position: relative; aspect-ratio: 1; border-radius: var(--radius-sm); overflow: hidden; border: 2px solid transparent; background: var(--surface); padding: 0; cursor: pointer; transition: border-color 0.2s; }
        .picker-item:hover, .picker-item.selected { border-color: var(--accent); }
        .picker-item img { width: 100%; height: 100%; object-fit: cover; }
        .picker-cat { position: absolute; bottom: 0; left: 0; right: 0; padding: 0.2rem 0.35rem; font-size: 0.65rem; background: rgba(0,0,0,0.6); color: var(--text); }
        .outfit-section { height: 420px; overflow-y: auto; display: flex; flex-direction: column; flex-shrink: 0; }
        .outfit-section h3 { margin: 0; font-size: 1rem; }
        .outfit-section-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.75rem; flex-shrink: 0; }
        .outfit-section-header-actions { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
        .btn-random { padding: 0.35rem 0.7rem; font-size: 0.85rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface); color: var(--text); }
        .btn-random:hover { border-color: var(--accent); color: var(--accent); }
        .view-toggle { display: flex; gap: 0.25rem; }
        .view-toggle button { padding: 0.3rem 0.6rem; font-size: 0.8rem; border-radius: 6px; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-muted); }
        .view-toggle button.active { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
        .outfit-lay {
          display: flex; flex-direction: column; align-items: center; gap: 0.5rem;
          padding: 1rem 0; min-height: 200px;
          background: linear-gradient(180deg, var(--surface) 0%, var(--bg-elevated) 100%);
          border-radius: var(--radius);
        }
        .outfit-cutout {
          display: flex; flex-direction: column; align-items: center;
          filter: drop-shadow(0 4px 12px rgba(0,0,0,0.35));
        }
        .outfit-cutout-inner {
          border-radius: var(--radius-sm); overflow: hidden;
          border: 2px solid var(--border);
          background: var(--bg);
        }
        .outfit-cutout-inner img { display: block; object-fit: cover; width: 100%; height: 100%; }
        .outfit-cutout .outfit-cutout-inner { width: 100px; height: 100px; }
        .outfit-cutout-0 .outfit-cutout-inner { width: 140px; height: 140px; }
        .outfit-cutout-1 .outfit-cutout-inner { width: 130px; height: 130px; transform: rotate(-2deg); }
        .outfit-cutout-2 .outfit-cutout-inner { width: 120px; height: 120px; transform: rotate(1deg); }
        .outfit-cutout-3 .outfit-cutout-inner { width: 110px; height: 110px; transform: rotate(-1deg); }
        .outfit-cutout-4 .outfit-cutout-inner { width: 100px; height: 100px; }
        .outfit-cutout-5 .outfit-cutout-inner { width: 90px; height: 90px; transform: rotate(2deg); }
        .outfit-cutout-6 .outfit-cutout-inner { width: 85px; height: 85px; }
        .outfit-cutout-7 .outfit-cutout-inner { width: 80px; height: 80px; transform: rotate(-1deg); }
        .outfit-cutout-label { font-size: 0.7rem; color: var(--text-muted); margin-top: 0.25rem; }
        .outfit-preview { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 1rem; min-height: 80px; }
        .outfit-item { width: 64px; text-align: center; }
        .outfit-item img { width: 64px; height: 64px; object-fit: cover; border-radius: var(--radius-sm); }
        .outfit-item span { font-size: 0.7rem; color: var(--text-muted); }
        .empty-inline { color: var(--text-muted); font-size: 0.9rem; }
        .btn-primary { padding: 0.5rem 1rem; border-radius: var(--radius-sm); background: var(--accent); color: var(--bg); border: none; font-weight: 500; }
        .saved-outfits-fixed { margin-top: 1.5rem; }
        .saved-outfits-header { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin-bottom: 1rem; }
        .saved-outfits-header h3 { margin: 0; font-size: 1rem; }
        .saved-outfits .btn-secondary { padding: 0.4rem 0.75rem; font-size: 0.85rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: transparent; color: var(--text); }
        .saved-outfits h3 { font-size: 1rem; margin: 0 0 1rem 0; }
        .outfits-list { display: flex; flex-wrap: wrap; gap: 1rem; }
        .saved-outfit { flex: 1; min-width: 200px; max-width: 360px; }
        .saved-outfit-images { display: flex; gap: 0.5rem; margin-bottom: 0.5rem; flex-wrap: wrap; }
        .saved-outfit-img { width: 56px; height: 56px; border-radius: var(--radius-sm); overflow: hidden; }
        .saved-outfit-img img { width: 100%; height: 100%; object-fit: cover; }
        .saved-outfit-meta { font-size: 0.9rem; }
        .saved-outfit-meta .date { color: var(--text-muted); margin-left: 0.5rem; }
        .btn-ghost { padding: 0.35rem 0.75rem; font-size: 0.85rem; background: transparent; color: var(--text-muted); border: none; margin-top: 0.5rem; }
        .btn-ghost.danger { color: #e08888; }
        .empty-state { color: var(--text-muted); padding: 1rem 0; }
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 20; padding: 1rem; }
        .modal { max-width: 400px; width: 100%; }
        .modal h3 { margin: 0 0 1rem 0; font-size: 1.1rem; }
        .field { display: block; margin-bottom: 1rem; }
        .field span { display: block; font-size: 0.85rem; color: var(--text-muted); margin-bottom: 0.35rem; }
        .field input { width: 100%; padding: 0.5rem 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text); }
        .modal-actions { display: flex; gap: 0.75rem; justify-content: flex-end; margin-top: 1.25rem; }
        .btn-secondary { padding: 0.5rem 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: transparent; color: var(--text); }
      `}</style>
    </div>
  )
}
