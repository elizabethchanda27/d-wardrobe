import { useState, useRef } from 'react'
import { getPeople, getClothes, addPerson, removePerson, addClothing, removeClothing, updateClothing } from '../storage'
import { useSyncState } from '../hooks/useSyncState'
import { CLOSET_CATEGORIES, type ClosetCategory } from '../types'
import type { ClothingItem, Person } from '../types'
import CameraModal from '../components/CameraModal'

export default function People() {
  const [people, setPeople] = useSyncState(getPeople)
  const [clothes, setClothes] = useSyncState(getClothes)
  const [showAddPerson, setShowAddPerson] = useState(false)
  const [personName, setPersonName] = useState('')
  const [addingClothesFor, setAddingClothesFor] = useState<string | null>(null)
  const [lastRemovedPerson, setLastRemovedPerson] = useState<{ person: Person; clothingIds: string[] } | null>(null)
  const [category, setCategory] = useState<ClosetCategory>('Tops')
  const [whereFrom, setWhereFrom] = useState('')
  const [price, setPrice] = useState('')
  const [sizes, setSizes] = useState('')
  const [importantInfo, setImportantInfo] = useState('')
  const [showCameraModal, setShowCameraModal] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleAddPerson = () => {
    if (!personName.trim()) return
    addPerson(personName.trim())
    setPeople(getPeople())
    setPersonName('')
    setShowAddPerson(false)
  }

  const handleAddClothing = (e: React.ChangeEvent<HTMLInputElement>) => {
    const personId = addingClothesFor
    if (!personId) return
    const file = e.target.files?.[0]
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => {
      addClothing({
        category,
        imageData: reader.result as string,
        personId,
        whereFrom: whereFrom.trim() || undefined,
        price: price.trim() || undefined,
        sizes: sizes.trim() || undefined,
        importantInfo: importantInfo.trim() || undefined,
      })
      setClothes(getClothes())
      setAddingClothesFor(null)
      setWhereFrom('')
      setPrice('')
      setSizes('')
      setImportantInfo('')
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleRemoveClothing = (id: string) => {
    removeClothing(id)
    setClothes(getClothes())
  }

  const handleUndoRemovePerson = () => {
    if (!lastRemovedPerson) return
    const newPerson = addPerson(lastRemovedPerson.person.name)
    setPeople(getPeople())
    lastRemovedPerson.clothingIds.forEach((id) => {
      updateClothing(id, { personId: newPerson.id })
    })
    setClothes(getClothes())
    setLastRemovedPerson(null)
  }

  const handleCameraCapture = (imageData: string) => {
    const personId = addingClothesFor
    if (!personId) return
    addClothing({
      category,
      imageData,
      personId,
      whereFrom: whereFrom.trim() || undefined,
      price: price.trim() || undefined,
      sizes: sizes.trim() || undefined,
      importantInfo: importantInfo.trim() || undefined,
    })
    setClothes(getClothes())
    setAddingClothesFor(null)
    setWhereFrom('')
    setPrice('')
    setSizes('')
    setImportantInfo('')
    setShowCameraModal(false)
  }

  return (
    <div className="page people-page">
      <div className="page-header">
        <h2 className="page-title">People</h2>
        <p className="page-desc">Track clothes you buy for others — add a person and keep their items in one place.</p>
      </div>

      <CameraModal
        open={showCameraModal}
        title="Take photo"
        onCapture={handleCameraCapture}
        onClose={() => setShowCameraModal(false)}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleAddClothing}
        style={{ display: 'none' }}
      />

      <div className="people-add-undo-row" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'nowrap' }}>
        <button type="button" className="btn-primary" onClick={() => setShowAddPerson(true)}>
          + New person
        </button>
        <button
          type="button"
          className="btn-secondary btn-undo"
          onClick={handleUndoRemovePerson}
          disabled={!lastRemovedPerson}
          title={lastRemovedPerson ? 'Restore last removed person' : 'Nothing to undo'}
        >
          Undo remove
        </button>
      </div>

      {showAddPerson && (
        <div className="modal-overlay" onClick={() => setShowAddPerson(false)}>
          <div className="modal card" onClick={(e) => e.stopPropagation()}>
            <h3>New person</h3>
            <label className="field field-required">
              <span>Name</span>
              <input
                type="text"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder="e.g. Drew, Mom"
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setShowAddPerson(false)}>Cancel</button>
              <button type="button" className="btn-primary" onClick={handleAddPerson}>Create</button>
            </div>
          </div>
        </div>
      )}

      <div className="people-list">
        {people.length === 0 ? (
          <p className="empty-state">No people yet. Add someone to start storing clothes for them.</p>
        ) : (
          people.map((person) => {
            const personClothes = clothes.filter((c) => c.personId === person.id)
            return (
              <div key={person.id} className="person-card card">
                <div className="person-header">
                  <h3 className="person-name">{person.name}</h3>
                  <div className="person-actions">
                    <button
                      type="button"
                      className="btn-small"
                      onClick={() => setAddingClothesFor(addingClothesFor === person.id ? null : person.id)}
                    >
                      + Add item
                    </button>
                    <button
                      type="button"
                      className="btn-ghost danger"
                      onClick={() => {
                        if (confirm(`Remove ${person.name} and unlink their clothes from them?`)) {
                          const personClothes = clothes.filter((c) => c.personId === person.id)
                          setLastRemovedPerson({ person, clothingIds: personClothes.map((c) => c.id) })
                          removePerson(person.id)
                          setPeople(getPeople())
                          setClothes(getClothes())
                        }
                      }}
                    >
                      Remove person
                    </button>
                  </div>
                </div>
                {addingClothesFor === person.id && (
                  <div className="add-item-inline">
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ClosetCategory)}
                    >
                      {CLOSET_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <label className="add-item-field">
                      <span>Store or location (optional)</span>
                      <input
                        type="text"
                        value={whereFrom}
                        onChange={(e) => setWhereFrom(e.target.value)}
                        placeholder="Store or location"
                      />
                    </label>
                    <label className="add-item-field">
                      <span>Price</span>
                      <input type="text" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. £20" />
                    </label>
                    <label className="add-item-field">
                      <span>Sizes</span>
                      <input type="text" value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="e.g. M, 10" />
                    </label>
                    <label className="add-item-field">
                      <span>Other details (e.g. fit, material, care) (optional)</span>
                      <input type="text" value={importantInfo} onChange={(e) => setImportantInfo(e.target.value)} placeholder="Fit, material, care" />
                    </label>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => setShowCameraModal(true)}
                    >
                      Take photo
                    </button>
                    <button
                      type="button"
                      className="btn-brown"
                      style={{ backgroundColor: '#8c5b4a', color: '#fff', border: 'none', padding: '0.5rem 1rem', borderRadius: 'var(--radius-sm)', fontWeight: 500 }}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Choose image
                    </button>
                  </div>
                )}
                <div className="person-closet-grid">
                  {personClothes.length === 0 ? (
                    <p className="empty-inline">No items yet.</p>
                  ) : (
                    personClothes.map((item: ClothingItem) => (
                      <div key={item.id} className="person-item">
                        <img src={item.imageData} alt="" />
                        <button type="button" className={`person-item-fav ${item.isFavorite ? 'active' : ''}`} onClick={() => { updateClothing(item.id, { isFavorite: !item.isFavorite }); setClothes(getClothes()); }} aria-label={item.isFavorite ? 'Remove from favorites' : 'Add to favorites'}>♥</button>
                        <span className="person-item-cat">{item.category}</span>
                        {(item.whereFrom || item.price) && (
                          <span className="person-item-detail">
                            {[item.whereFrom, item.price].filter(Boolean).join(' · ')}
                          </span>
                        )}
                        {(item.sizes || item.importantInfo) && (
                          <span className="person-item-extra">
                            {[item.sizes && `Size: ${item.sizes}`, item.importantInfo].filter(Boolean).join(' · ')}
                          </span>
                        )}
                        <button type="button" className="remove-item" onClick={() => handleRemoveClothing(item.id)}>×</button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      <style>{`
        .people-page .page-title { font-family: var(--font-display); font-weight: 600; margin: 0 0 0.25rem 0; }
        .people-page .page-desc { color: var(--text-muted); font-size: 0.95rem; margin: 0 0 1rem 0; }
        .people-add-undo-row .btn-undo:disabled { opacity: 0.6; cursor: not-allowed; color: var(--text-muted); }
        .people-list { display: flex; flex-direction: column; gap: 1rem; }
        .empty-state { color: var(--text-muted); padding: 2rem; text-align: center; }
        .person-card { padding: 1.25rem; }
        .person-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 1rem; }
        .person-name { margin: 0; font-size: 1.15rem; font-weight: 600; }
        .person-actions { display: flex; gap: 0.5rem; align-items: center; }
        .btn-small { padding: 0.35rem 0.75rem; font-size: 0.85rem; border-radius: var(--radius-sm); background: var(--accent); color: var(--bg); border: none; font-weight: 500; }
        .btn-ghost { padding: 0.35rem 0.75rem; font-size: 0.85rem; border-radius: var(--radius-sm); background: transparent; color: var(--text-muted); border: none; }
        .btn-ghost.danger { color: #e08888; }
        .add-item-inline { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-bottom: 1rem; padding: 0.75rem; background: var(--surface); border-radius: var(--radius-sm); }
        .add-item-inline select { padding: 0.4rem 0.6rem; border-radius: 6px; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text); }
        .add-item-field { display: flex; flex-direction: column; gap: 0.2rem; }
        .add-item-field span { font-size: 0.75rem; color: var(--text-muted); }
        .add-item-field input { padding: 0.4rem 0.6rem; border-radius: 6px; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text); min-width: 100px; }
        .person-closet-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 0.75rem; }
        .empty-inline { color: var(--text-muted); font-size: 0.9rem; grid-column: 1 / -1; }
        .person-item { position: relative; aspect-ratio: 1; border-radius: var(--radius-sm); overflow: hidden; background: var(--surface); }
        .person-item img { width: 100%; height: 100%; object-fit: cover; }
        .person-item-cat { position: absolute; bottom: 0; left: 0; right: 0; padding: 0.25rem 0.4rem; font-size: 0.7rem; background: rgba(0,0,0,0.6); color: var(--text); }
        .person-item-detail { position: absolute; bottom: 1.1rem; left: 0; right: 0; padding: 0.2rem 0.4rem; font-size: 0.65rem; background: rgba(0,0,0,0.5); color: rgba(255,255,255,0.95); }
        .person-item-extra { position: absolute; bottom: 2rem; left: 0; right: 0; padding: 0.2rem 0.4rem; font-size: 0.6rem; background: rgba(0,0,0,0.45); color: rgba(255,255,255,0.9); }
        .person-item-fav { position: absolute; top: 0.25rem; left: 0.25rem; width: 24px; height: 24px; border-radius: 50%; border: none; background: rgba(255,255,255,0.9); color: var(--text-muted); font-size: 0.9rem; line-height: 1; cursor: pointer; z-index: 1; display: flex; align-items: center; justify-content: center; padding: 0; }
        .person-item-fav.active { background: var(--accent); color: #fff; }
        .person-item .remove-item { position: absolute; top: 0.25rem; right: 0.25rem; width: 24px; height: 24px; border-radius: 50%; border: none; background: rgba(0,0,0,0.6); color: #fff; font-size: 1.1rem; line-height: 1; padding: 0; cursor: pointer; }
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 20; padding: 1rem; }
        .modal { max-width: 400px; width: 100%; }
        .modal h3 { margin: 0 0 1rem 0; font-size: 1.1rem; }
        .field { display: block; margin-bottom: 1rem; }
        .field span { display: block; font-size: 0.85rem; color: var(--text-muted); margin-bottom: 0.35rem; }
        .field input { width: 100%; padding: 0.5rem 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text); }
        .modal-actions { display: flex; gap: 0.75rem; justify-content: flex-end; margin-top: 1.25rem; }
        .btn-primary { padding: 0.5rem 1rem; border-radius: var(--radius-sm); background: var(--accent); color: var(--bg); border: none; font-weight: 500; }
        .btn-brown { padding: 0.5rem 1rem; border-radius: var(--radius-sm); background: var(--brown, #8c5b4a); color: #fff; border: none; font-weight: 500; }
        .btn-brown:hover { filter: brightness(1.1); }
        .btn-secondary { padding: 0.5rem 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: transparent; color: var(--text); }
      `}</style>
    </div>
  )
}
