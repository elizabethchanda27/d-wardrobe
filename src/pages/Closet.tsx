import { useState, useMemo } from 'react'
import { CLOSET_CATEGORIES, type ClosetCategory, type ClothingItem, type ListingStatus } from '../types'
import { getClothes, addClothing, removeClothing, updateClothing } from '../storage'
import { useSyncState } from '../hooks/useSyncState'
import CameraModal from '../components/CameraModal'
import { validateClosetForm, isClosetFormValid } from '../utils/validateClosetForm'

const STATUS_OPTIONS: { value: ListingStatus | 'All'; label: string }[] = [
  { value: 'All', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'for_sale', label: 'For sale' },
  { value: 'sold', label: 'Sold' },
]

export default function Closet() {
  const [clothes, setClothes] = useSyncState(getClothes)
  const [filter, setFilter] = useState<ClosetCategory | 'All'>('All')
  const [statusFilter, setStatusFilter] = useState<ListingStatus | 'All'>('All')
  const [adding, setAdding] = useState(false)
  const [category, setCategory] = useState<ClosetCategory>('Tops')
  const [name, setName] = useState('')
  const [showCameraModal, setShowCameraModal] = useState(false)
  const [lastRemoved, setLastRemoved] = useState<ClothingItem | null>(null)
  const [editingItem, setEditingItem] = useState<ClothingItem | null>(null)
  const [whereFrom, setWhereFrom] = useState('')
  const [price, setPrice] = useState('')
  const [sizes, setSizes] = useState('')
  const [importantInfo, setImportantInfo] = useState('')
  const [pendingImageData, setPendingImageData] = useState<string | null>(null)

  const mainCloset = clothes.filter((c) => !c.personId)
  const byCategory = filter === 'All'
    ? mainCloset
    : mainCloset.filter((c) => c.category === filter)
  const filtered = statusFilter === 'All'
    ? byCategory
    : byCategory.filter((c) => (c.listingStatus ?? 'available') === statusFilter)

  const resetAddForm = () => {
    setName('')
    setWhereFrom('')
    setPrice('')
    setSizes('')
    setImportantInfo('')
    setPendingImageData(null)
  }

  const addFormErrors = useMemo(
    () => validateClosetForm({ name, whereFrom, price, sizes }),
    [name, whereFrom, price, sizes]
  )
  const addFormValid = isClosetFormValid(addFormErrors)
  const requiredFilled = name.trim() && whereFrom.trim() && price.trim() && sizes.trim()
  const canAdd = requiredFilled && addFormValid

  const addWithImage = (imageData: string) => {
    addClothing({
      name: name.trim(),
      category,
      imageData,
      whereFrom: whereFrom.trim(),
      price: price.trim(),
      sizes: sizes.trim(),
      importantInfo: importantInfo.trim() || undefined,
    })
    setClothes(getClothes())
    resetAddForm()
    setAdding(false)
    setPendingImageData(null)
  }

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => {
      const imageData = reader.result as string
      if (canAdd) {
        addWithImage(imageData)
      } else {
        setPendingImageData(imageData)
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleRemove = (id: string) => {
    const item = clothes.find((c) => c.id === id)
    if (item) setLastRemoved(item)
    removeClothing(id)
    setClothes(getClothes())
  }

  const handleUndo = () => {
    if (!lastRemoved) return
    addClothing({
      name: lastRemoved.name,
      category: lastRemoved.category,
      imageData: lastRemoved.imageData,
      note: lastRemoved.note,
      listingStatus: lastRemoved.listingStatus,
      whereFrom: lastRemoved.whereFrom,
      price: lastRemoved.price,
      sizes: lastRemoved.sizes,
      importantInfo: lastRemoved.importantInfo,
      isFavorite: lastRemoved.isFavorite,
    })
    setClothes(getClothes())
    setLastRemoved(null)
  }

  const handleStatusChange = (id: string, status: ListingStatus) => {
    updateClothing(id, { listingStatus: status })
    setClothes(getClothes())
  }

  const closeAddModal = () => {
    setAdding(false)
    setShowCameraModal(false)
    resetAddForm()
  }

  const handleCameraCapture = (imageData: string) => {
    setShowCameraModal(false)
    if (canAdd) {
      addWithImage(imageData)
    } else {
      setPendingImageData(imageData)
    }
  }

  return (
    <div className="page closet-page">
      <div className="page-header">
        <h2 className="page-title">My Closet</h2>
        <p className="page-desc">Your wardrobe at a glance — add pieces by category and see each item as its own card.</p>
      </div>

      <div className="closet-controls">
        <div className="closet-controls-row closet-filters">
          <div className="filter-group">
            <span className="filter-label">Category</span>
            <div className="filter-pills">
              <button
                type="button"
                className={`pill ${filter === 'All' ? 'active' : ''}`}
                onClick={() => setFilter('All')}
              >
                All
              </button>
              {CLOSET_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`pill ${filter === cat ? 'active' : ''}`}
                  onClick={() => setFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <div className="filter-group">
            <span className="filter-label">Status</span>
            <div className="status-pills">
              {STATUS_OPTIONS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  className={`pill status-pill ${statusFilter === value ? 'active' : ''}`}
                  onClick={() => setStatusFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="closet-controls-row closet-actions">
          <div className="closet-add-undo-row">
            <button type="button" className="btn-primary" onClick={() => setAdding(true)}>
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
        </div>
      </div>

      <CameraModal
        open={showCameraModal}
        title="Take photo"
        onCapture={handleCameraCapture}
        onClose={() => setShowCameraModal(false)}
      />

      {editingItem && (
        <EditClothingModal
          item={editingItem}
          onSave={(patch) => {
            updateClothing(editingItem.id, patch)
            setClothes(getClothes())
            setEditingItem(null)
          }}
          onClose={() => setEditingItem(null)}
        />
      )}

      {adding && (
        <div className="modal-overlay" onClick={closeAddModal}>
          <div className="modal card" onClick={(e) => e.stopPropagation()}>
            <h3>Add to closet</h3>
            <label className={`field field-required ${addFormErrors.name ? 'field-error' : ''}`}>
              <span>Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Blue denim jacket"
                maxLength={200}
              />
              {addFormErrors.name && <span className="field-error-msg">{addFormErrors.name}</span>}
            </label>
            <label className="field field-required">
              <span>Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ClosetCategory)}
              >
                {CLOSET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="field field-required">
              <span>Photo</span>
              <span className="field-hint">Use &quot;Take photo&quot; or &quot;Choose image&quot; below.</span>
            </label>
            <label className={`field field-required ${addFormErrors.whereFrom ? 'field-error' : ''}`}>
              <span>Store or location</span>
              <input type="text" value={whereFrom} onChange={(e) => setWhereFrom(e.target.value)} placeholder="Store or location" maxLength={200} />
              {addFormErrors.whereFrom && <span className="field-error-msg">{addFormErrors.whereFrom}</span>}
            </label>
            <label className={`field field-required ${addFormErrors.price ? 'field-error' : ''}`}>
              <span>Price</span>
              <input type="text" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. £20" maxLength={50} />
              {addFormErrors.price && <span className="field-error-msg">{addFormErrors.price}</span>}
            </label>
            <label className={`field field-required ${addFormErrors.sizes ? 'field-error' : ''}`}>
              <span>Sizes</span>
              <input type="text" value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="e.g. M, 10" maxLength={100} />
              {addFormErrors.sizes && <span className="field-error-msg">{addFormErrors.sizes}</span>}
            </label>
            <label className="field">
              <span>Other details (e.g. fit, material, care)</span>
              <input type="text" value={importantInfo} onChange={(e) => setImportantInfo(e.target.value)} placeholder="Fit, material, care" />
            </label>
            {pendingImageData && (
              <div className="add-modal-pending-photo">
                <span className="add-modal-pending-label">Photo ready</span>
                <img src={pendingImageData} alt="Chosen" className="add-modal-pending-preview" />
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!canAdd}
                  onClick={() => addWithImage(pendingImageData!)}
                >
                  Add to closet
                </button>
              </div>
            )}
            <input
              id="closet-file-input"
              type="file"
              accept="image/*"
              onChange={handleFile}
              className="closet-file-input-hidden"
            />
            <div className="modal-actions modal-actions-split">
              <button type="button" className="btn-secondary" onClick={closeAddModal}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setShowCameraModal(true)}
              >
                Take photo
              </button>
              <label
                htmlFor="closet-file-input"
                className="btn-brown"
                style={{ backgroundColor: '#8c5b4a', color: '#fff', border: 'none', padding: '0.5rem 1rem', borderRadius: 'var(--radius-sm)', fontWeight: 500, cursor: 'pointer', display: 'inline-block' }}
              >
                Choose image
              </label>
            </div>
          </div>
        </div>
      )}

      <div className="closet-grid">
        {filtered.length === 0 ? (
          <p className="empty-state">No items yet. Add one with the button above.</p>
        ) : (
          filtered.map((item) => (
            <ClothingCard
              key={item.id}
              item={item}
              onRemove={() => handleRemove(item.id)}
              onEdit={() => setEditingItem(item)}
              onStatusChange={handleStatusChange}
              onCategoryChange={(id, newCategory) => {
                updateClothing(id, { category: newCategory })
                setClothes(getClothes())
              }}
              onToggleFavorite={() => {
                updateClothing(item.id, { isFavorite: !item.isFavorite })
                setClothes(getClothes())
              }}
            />
          ))
        )}
      </div>

      <style>{`
        .closet-page .page-title { font-family: var(--font-display); font-weight: 600; margin: 0 0 0.25rem 0; }
        .closet-page .page-desc { color: var(--text-muted); font-size: 0.95rem; margin: 0 0 1.5rem 0; }
        .closet-controls { margin-bottom: 1.5rem; }
        .closet-controls-row { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; }
        .closet-filters { gap: 1.5rem; margin-bottom: 1rem; padding: 1rem; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); }
        .filter-group { display: flex; flex-direction: column; gap: 0.5rem; flex: 1; min-width: 200px; }
        .filter-label { font-size: 0.8rem; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.04em; }
        .filter-pills, .status-pills { display: flex; flex-wrap: wrap; gap: 0.5rem; }
        .status-pills .status-pill { font-size: 0.8rem; }
        .closet-actions { margin-top: 0; }
        .closet-add-undo-row { display: flex; align-items: center; gap: 0.5rem; flex-wrap: nowrap; }
        .btn-undo { flex-shrink: 0; }
        .btn-undo:disabled { opacity: 0.6; cursor: not-allowed; color: var(--text-muted); }
        .pill {
          padding: 0.4rem 0.85rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--bg-elevated);
          color: var(--text-muted);
          font-size: 0.85rem;
          transition: all 0.2s;
        }
        .pill:hover, .pill.active { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
        .btn-primary {
          padding: 0.5rem 1rem;
          border-radius: var(--radius-sm);
          background: var(--accent);
          color: var(--bg);
          border: none;
          font-weight: 500;
        }
        .btn-primary:hover { filter: brightness(1.1); }
        .closet-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
          gap: 1rem;
        }
        .empty-state { color: var(--text-muted); padding: 2rem; text-align: center; grid-column: 1 / -1; }
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 20; padding: 1rem; }
        .modal { max-width: 400px; width: 100%; }
        .modal h3 { margin: 0 0 1rem 0; font-size: 1.1rem; }
        .field { display: block; margin-bottom: 1rem; }
        .field.field-required span:first-of-type::after { content: ' *'; color: var(--accent); }
        .field span { display: block; font-size: 0.85rem; color: var(--text-muted); margin-bottom: 0.35rem; }
        .field input, .field select { width: 100%; padding: 0.5rem 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text); }
        .field-hint { font-size: 0.8rem; color: var(--text-muted); margin-top: 0.2rem; }
        .field-error input { border-color: #c44; }
        .field-error-msg { font-size: 0.8rem; color: #c44; margin-top: 0.25rem; display: block; }
        .add-modal-pending-photo { margin: 1rem 0; padding: 0.75rem; background: var(--surface); border-radius: var(--radius-sm); border: 1px solid var(--border); }
        .add-modal-pending-label { font-size: 0.85rem; font-weight: 500; color: var(--accent); display: block; margin-bottom: 0.5rem; }
        .add-modal-pending-preview { width: 80px; height: 80px; object-fit: cover; border-radius: 6px; display: block; margin-bottom: 0.5rem; }
        .closet-file-input-hidden { position: absolute; width: 0.1px; height: 0.1px; opacity: 0; overflow: hidden; }
        .modal-actions { display: flex; gap: 0.75rem; justify-content: flex-end; margin-top: 1.25rem; }
        .modal-actions-split { flex-wrap: wrap; }
        .btn-outline { background: transparent; border: 1px solid var(--accent); color: var(--accent); }
        .btn-outline:hover { background: var(--accent-soft); }
        .btn-brown {
          padding: 0.5rem 1rem;
          border-radius: var(--radius-sm);
          background: var(--brown, #8c5b4a);
          color: #fff;
          border: none;
          font-weight: 500;
        }
        .btn-brown:hover { filter: brightness(1.1); }
        .btn-secondary { padding: 0.5rem 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: transparent; color: var(--text); }
      `}</style>
    </div>
  )
}

function EditClothingModal({
  item,
  onSave,
  onClose,
}: {
  item: ClothingItem
  onSave: (patch: Partial<ClothingItem>) => void
  onClose: () => void
}) {
  const [name, setName] = useState(item.name ?? '')
  const [whereFrom, setWhereFrom] = useState(item.whereFrom ?? '')
  const [price, setPrice] = useState(item.price ?? '')
  const [sizes, setSizes] = useState(item.sizes ?? '')
  const [importantInfo, setImportantInfo] = useState(item.importantInfo ?? '')
  const editErrors = validateClosetForm({ name, whereFrom, price, sizes })
  const canSave = isClosetFormValid(editErrors)
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal card" onClick={(e) => e.stopPropagation()}>
        <h3>Edit item</h3>
        <label className={`field field-required ${editErrors.name ? 'field-error' : ''}`}>
          <span>Name</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Blue denim jacket" maxLength={200} />
          {editErrors.name && <span className="field-error-msg">{editErrors.name}</span>}
        </label>
        <label className={`field field-required ${editErrors.whereFrom ? 'field-error' : ''}`}>
          <span>Store or location</span>
          <input type="text" value={whereFrom} onChange={(e) => setWhereFrom(e.target.value)} placeholder="Store or location" maxLength={200} />
          {editErrors.whereFrom && <span className="field-error-msg">{editErrors.whereFrom}</span>}
        </label>
        <label className={`field field-required ${editErrors.price ? 'field-error' : ''}`}>
          <span>Price</span>
          <input type="text" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. £20" maxLength={50} />
          {editErrors.price && <span className="field-error-msg">{editErrors.price}</span>}
        </label>
        <label className={`field field-required ${editErrors.sizes ? 'field-error' : ''}`}>
          <span>Sizes</span>
          <input type="text" value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="e.g. M, 10" maxLength={100} />
          {editErrors.sizes && <span className="field-error-msg">{editErrors.sizes}</span>}
        </label>
        <label className="field">
          <span>Other details (e.g. fit, material, care)</span>
          <input type="text" value={importantInfo} onChange={(e) => setImportantInfo(e.target.value)} placeholder="Fit, material, care" />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" disabled={!canSave} onClick={() => onSave({ name: name.trim(), whereFrom: whereFrom.trim(), price: price.trim(), sizes: sizes.trim(), importantInfo: importantInfo.trim() || undefined })}>Save</button>
        </div>
      </div>
    </div>
  )
}

function ClothingCard({
  item,
  onRemove,
  onEdit,
  onStatusChange,
  onCategoryChange,
  onToggleFavorite,
}: {
  item: ClothingItem
  onRemove: () => void
  onEdit: () => void
  onStatusChange: (id: string, status: ListingStatus) => void
  onCategoryChange: (id: string, category: ClosetCategory) => void
  onToggleFavorite: () => void
}) {
  const status = item.listingStatus ?? 'available'
  return (
    <div className="clothing-card card">
      <div className="clothing-card-image">
        <img src={item.imageData} alt="" />
        <button type="button" className={`clothing-card-fav ${item.isFavorite ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); onToggleFavorite(); }} aria-label={item.isFavorite ? 'Remove from favorites' : 'Add to favorites'}>♥</button>
      </div>
      <div className="clothing-card-meta">
        <div className="clothing-category-row">
          <span className="clothing-category">{item.category}</span>
          <span className={`clothing-status-badge ${status}`}>
            {status === 'available' ? 'Available' : status === 'for_sale' ? 'For sale' : 'Sold'}
          </span>
        </div>
        {(item.name || item.note) && <span className="clothing-name">{item.name || item.note}</span>}
        {(item.whereFrom || item.price) && <span className="clothing-detail">{[item.whereFrom, item.price].filter(Boolean).join(' · ')}</span>}
        {item.sizes && <span className="clothing-sizes">Size: {item.sizes}</span>}
        {item.importantInfo && <span className="clothing-important">{item.importantInfo}</span>}
        <label className="clothing-change-type">
          <span className="change-type-label">Type</span>
          <select
            value={item.category}
            onChange={(e) => onCategoryChange(item.id, e.target.value as ClosetCategory)}
            className="change-type-select"
          >
            {CLOSET_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="clothing-card-actions">
        <button type="button" className={`menu-btn pill ${status === 'available' ? 'active' : ''}`} onClick={() => onStatusChange(item.id, 'available')}>Available</button>
        <button type="button" className={`menu-btn pill ${status === 'for_sale' ? 'active' : ''}`} onClick={() => onStatusChange(item.id, 'for_sale')}>For sale</button>
        <button type="button" className={`menu-btn pill ${status === 'sold' ? 'active' : ''}`} onClick={() => onStatusChange(item.id, 'sold')}>Sold</button>
        <button type="button" className="menu-btn" onClick={onEdit}>Edit</button>
        <button type="button" className="menu-btn danger" onClick={onRemove}>Remove</button>
      </div>
      <style>{`
        .clothing-card { position: relative; overflow: visible; }
        .clothing-card-image { aspect-ratio: 1; background: var(--surface); border-radius: var(--radius-sm); overflow: hidden; position: relative; }
        .clothing-card-image img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .clothing-card-meta { padding: 0.5rem 0 0; font-size: 0.8rem; }
        .clothing-category-row { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.2rem; }
        .clothing-category { color: var(--accent); font-weight: 500; }
        .clothing-status-badge { padding: 0.2rem 0.5rem; border-radius: 6px; font-size: 0.7rem; font-weight: 500; flex-shrink: 0; }
        .clothing-status-badge.available { background: var(--accent-soft); color: var(--accent); }
        .clothing-status-badge.for_sale { background: rgba(100, 140, 80, 0.4); color: #1e4a1e; }
        .clothing-status-badge.sold { background: rgba(80, 80, 80, 0.6); color: #1a1a1a; }
        .clothing-name { font-weight: 500; color: var(--text); display: block; margin-bottom: 0.15rem; }
        .clothing-detail { font-size: 0.75rem; color: var(--text-muted); display: block; }
        .clothing-sizes { font-size: 0.75rem; color: var(--text-muted); display: block; }
        .clothing-important { font-size: 0.75rem; color: var(--text); display: block; font-style: italic; }
        .clothing-card-fav { position: absolute; top: 0.4rem; right: 0.4rem; width: 28px; height: 28px; border-radius: 50%; border: none; background: rgba(255,255,255,0.9); color: var(--text-muted); font-size: 1rem; line-height: 1; cursor: pointer; z-index: 1; display: flex; align-items: center; justify-content: center; padding: 0; }
        .clothing-card-fav.active { background: var(--accent); color: #fff; }
        .clothing-change-type { display: block; margin-top: 0.4rem; }
        .change-type-label { font-size: 0.7rem; color: var(--text-muted); margin-right: 0.35rem; }
        .change-type-select { padding: 0.2rem 0.4rem; font-size: 0.75rem; border-radius: 6px; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text); }
        .clothing-card-actions { margin-top: 0.5rem; padding-top: 0.5rem; border-top: 1px solid var(--border); display: flex; flex-wrap: wrap; gap: 0.25rem; flex-direction: row; }
        .menu-btn { padding: 0.3rem 0.5rem; font-size: 0.7rem; border-radius: 999px; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text); cursor: pointer; transition: all 0.2s; }
        .menu-btn.pill.active { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
        .menu-btn.danger { border-radius: 999px; background: #5c2a2a; color: #f5c0c0; border-color: #5c2a2a; }
      `}</style>
    </div>
  )
}
