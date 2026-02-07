import { useState } from 'react'
import { getBoothPhotos, removeBoothPhoto, restoreBoothPhoto, updateBoothPhoto } from '../storage'
import type { BoothPhoto, BoothPhotoType } from '../types'

export default function Gallery() {
  const [photos, setPhotos] = useState(getBoothPhotos())
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [lastRemoved, setLastRemoved] = useState<BoothPhoto | null>(null)

  const refresh = () => setPhotos(getBoothPhotos())

  const handleRemove = (id: string) => {
    const photo = photos.find((p) => p.id === id)
    if (photo) setLastRemoved(photo)
    removeBoothPhoto(id)
    refresh()
    if (expandedId === id) setExpandedId(null)
  }

  const handleUndo = () => {
    if (!lastRemoved) return
    restoreBoothPhoto(lastRemoved)
    refresh()
    setLastRemoved(null)
  }

  const handleEditType = (id: string, type: BoothPhotoType) => {
    updateBoothPhoto(id, { type })
    refresh()
  }

  return (
    <div className="page gallery-page">
      <div className="page-header">
        <h2 className="page-title">Photo gallery</h2>
        <p className="page-desc">Polaroids and strips you’ve saved in one gallery.</p>
      </div>

      {lastRemoved && (
        <div className="gallery-undo-row">
          <button type="button" className="btn-secondary btn-undo" onClick={handleUndo}>
            Undo remove
          </button>
        </div>
      )}

      {photos.length === 0 ? (
        <p className="empty-state">No photos yet. Take some in the Photobooth and save them here.</p>
      ) : (
        <div className="gallery-grid">
          {photos.map((p) => (
            <div key={p.id} className={`gallery-card ${expandedId === p.id ? 'expanded' : ''}`}>
              <div className="gallery-thumb" onClick={() => setExpandedId(expandedId === p.id ? null : p.id)}>
                <img src={p.imageData} alt={p.type === 'polaroid' ? 'Polaroid' : 'Photo strip'} />
                <span className="gallery-type">{p.type === 'polaroid' ? 'Polaroid' : 'Strip'}</span>
              </div>
              {expandedId === p.id && (
                <div className="gallery-detail">
                  <div className="gallery-actions">
                    <button type="button" className="btn-secondary" onClick={() => handleEditType(p.id, p.type === 'polaroid' ? 'strip' : 'polaroid')}>
                      Edit
                    </button>
                    <button type="button" className="btn-secondary" onClick={() => handleRemove(p.id)}>
                      Remove
                    </button>
                    <a href={p.imageData} download={`d-wardrobe-${p.type}-${p.id}.png`} className="btn-secondary">
                      Download
                    </a>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <style>{`
        .gallery-page .page-title { font-family: var(--font-display); font-weight: 600; margin: 0 0 0.25rem 0; }
        .gallery-page .page-desc { color: var(--text-muted); font-size: 0.95rem; margin: 0 0 1rem 0; }
        .gallery-undo-row { margin-bottom: 1rem; }
        .gallery-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 1rem; }
        .gallery-card { padding: 0; overflow: hidden; background: transparent; border: none; box-shadow: none; }
        .gallery-thumb { cursor: pointer; position: relative; }
        .gallery-thumb img { width: 100%; aspect-ratio: 1; object-fit: cover; display: block; border-radius: var(--radius-sm); }
        .gallery-type {
          position: absolute; bottom: 4px; left: 4px; right: 4px;
          font-size: 0.7rem; font-weight: 600; color: #fff; text-align: center;
          background: rgba(0,0,0,0.5); border-radius: 4px; padding: 2px 4px;
        }
        .gallery-detail { padding: 0.75rem 0 0; }
        .gallery-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .gallery-actions .btn-secondary { padding: 0.5rem 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: transparent; color: var(--text); text-decoration: none; font-size: 0.9rem; }
      `}</style>
    </div>
  )
}
