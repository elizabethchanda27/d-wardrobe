import { useState, useRef, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { addBoothPhoto, getBoothPhotos, removeBoothPhoto, restoreBoothPhoto, updateBoothPhoto } from '../storage'
import type { BoothPhoto } from '../types'

type Mode = 'polaroid' | 'strip'

// Horizontal serration between stacked frames (perforation / tear line)
function drawSerrationHorizontal(ctx: CanvasRenderingContext2D, y: number, x1: number, x2: number, toothW: number) {
  const len = x2 - x1
  const teeth = Math.max(2, Math.floor(len / (toothW * 2)))
  const step = len / teeth
  ctx.beginPath()
  ctx.moveTo(x1, y)
  for (let i = 1; i < teeth; i++) {
    const x = x1 + i * step
    ctx.lineTo(x, y + toothW)
    ctx.lineTo(x + step, y)
  }
  ctx.lineTo(x2, y)
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'
  ctx.lineWidth = 1
  ctx.stroke()
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

// Draw video into (dx, dy, dw, dh) preserving 4:3 aspect — cover (crop overflow, no squashing)
function drawVideoCover(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const vw = video.videoWidth
  const vh = video.videoHeight
  const destAspect = dw / dh
  const srcAspect = vw / vh // 4/3
  let sx: number, sy: number, sw: number, sh: number
  if (destAspect > srcAspect) {
    sh = vh
    sw = vh * destAspect
    sx = (vw - sw) / 2
    sy = 0
  } else {
    sw = vw
    sh = vw / destAspect
    sx = 0
    sy = (vh - sh) / 2
  }
  ctx.drawImage(video, sx, sy, sw, sh, dx, dy, dw, dh)
}

const STRIP_PHOTO_COUNT = 4
// Add more categories here anytime — each key is a label, value is an array of emoji
const STICKER_CATEGORIES: Record<string, string[]> = {
  'Hearts & Cute': ['❤️', '✨', '⭐', '🌸', '💕', '💖', '🌟', '🩷'],
  Fruits: ['🍎', '🍊', '🍋', '🍇', '🍓', '🍑', '🍒', '🥝', '🍌', '🍉', '🍐', '🥭', '🍍', '🫐', '🍈'],
  Animals: ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐨', '🦁', '🐸', '🐷', '🐥', '🦋', '🐝', '🦄', '🐙'],
}

interface Sticker { id: string; emoji: string; x: number; y: number }

export default function Photobooth() {
  const [mode, setMode] = useState<Mode>('polaroid')
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [captured, setCaptured] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [stripAnimated, setStripAnimated] = useState(false)
  const [stripPhotos, setStripPhotos] = useState<string[]>([])
  const [stripPreviewUrl, setStripPreviewUrl] = useState<string | null>(null)
  const [polaroidPreviewUrl, setPolaroidPreviewUrl] = useState<string | null>(null)
  const [decorateMode, setDecorateMode] = useState(false)
  const [stickers, setStickers] = useState<Sticker[]>([])
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null)
  const [draggingStickerId, setDraggingStickerId] = useState<string | null>(null)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const [countdown, setCountdown] = useState<number | null>(null)
  const [canTakeStripPhoto, setCanTakeStripPhoto] = useState(true)
  const [polaroidSaveConfirm, setPolaroidSaveConfirm] = useState(false)
  const [savedToast, setSavedToast] = useState(false)
  const [galleryPhotos, setGalleryPhotos] = useState<BoothPhoto[]>(() => getBoothPhotos())
  const [expandedGalleryId, setExpandedGalleryId] = useState<string | null>(null)
  const [lastRemovedGalleryPhoto, setLastRemovedGalleryPhoto] = useState<BoothPhoto | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stripCountdownRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const stripPreviewRef = useRef<HTMLDivElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const location = useLocation()

  useEffect(() => {
    streamRef.current = stream
  }, [stream])

  useEffect(() => {
    let s: MediaStream | null = null
    let cancelled = false
    async function start() {
      try {
        setError(null)
        s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } })
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop())
          return
        }
        setStream(s)
        if (videoRef.current) {
          videoRef.current.srcObject = s
          videoRef.current.play().catch(() => {})
        }
      } catch (e) {
        if (!cancelled) setError('Camera access needed. Allow camera and refresh.')
      }
    }
    if (location.pathname === '/photobooth') start()
    return () => {
      cancelled = true
      const toStop = streamRef.current || s
      toStop?.getTracks().forEach((t) => t.stop())
      setStream(null)
      if (videoRef.current) {
        videoRef.current.srcObject = null
      }
    }
  }, [location.pathname])

  // When showing camera again after "Take another", resume playback (browser may have paused when hidden)
  useEffect(() => {
    if (!captured && videoRef.current && stream) {
      videoRef.current.srcObject = stream
      videoRef.current.play().catch(() => {})
    }
  }, [captured, stream])

  useEffect(() => {
    return () => {
      if (stripCountdownRef.current) clearInterval(stripCountdownRef.current)
    }
  }, [])

  useEffect(() => {
    if (mode === 'polaroid') {
      setStripPhotos([])
      setCountdown(null)
      setCanTakeStripPhoto(true)
      if (stripCountdownRef.current) {
        clearInterval(stripCountdownRef.current)
        stripCountdownRef.current = null
      }
    }
  }, [mode])

  const buildStripFromPhotos = (photos: string[]): Promise<string> => {
    const stripPadding = 12
    const gap = 8
    const frameW = 140
    const frameH = 112
    const corner = 4
    const stripW = stripPadding * 2 + frameW
    const stripH = stripPadding * 2 + frameH * 4 + gap * 3

    const canvas = document.createElement('canvas')
    canvas.width = stripW
    canvas.height = stripH
    const ctx = canvas.getContext('2d')!

    ctx.fillStyle = '#e8e4dc'
    ctx.fillRect(0, 0, stripW, stripH)

    const loadImage = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = reject
        img.src = src
      })

    return Promise.all(photos.map(loadImage)).then((images) => {
      for (let i = 0; i < 4; i++) {
        const x = stripPadding
        const y = stripPadding + i * (frameH + gap)
        const w = frameW
        const h = frameH

        if (i > 0) drawSerrationHorizontal(ctx, y - gap / 2, stripPadding, stripPadding + frameW, 3)

        ctx.fillStyle = '#faf8f5'
        roundRect(ctx, x, y, w, h, corner)
        ctx.fill()
        ctx.strokeStyle = 'rgba(0,0,0,0.12)'
        ctx.lineWidth = 1
        roundRect(ctx, x, y, w, h, corner)
        ctx.stroke()

        const pad = 5
        ctx.save()
        roundRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, corner - 1)
        ctx.clip()
        const img = images[i]
        const iw = img.width
        const ih = img.height
        const destAspect = (w - pad * 2) / (h - pad * 2)
        const srcAspect = iw / ih
        let sx: number, sy: number, sw: number, sh: number
        if (destAspect > srcAspect) {
          sh = ih
          sw = ih * destAspect
          sx = (iw - sw) / 2
          sy = 0
        } else {
          sw = iw
          sh = iw / destAspect
          sx = 0
          sy = (ih - sh) / 2
        }
        ctx.drawImage(img, sx, sy, sw, sh, x + pad, y + pad, w - pad * 2, h - pad * 2)
        ctx.restore()
      }
      drawSerrationHorizontal(ctx, stripPadding + 4 * frameH + 3 * gap - gap / 2, stripPadding, stripPadding + frameW, 3)
      return canvas.toDataURL('image/png')
    })
  }

  const startStripCountdown = () => {
    if (stripPhotos.length >= STRIP_PHOTO_COUNT || !canTakeStripPhoto || countdown !== null) return
    setCanTakeStripPhoto(false)
    setCountdown(3)
    let current = 3
    stripCountdownRef.current = setInterval(() => {
      current -= 1
      if (current === 0) {
        if (stripCountdownRef.current) {
          clearInterval(stripCountdownRef.current)
          stripCountdownRef.current = null
        }
        setCountdown(null)
        captureOneStripPhoto()
      } else {
        setCountdown(current)
      }
    }, 1000)
  }

  const captureOneStripPhoto = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !stream) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    ctx.drawImage(video, 0, 0)
    const dataUrl = canvas.toDataURL('image/png')
    setStripPhotos((prev) => {
      const next = [...prev, dataUrl]
      if (next.length === STRIP_PHOTO_COUNT) {
        buildStripFromPhotos(next).then((stripDataUrl) => {
          setStripPreviewUrl(stripDataUrl)
          setDecorateMode(true)
          setStickers([])
          setStripPhotos([])
          setCanTakeStripPhoto(true)
        })
      } else {
        setCanTakeStripPhoto(true)
      }
      return next
    })
  }

  const addSticker = (emoji: string) => {
    setStickers((s) => [...s, { id: crypto.randomUUID(), emoji, x: 0.5, y: 0.5 }])
  }

  const removeSticker = (id: string) => {
    setStickers((s) => s.filter((st) => st.id !== id))
    setSelectedStickerId(null)
  }

  const previewUrl = stripPreviewUrl || polaroidPreviewUrl
  const finishDecorate = () => {
    if (!previewUrl) return
    const img = new Image()
    img.src = previewUrl
    img.onload = () => {
      const w = img.width
      const h = img.height
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      ctx.font = '36px "Apple Color Emoji", "Segoe UI Emoji", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (const st of stickers) {
        ctx.fillText(st.emoji, st.x * w, st.y * h)
      }
      setCaptured(canvas.toDataURL('image/png'))
      setStripPreviewUrl(null)
      setPolaroidPreviewUrl(null)
      setDecorateMode(false)
      setStickers([])
      setSelectedStickerId(null)
    }
  }

  useEffect(() => {
    if (!selectedStickerId || !decorateMode) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        removeSticker(selectedStickerId)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedStickerId, decorateMode])

  const handleStickerMouseDown = (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    setSelectedStickerId(id)
    const st = stickers.find((s) => s.id === id)
    if (!st || !stripPreviewRef.current) return
    const rect = stripPreviewRef.current.getBoundingClientRect()
    setDraggingStickerId(id)
    setDragOffset({
      x: e.clientX - (rect.left + st.x * rect.width),
      y: e.clientY - (rect.top + st.y * rect.height),
    })
  }

  useEffect(() => {
    if (!draggingStickerId) return
    const onMove = (e: MouseEvent) => {
      if (!stripPreviewRef.current) return
      const rect = stripPreviewRef.current.getBoundingClientRect()
      const x = (e.clientX - dragOffset.x - rect.left) / rect.width
      const y = (e.clientY - dragOffset.y - rect.top) / rect.height
      setStickers((s) =>
        s.map((st) =>
          st.id === draggingStickerId
            ? { ...st, x: Math.max(0.1, Math.min(0.9, x)), y: Math.max(0.1, Math.min(0.9, y)) }
            : st
        )
      )
    }
    const onUp = () => setDraggingStickerId(null)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [draggingStickerId, dragOffset])

  const redoLastStripPhoto = () => {
    if (stripPhotos.length === 0) return
    setStripPhotos((p) => p.slice(0, -1))
    setCanTakeStripPhoto(true)
  }

  const capture = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !stream) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    if (mode === 'polaroid') {
      canvas.width = 320
      canvas.height = 400
      ctx.shadowColor = 'rgba(0,0,0,0.3)'
      ctx.shadowBlur = 14
      ctx.shadowOffsetY = 8
      ctx.fillStyle = '#f5f5eb'
      ctx.fillRect(0, 0, 320, 400)
      ctx.shadowColor = 'transparent'
      ctx.shadowBlur = 0
      ctx.shadowOffsetY = 0
      // Photo area 20,20 to 300,280 — 280x260 usable; keep 4:3, no squashing (center-crop into 280x280)
      const px = 20
      const py = 20
      const pw = 280
      const ph = 280
      drawVideoCover(ctx, video, px, py, pw, ph)
      ctx.fillStyle = '#f5f5eb'
      ctx.fillRect(0, 300, 320, 100)
      const dataUrl = canvas.toDataURL('image/png')
      setPolaroidPreviewUrl(dataUrl)
      setDecorateMode(true)
      return
    } else {
      // Vertical photobooth strip: 4 frames stacked (classic booth style, drops out of slot)
      const stripPadding = 12
      const gap = 8
      const frameW = 140
      const frameH = 112 // 4:3 landscape per frame
      const corner = 4
      const stripW = stripPadding * 2 + frameW
      const stripH = stripPadding * 2 + frameH * 4 + gap * 3

      canvas.width = stripW
      canvas.height = stripH

      ctx.fillStyle = '#e8e4dc'
      ctx.fillRect(0, 0, stripW, stripH)

      for (let i = 0; i < 4; i++) {
        const x = stripPadding
        const y = stripPadding + i * (frameH + gap)
        const w = frameW
        const h = frameH

        if (i > 0) drawSerrationHorizontal(ctx, y - gap / 2, stripPadding, stripPadding + frameW, 3)

        ctx.fillStyle = '#faf8f5'
        roundRect(ctx, x, y, w, h, corner)
        ctx.fill()
        ctx.strokeStyle = 'rgba(0,0,0,0.12)'
        ctx.lineWidth = 1
        roundRect(ctx, x, y, w, h, corner)
        ctx.stroke()

        const pad = 5
        ctx.save()
        roundRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, corner - 1)
        ctx.clip()
        drawVideoCover(ctx, video, x + pad, y + pad, w - pad * 2, h - pad * 2)
        ctx.restore()
      }
      drawSerrationHorizontal(ctx, stripPadding + 4 * frameH + 3 * gap - gap / 2, stripPadding, stripPadding + frameW, 3)
    }
    setCaptured(canvas.toDataURL('image/png'))
  }

  const reset = () => {
    setCaptured(null)
    setStripAnimated(false)
    setStripPhotos([])
    setStripPreviewUrl(null)
    setPolaroidPreviewUrl(null)
    setDecorateMode(false)
    setCountdown(null)
    setCanTakeStripPhoto(true)
    setSelectedStickerId(null)
    setDraggingStickerId(null)
    if (stripCountdownRef.current) {
      clearInterval(stripCountdownRef.current)
      stripCountdownRef.current = null
    }
  }

  const backFromDecorate = () => {
    setStripPreviewUrl(null)
    setPolaroidPreviewUrl(null)
    setDecorateMode(false)
    setStickers([])
    setSelectedStickerId(null)
  }

  // Trigger "fall out" animation when result appears (both polaroid and strip)
  useEffect(() => {
    if (captured && (mode === 'strip' || mode === 'polaroid')) {
      setStripAnimated(false)
      const id = setTimeout(() => setStripAnimated(true), 150)
      return () => clearTimeout(id)
    }
  }, [captured, mode])

  const handleModeTab = (newMode: Mode) => {
    if (newMode === mode) return
    if (captured && mode === 'polaroid' && newMode === 'strip') {
      setPolaroidSaveConfirm(true)
      return
    }
    setMode(newMode)
  }

  const confirmPolaroidSave = (save: boolean) => {
    if (save && captured) addBoothPhoto({ imageData: captured, type: 'polaroid' })
    setPolaroidSaveConfirm(false)
    reset()
    setMode('strip')
  }

  const saveToGallery = () => {
    if (!captured) return
    addBoothPhoto({ imageData: captured, type: mode })
    setGalleryPhotos(getBoothPhotos())
    setSavedToast(true)
    setTimeout(() => setSavedToast(false), 2000)
  }

  const removeFromGallery = (id: string) => {
    const photo = galleryPhotos.find((p) => p.id === id)
    if (photo) setLastRemovedGalleryPhoto(photo)
    removeBoothPhoto(id)
    setGalleryPhotos(getBoothPhotos())
    if (expandedGalleryId === id) setExpandedGalleryId(null)
  }

  const undoRemoveGalleryPhoto = () => {
    if (!lastRemovedGalleryPhoto) return
    restoreBoothPhoto(lastRemovedGalleryPhoto)
    setGalleryPhotos(getBoothPhotos())
    setLastRemovedGalleryPhoto(null)
  }

  const editGalleryPhotoType = (id: string, type: 'polaroid' | 'strip') => {
    updateBoothPhoto(id, { type })
    setGalleryPhotos(getBoothPhotos())
  }

  return (
    <div className="page photobooth-page">
      <div className="page-header">
        <h2 className="page-title">Photobooth</h2>
        <p className="page-desc">Capture your favorite memories and your OOTD ♥</p>
      </div>

      {polaroidSaveConfirm && (
        <div className="photobooth-confirm-overlay">
          <div className="photobooth-confirm">
            <p>Do you want to save this photo?</p>
            <div className="photobooth-confirm-actions">
              <button type="button" className="btn-primary" onClick={() => confirmPolaroidSave(true)}>Save</button>
              <button type="button" className="btn-secondary" onClick={() => confirmPolaroidSave(false)}>Don&apos;t save</button>
            </div>
          </div>
        </div>
      )}

      {error && <p className="photobooth-error">{error}</p>}

      <div className="photobooth-tabs-and-stage">
      <div className="mode-tabs-wrap">
        <div className="mode-tabs">
          <button
            type="button"
            className={`tab ${mode === 'polaroid' ? 'active' : ''}`}
            onClick={() => handleModeTab('polaroid')}
          >
            Polaroid
          </button>
          <button
            type="button"
            className={`tab ${mode === 'strip' ? 'active' : ''}`}
            onClick={() => handleModeTab('strip')}
          >
            Photo strip
          </button>
        </div>
      </div>
      <div className="photobooth-stage">
        <div className="photobooth-layout">
        <div className="photobooth-area">
        {decorateMode && previewUrl ? (
          <div className="decorate-view">
            <p className="decorate-title">⋆ Let&apos;s decorate ⋆</p>
            <div
              ref={stripPreviewRef}
              className="strip-preview-wrap"
              onMouseLeave={() => setDraggingStickerId(null)}
            >
              <img src={previewUrl} alt={polaroidPreviewUrl ? 'Polaroid' : 'Your strip'} />
              {stickers.map((st) => (
                <div
                  key={st.id}
                  className={`sticker-overlay ${selectedStickerId === st.id ? 'selected' : ''}`}
                  style={{ left: `${st.x * 100}%`, top: `${st.y * 100}%` }}
                  onMouseDown={(e) => handleStickerMouseDown(e, st.id)}
                >
                  <span className="sticker-emoji">{st.emoji}</span>
                  {selectedStickerId === st.id && (
                    <button
                      type="button"
                      className="sticker-remove"
                      onClick={(e) => { e.stopPropagation(); removeSticker(st.id); }}
                      aria-label="Remove"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="sticker-palette-box">
              <div className="sticker-palette">
                {Object.entries(STICKER_CATEGORIES).map(([label, emojis]) => (
                  <div key={label} className="sticker-category">
                    <span className="sticker-category-label">{label}</span>
                    <div className="sticker-category-btns">
                      {emojis.map((emoji) => (
                        <button key={`${label}-${emoji}`} type="button" className="sticker-btn" onClick={() => addSticker(emoji)}>
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="decorate-actions">
              <button type="button" className="btn-secondary" onClick={backFromDecorate}>
                ← Back
              </button>
              <button type="button" className="btn-primary" onClick={finishDecorate}>
                Done
              </button>
            </div>
          </div>
        ) : (
        <div className="camera-view" style={{ display: captured ? 'none' : 'block' }}>
          <div className="camera-wrap">
            <video ref={videoRef} autoPlay playsInline muted />
            {mode === 'strip' && countdown !== null && (
              <div className="strip-countdown">{countdown}</div>
            )}
          </div>
          {mode === 'strip' ? (
            <div className="strip-controls">
              {stripPhotos.length < STRIP_PHOTO_COUNT && (
                <p className="strip-progress">Photo {stripPhotos.length + 1} of {STRIP_PHOTO_COUNT}</p>
              )}
              <div className="strip-buttons">
                {stripPhotos.length > 0 && stripPhotos.length < STRIP_PHOTO_COUNT && (
                  <button type="button" className="btn-secondary" onClick={redoLastStripPhoto}>
                    Redo last
                  </button>
                )}
                <button
                  type="button"
                  className="btn-capture"
                  onClick={startStripCountdown}
                  disabled={!stream || !canTakeStripPhoto || stripPhotos.length >= STRIP_PHOTO_COUNT}
                >
                  {stripPhotos.length >= STRIP_PHOTO_COUNT ? 'Processing…' : 'Take photo'}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn-capture" onClick={capture} disabled={!stream}>
              Capture
            </button>
          )}
        </div>
        )}
        <div className="result-view" style={{ display: captured ? 'block' : 'none' }}>
          {captured ? (
            <div className="booth-result">
              <div className="booth-machine">
                <div className="booth-curtain" />
                <div className="booth-slot" aria-hidden>
                  <div className={`booth-strip ${stripAnimated ? 'booth-strip-out' : ''}`}>
                    <img src={captured} alt={mode === 'strip' ? 'Your strip' : 'Polaroid'} />
                  </div>
                </div>
              </div>
              {savedToast && <p className="saved-toast">Saved to gallery!</p>}
              <div className="result-actions">
                <button type="button" className="btn-secondary" onClick={saveToGallery}>
                  Save to gallery
                </button>
                <a href={captured} download={`d-wardrobe-${mode}-${Date.now()}.png`} className="btn-primary">
                  Download
                </a>
                <button type="button" className="btn-secondary" onClick={reset}>
                  Take another
                </button>
              </div>
            </div>
          ) : null}
        </div>
        </div>

        <aside className="photobooth-gallery">
          <h3 className="photobooth-gallery-title">Gallery</h3>
          {lastRemovedGalleryPhoto && (
            <div className="photobooth-gallery-undo">
              <button type="button" className="btn-secondary btn-undo" onClick={undoRemoveGalleryPhoto}>
                Undo remove
              </button>
            </div>
          )}
          {galleryPhotos.length === 0 ? (
            <p className="photobooth-gallery-empty">Save photos here from the booth.</p>
          ) : (
            <div className="photobooth-gallery-list">
              {galleryPhotos.map((p) => (
                <div key={p.id} className={`photobooth-gallery-item ${expandedGalleryId === p.id ? 'expanded' : ''}`}>
                  <div
                    className="photobooth-gallery-thumb"
                    onClick={() => setExpandedGalleryId(expandedGalleryId === p.id ? null : p.id)}
                  >
                    <img src={p.imageData} alt={p.type === 'polaroid' ? 'Polaroid' : 'Strip'} />
                    <span className="photobooth-gallery-type">{p.type === 'polaroid' ? 'Polaroid' : 'Strip'}</span>
                  </div>
                  {expandedGalleryId === p.id && (
                    <div className="photobooth-gallery-detail">
                      <div className="photobooth-gallery-actions">
                        <button type="button" className="btn-secondary" onClick={() => editGalleryPhotoType(p.id, p.type === 'polaroid' ? 'strip' : 'polaroid')}>Edit</button>
                        <button type="button" className="btn-secondary" onClick={() => removeFromGallery(p.id)}>Remove</button>
                        <a href={p.imageData} download={`d-wardrobe-${p.type}-${p.id}.png`} className="btn-secondary">Download</a>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </aside>
        </div>
      </div>
      </div>

      <div className="photobooth-bubbles" aria-hidden>
        <span className="bubble bubble-1" /><span className="bubble bubble-2" /><span className="bubble bubble-3" /><span className="bubble bubble-4" /><span className="bubble bubble-5" />
        <span className="bubble bubble-6" /><span className="bubble bubble-7" /><span className="bubble bubble-8" /><span className="bubble bubble-9" /><span className="bubble bubble-10" />
        <span className="bubble bubble-11" /><span className="bubble bubble-12" /><span className="bubble bubble-13" /><span className="bubble bubble-14" /><span className="bubble bubble-15" />
        <span className="bubble bubble-16" /><span className="bubble bubble-17" /><span className="bubble bubble-18" /><span className="bubble bubble-19" /><span className="bubble bubble-20" />
        <span className="bubble bubble-21" /><span className="bubble bubble-22" /><span className="bubble bubble-23" /><span className="bubble bubble-24" /><span className="bubble bubble-25" />
        <span className="bubble bubble-26" /><span className="bubble bubble-27" /><span className="bubble bubble-28" /><span className="bubble bubble-29" /><span className="bubble bubble-30" />
        <span className="bubble bubble-31" /><span className="bubble bubble-32" /><span className="bubble bubble-33" /><span className="bubble bubble-34" /><span className="bubble bubble-35" />
        <span className="bubble bubble-36" /><span className="bubble bubble-37" /><span className="bubble bubble-38" /><span className="bubble bubble-39" /><span className="bubble bubble-40" />
        <span className="bubble bubble-41" /><span className="bubble bubble-42" /><span className="bubble bubble-43" /><span className="bubble bubble-44" /><span className="bubble bubble-45" />
        <span className="bubble bubble-46" /><span className="bubble bubble-47" /><span className="bubble bubble-48" /><span className="bubble bubble-49" /><span className="bubble bubble-50" />
        <span className="bubble bubble-51" /><span className="bubble bubble-52" /><span className="bubble bubble-53" /><span className="bubble bubble-54" /><span className="bubble bubble-55" />
        <span className="bubble bubble-56" /><span className="bubble bubble-57" /><span className="bubble bubble-58" /><span className="bubble bubble-59" /><span className="bubble bubble-60" />
        <span className="bubble bubble-61" /><span className="bubble bubble-62" /><span className="bubble bubble-63" /><span className="bubble bubble-64" /><span className="bubble bubble-65" />
        <span className="bubble bubble-66" /><span className="bubble bubble-67" /><span className="bubble bubble-68" /><span className="bubble bubble-69" /><span className="bubble bubble-70" />
        <span className="bubble bubble-71" /><span className="bubble bubble-72" /><span className="bubble bubble-73" /><span className="bubble bubble-74" /><span className="bubble bubble-75" />
        <span className="bubble bubble-76" /><span className="bubble bubble-77" /><span className="bubble bubble-78" /><span className="bubble bubble-79" /><span className="bubble bubble-80" />
        <span className="bubble bubble-81" /><span className="bubble bubble-82" /><span className="bubble bubble-83" /><span className="bubble bubble-84" /><span className="bubble bubble-85" />
        <span className="bubble bubble-86" /><span className="bubble bubble-87" /><span className="bubble bubble-88" /><span className="bubble bubble-89" /><span className="bubble bubble-90" />
        <span className="bubble bubble-91" /><span className="bubble bubble-92" /><span className="bubble bubble-93" /><span className="bubble bubble-94" /><span className="bubble bubble-95" />
        <span className="bubble bubble-96" /><span className="bubble bubble-97" /><span className="bubble bubble-98" /><span className="bubble bubble-99" /><span className="bubble bubble-100" />
        <span className="bubble bubble-101" /><span className="bubble bubble-102" /><span className="bubble bubble-103" /><span className="bubble bubble-104" /><span className="bubble bubble-105" />
        <span className="bubble bubble-106" /><span className="bubble bubble-107" /><span className="bubble bubble-108" /><span className="bubble bubble-109" /><span className="bubble bubble-110" />
        <span className="bubble bubble-111" /><span className="bubble bubble-112" /><span className="bubble bubble-113" /><span className="bubble bubble-114" /><span className="bubble bubble-115" />
        <span className="bubble bubble-116" /><span className="bubble bubble-117" /><span className="bubble bubble-118" /><span className="bubble bubble-119" /><span className="bubble bubble-120" />
        <span className="bubble bubble-121" /><span className="bubble bubble-122" /><span className="bubble bubble-123" /><span className="bubble bubble-124" /><span className="bubble bubble-125" />
        <span className="bubble bubble-126" /><span className="bubble bubble-127" /><span className="bubble bubble-128" /><span className="bubble bubble-129" /><span className="bubble bubble-130" />
        <span className="bubble bubble-131" /><span className="bubble bubble-132" /><span className="bubble bubble-133" /><span className="bubble bubble-134" /><span className="bubble bubble-135" />
        <span className="bubble bubble-136" /><span className="bubble bubble-137" /><span className="bubble bubble-138" /><span className="bubble bubble-139" /><span className="bubble bubble-140" />
      </div>

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      <style>{`
        .photobooth-page .page-title { font-family: var(--font-display); font-weight: 600; margin: 0 0 0.25rem 0; }
        .photobooth-page .page-desc { color: var(--text-muted); font-size: 0.95rem; margin: 0 0 1.5rem 0; }
        .mode-tabs-wrap { margin-bottom: 0; }
        .mode-tabs { display: flex; gap: 0.5rem; margin-bottom: 0; }
        .tab { padding: 0.5rem 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-muted); font-weight: 500; }
        .tab:hover, .tab.active { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
        .photobooth-error { color: #e08888; margin-bottom: 1rem; }
        .photobooth-confirm-overlay {
          position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 100;
        }
        .photobooth-confirm {
          background: var(--bg-elevated); border-radius: var(--radius); padding: 1.5rem; border: 1px solid var(--border); box-shadow: var(--shadow); max-width: 320px;
        }
        .photobooth-confirm p { margin: 0 0 1rem 0; font-size: 1.05rem; }
        .photobooth-confirm-actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }
        .saved-toast { color: var(--accent); font-weight: 600; margin: 0 0 0.5rem 0; font-size: 0.95rem; }
        .photobooth-tabs-and-stage { max-width: 920px; margin: 0 auto; padding-left: 2rem; }
        .photobooth-stage { position: relative; margin-top: 1.25rem; padding: 2rem 1.5rem 2.5rem; border-radius: var(--radius); overflow: hidden; }
        .photobooth-page .photobooth-bubbles {
          position: fixed; left: 0; right: 0; top: 0; bottom: 0; pointer-events: none; z-index: -1;
        }
        .photobooth-page .photobooth-tabs-and-stage { position: relative; z-index: 1; background: var(--bg); }
        .photobooth-page .photobooth-stage { background: var(--bg); }
        .photobooth-bubbles .bubble {
          position: absolute; border-radius: 50%; opacity: 0.45;
        }
        .bubble-1 { width: 72px; height: 72px; background: var(--accent); top: 2%; left: 2%; animation: bubble-up 7s ease-in-out infinite; animation-delay: 0s; }
        .bubble-2 { width: 48px; height: 48px; background: var(--surface); top: 12%; left: 4%; animation: bubble-down 9s ease-in-out infinite; animation-delay: -1.5s; }
        .bubble-3 { width: 64px; height: 64px; background: var(--border); top: 5%; right: 3%; animation: bubble-left 8s ease-in-out infinite; animation-delay: -3s; }
        .bubble-4 { width: 42px; height: 42px; background: var(--accent); top: 22%; right: 2%; animation: bubble-right 6s ease-in-out infinite; animation-delay: -4.5s; }
        .bubble-5 { width: 56px; height: 56px; background: var(--bg-elevated); top: 35%; left: 1%; animation: bubble-up 10s ease-in-out infinite; animation-delay: -2s; opacity: 0.4; }
        .bubble-6 { width: 50px; height: 50px; background: var(--accent); top: 48%; left: 8%; animation: bubble-diag1 8s ease-in-out infinite; animation-delay: -5s; }
        .bubble-7 { width: 38px; height: 38px; background: var(--surface); top: 38%; right: 6%; animation: bubble-down 7s ease-in-out infinite; animation-delay: -6s; }
        .bubble-8 { width: 60px; height: 60px; background: var(--border); top: 55%; left: 0; animation: bubble-right 9s ease-in-out infinite; animation-delay: -0.5s; opacity: 0.42; }
        .bubble-9 { width: 44px; height: 44px; background: var(--accent); top: 8%; left: 55%; animation: bubble-left 6s ease-in-out infinite; animation-delay: -2.2s; opacity: 0.38; }
        .bubble-10 { width: 52px; height: 52px; background: var(--surface); top: 65%; left: 38%; animation: bubble-up 8s ease-in-out infinite; animation-delay: -4s; }
        .bubble-11 { width: 40px; height: 40px; background: var(--border); top: 28%; left: 48%; animation: bubble-diag2 7s ease-in-out infinite; animation-delay: -1s; opacity: 0.4; }
        .bubble-12 { width: 58px; height: 58px; background: var(--bg-elevated); top: 72%; left: 55%; animation: bubble-down 9s ease-in-out infinite; animation-delay: -5.5s; opacity: 0.35; }
        .bubble-13 { width: 46px; height: 46px; background: var(--accent); top: 18%; right: 48%; animation: bubble-right 8s ease-in-out infinite; animation-delay: -3.3s; }
        .bubble-14 { width: 54px; height: 54px; background: var(--surface); top: 42%; left: 48%; animation: bubble-left 7s ease-in-out infinite; animation-delay: -6.2s; opacity: 0.4; }
        .bubble-15 { width: 36px; height: 36px; background: var(--border); top: 50%; left: 58%; animation: bubble-up 6s ease-in-out infinite; animation-delay: -4.8s; }
        .bubble-16 { width: 66px; height: 66px; background: var(--accent); top: 78%; right: 1%; animation: bubble-diag1 10s ease-in-out infinite; animation-delay: -0.8s; opacity: 0.38; }
        .bubble-17 { width: 45px; height: 45px; background: var(--surface); top: 3%; left: 12%; animation: bubble-up 8s ease-in-out infinite; animation-delay: -1s; opacity: 0.4; }
        .bubble-18 { width: 55px; height: 55px; background: var(--accent); bottom: 25%; left: 0; animation: bubble-right 7s ease-in-out infinite; animation-delay: -2.5s; }
        .bubble-19 { width: 35px; height: 35px; background: var(--border); bottom: 15%; left: 5%; animation: bubble-diag1 6s ease-in-out infinite; animation-delay: -4s; opacity: 0.42; }
        .bubble-20 { width: 62px; height: 62px; background: var(--bg-elevated); bottom: 5%; left: 15%; animation: bubble-up 9s ease-in-out infinite; animation-delay: -0.2s; opacity: 0.35; }
        .bubble-21 { width: 40px; height: 40px; background: var(--accent); bottom: 35%; left: 3%; animation: bubble-down 8s ease-in-out infinite; animation-delay: -3.8s; }
        .bubble-22 { width: 50px; height: 50px; background: var(--surface); top: 70%; left: 2%; animation: bubble-left 7s ease-in-out infinite; animation-delay: -5.2s; opacity: 0.4; }
        .bubble-23 { width: 48px; height: 48px; background: var(--border); top: 85%; left: 25%; animation: bubble-diag2 9s ease-in-out infinite; animation-delay: -1.5s; }
        .bubble-24 { width: 38px; height: 38px; background: var(--accent); top: 92%; left: 40%; animation: bubble-up 6s ease-in-out infinite; animation-delay: -4.5s; opacity: 0.38; }
        .bubble-25 { width: 58px; height: 58px; background: var(--surface); bottom: 8%; left: 55%; animation: bubble-right 8s ease-in-out infinite; animation-delay: -2.8s; }
        .bubble-26 { width: 42px; height: 42px; background: var(--border); bottom: 2%; left: 70%; animation: bubble-down 7s ease-in-out infinite; animation-delay: -6s; opacity: 0.4; }
        .bubble-27 { width: 52px; height: 52px; background: var(--accent); top: 88%; right: 25%; animation: bubble-left 9s ease-in-out infinite; animation-delay: -0.8s; opacity: 0.35; }
        .bubble-28 { width: 44px; height: 44px; background: var(--bg-elevated); bottom: 18%; right: 0; animation: bubble-right 6s ease-in-out infinite; animation-delay: -3.2s; }
        .bubble-29 { width: 36px; height: 36px; background: var(--surface); bottom: 8%; right: 8%; animation: bubble-up 7s ease-in-out infinite; animation-delay: -5.5s; opacity: 0.42; }
        .bubble-30 { width: 60px; height: 60px; background: var(--border); top: 75%; right: 4%; animation: bubble-diag1 8s ease-in-out infinite; animation-delay: -1.2s; }
        .bubble-31 { width: 46px; height: 46px; background: var(--accent); top: 95%; right: 15%; animation: bubble-down 9s ease-in-out infinite; animation-delay: -4s; opacity: 0.38; }
        .bubble-32 { width: 54px; height: 54px; background: var(--surface); top: 25%; left: 0; animation: bubble-left 7s ease-in-out infinite; animation-delay: -2.1s; }
        .bubble-33 { width: 34px; height: 34px; background: var(--border); top: 45%; left: 2%; animation: bubble-up 6s ease-in-out infinite; animation-delay: -6.3s; opacity: 0.4; }
        .bubble-34 { width: 56px; height: 56px; background: var(--accent); bottom: 40%; right: 2%; animation: bubble-right 8s ease-in-out infinite; animation-delay: -0.5s; opacity: 0.35; }
        .bubble-35 { width: 40px; height: 40px; background: var(--bg-elevated); top: 60%; right: 0; animation: bubble-down 7s ease-in-out infinite; animation-delay: -3.5s; }
        .bubble-36 { width: 48px; height: 48px; background: var(--surface); top: 82%; left: 8%; animation: bubble-diag2 9s ease-in-out infinite; animation-delay: -2.2s; }
        .bubble-37 { width: 42px; height: 42px; background: var(--border); top: 90%; left: 18%; animation: bubble-up 6s ease-in-out infinite; animation-delay: -5s; opacity: 0.4; }
        .bubble-38 { width: 58px; height: 58px; background: var(--accent); bottom: 12%; right: 12%; animation: bubble-left 8s ease-in-out infinite; animation-delay: -1.8s; opacity: 0.38; }
        .bubble-39 { width: 36px; height: 36px; background: var(--surface); top: 5%; right: 12%; animation: bubble-down 7s ease-in-out infinite; animation-delay: -4.2s; }
        .bubble-40 { width: 50px; height: 50px; background: var(--border); top: 38%; left: 42%; animation: bubble-right 9s ease-in-out infinite; animation-delay: -2.8s; opacity: 0.42; }
        .bubble-41 { width: 44px; height: 44px; background: var(--accent); bottom: 30%; left: 10%; animation: bubble-up 6s ease-in-out infinite; animation-delay: -5.8s; }
        .bubble-42 { width: 52px; height: 52px; background: var(--bg-elevated); top: 68%; right: 8%; animation: bubble-diag1 8s ease-in-out infinite; animation-delay: -0.3s; opacity: 0.35; }
        .bubble-43 { width: 38px; height: 38px; background: var(--surface); bottom: 5%; left: 32%; animation: bubble-down 7s ease-in-out infinite; animation-delay: -3.3s; }
        .bubble-44 { width: 46px; height: 46px; background: var(--border); top: 78%; right: 18%; animation: bubble-left 9s ease-in-out infinite; animation-delay: -6.1s; opacity: 0.4; }
        .bubble-45 { width: 56px; height: 56px; background: var(--accent); bottom: 22%; right: 5%; animation: bubble-right 7s ease-in-out infinite; animation-delay: -1.5s; opacity: 0.38; }
        .bubble-46 { width: 42px; height: 42px; background: var(--surface); top: 8%; right: 8%; animation: bubble-down 8s ease-in-out infinite; animation-delay: -2s; opacity: 0.4; }
        .bubble-47 { width: 48px; height: 48px; background: var(--border); top: 12%; right: 3%; animation: bubble-up 7s ease-in-out infinite; animation-delay: -5s; }
        .bubble-48 { width: 34px; height: 34px; background: var(--accent); bottom: 3%; left: 22%; animation: bubble-left 6s ease-in-out infinite; animation-delay: -3.5s; opacity: 0.38; }
        .bubble-49 { width: 52px; height: 52px; background: var(--bg-elevated); top: 80%; left: 0; animation: bubble-right 9s ease-in-out infinite; animation-delay: -1.2s; opacity: 0.35; }
        .bubble-50 { width: 38px; height: 38px; background: var(--surface); top: 40%; left: 4%; animation: bubble-diag1 7s ease-in-out infinite; animation-delay: -4.8s; }
        .bubble-51 { width: 46px; height: 46px; background: var(--border); top: 98%; left: 5%; animation: bubble-up 8s ease-in-out infinite; animation-delay: -0.5s; opacity: 0.4; }
        .bubble-52 { width: 44px; height: 44px; background: var(--accent); top: 62%; left: 0; animation: bubble-down 7s ease-in-out infinite; animation-delay: -6.2s; }
        .bubble-53 { width: 36px; height: 36px; background: var(--surface); bottom: 38%; left: 6%; animation: bubble-right 6s ease-in-out infinite; animation-delay: -2.3s; opacity: 0.42; }
        .bubble-54 { width: 54px; height: 54px; background: var(--border); top: 50%; left: 2%; animation: bubble-left 9s ease-in-out infinite; animation-delay: -5.5s; }
        .bubble-55 { width: 40px; height: 40px; background: var(--accent); bottom: 10%; left: 42%; animation: bubble-up 7s ease-in-out infinite; animation-delay: -1.8s; opacity: 0.38; }
        .bubble-56 { width: 50px; height: 50px; background: var(--surface); top: 94%; right: 5%; animation: bubble-down 8s ease-in-out infinite; animation-delay: -4s; }
        .bubble-57 { width: 42px; height: 42px; background: var(--border); top: 20%; right: 0; animation: bubble-right 6s ease-in-out infinite; animation-delay: -3s; opacity: 0.4; }
        .bubble-58 { width: 48px; height: 48px; background: var(--accent); bottom: 32%; right: 1%; animation: bubble-left 9s ease-in-out infinite; animation-delay: -0.2s; }
        .bubble-59 { width: 36px; height: 36px; background: var(--bg-elevated); top: 72%; right: 0; animation: bubble-up 7s ease-in-out infinite; animation-delay: -5.8s; opacity: 0.35; }
        .bubble-60 { width: 44px; height: 44px; background: var(--surface); bottom: 5%; right: 22%; animation: bubble-right 8s ease-in-out infinite; animation-delay: -2.5s; }
        .bubble-61 { width: 52px; height: 52px; background: var(--border); top: 35%; right: 4%; animation: bubble-diag2 7s ease-in-out infinite; animation-delay: -4.2s; }
        .bubble-62 { width: 38px; height: 38px; background: var(--accent); top: 88%; right: 0; animation: bubble-left 6s ease-in-out infinite; animation-delay: -6.5s; opacity: 0.4; }
        .bubble-63 { width: 46px; height: 46px; background: var(--surface); bottom: 15%; right: 3%; animation: bubble-up 9s ease-in-out infinite; animation-delay: -1s; }
        .bubble-64 { width: 40px; height: 40px; background: var(--border); top: 55%; right: 0; animation: bubble-down 7s ease-in-out infinite; animation-delay: -3.8s; opacity: 0.42; }
        .bubble-65 { width: 56px; height: 56px; background: var(--accent); top: 6%; right: 6%; animation: bubble-left 8s ease-in-out infinite; animation-delay: -5.2s; opacity: 0.35; }
        .bubble-66 { width: 44px; height: 44px; background: var(--surface); bottom: 28%; left: 0; animation: bubble-right 7s ease-in-out infinite; animation-delay: -2.8s; }
        .bubble-67 { width: 34px; height: 34px; background: var(--border); top: 96%; left: 12%; animation: bubble-down 6s ease-in-out infinite; animation-delay: -4.5s; opacity: 0.4; }
        .bubble-68 { width: 50px; height: 50px; background: var(--accent); top: 65%; right: 2%; animation: bubble-up 9s ease-in-out infinite; animation-delay: -0.8s; }
        .bubble-69 { width: 42px; height: 42px; background: var(--bg-elevated); bottom: 42%; right: 0; animation: bubble-left 8s ease-in-out infinite; animation-delay: -5.5s; opacity: 0.38; }
        .bubble-70 { width: 48px; height: 48px; background: var(--surface); top: 30%; left: 0; animation: bubble-diag1 7s ease-in-out infinite; animation-delay: -3.2s; }
        .bubble-71 { width: 44px; height: 44px; background: var(--accent); bottom: 2%; left: 0; animation: bubble-up 7s ease-in-out infinite; animation-delay: -1s; opacity: 0.5; }
        .bubble-72 { width: 38px; height: 38px; background: var(--surface); bottom: 8%; left: 0; animation: bubble-right 8s ease-in-out infinite; animation-delay: -3s; opacity: 0.48; }
        .bubble-73 { width: 52px; height: 52px; background: var(--border); bottom: 15%; left: 1%; animation: bubble-diag1 9s ease-in-out infinite; animation-delay: -5s; opacity: 0.45; }
        .bubble-74 { width: 36px; height: 36px; background: var(--accent); bottom: 22%; left: 0; animation: bubble-down 6s ease-in-out infinite; animation-delay: -2s; opacity: 0.5; }
        .bubble-75 { width: 46px; height: 46px; background: var(--bg-elevated); bottom: 30%; left: 2%; animation: bubble-up 8s ease-in-out infinite; animation-delay: -4.5s; opacity: 0.42; }
        .bubble-76 { width: 42px; height: 42px; background: var(--surface); bottom: 38%; left: 0; animation: bubble-left 7s ease-in-out infinite; animation-delay: -6s; opacity: 0.48; }
        .bubble-77 { width: 50px; height: 50px; background: var(--accent); bottom: 45%; left: 1%; animation: bubble-right 9s ease-in-out infinite; animation-delay: -0.8s; opacity: 0.45; }
        .bubble-78 { width: 34px; height: 34px; background: var(--border); bottom: 52%; left: 0; animation: bubble-up 6s ease-in-out infinite; animation-delay: -3.5s; opacity: 0.5; }
        .bubble-79 { width: 48px; height: 48px; background: var(--surface); bottom: 60%; left: 2%; animation: bubble-diag2 8s ease-in-out infinite; animation-delay: -5.2s; opacity: 0.48; }
        .bubble-80 { width: 40px; height: 40px; background: var(--accent); bottom: 68%; left: 0; animation: bubble-down 7s ease-in-out infinite; animation-delay: -2.2s; opacity: 0.45; }
        .bubble-81 { width: 54px; height: 54px; background: var(--border); bottom: 75%; left: 1%; animation: bubble-left 9s ease-in-out infinite; animation-delay: -4s; opacity: 0.42; }
        .bubble-82 { width: 38px; height: 38px; background: var(--surface); bottom: 82%; left: 0; animation: bubble-right 6s ease-in-out infinite; animation-delay: -6.2s; opacity: 0.5; }
        .bubble-83 { width: 46px; height: 46px; background: var(--accent); bottom: 90%; left: 2%; animation: bubble-up 8s ease-in-out infinite; animation-delay: -1.5s; opacity: 0.48; }
        .bubble-84 { width: 42px; height: 42px; background: var(--bg-elevated); bottom: 96%; left: 0; animation: bubble-down 7s ease-in-out infinite; animation-delay: -3.8s; opacity: 0.45; }
        .bubble-85 { width: 36px; height: 36px; background: var(--border); bottom: 5%; left: 4%; animation: bubble-left 8s ease-in-out infinite; animation-delay: -5.5s; opacity: 0.5; }
        .bubble-86 { width: 50px; height: 50px; background: var(--accent); bottom: 12%; left: 3%; animation: bubble-right 9s ease-in-out infinite; animation-delay: -0.2s; opacity: 0.48; }
        .bubble-87 { width: 44px; height: 44px; background: var(--surface); bottom: 20%; left: 0; animation: bubble-up 6s ease-in-out infinite; animation-delay: -2.8s; opacity: 0.5; }
        .bubble-88 { width: 32px; height: 32px; background: var(--border); bottom: 28%; left: 4%; animation: bubble-diag1 7s ease-in-out infinite; animation-delay: -4.5s; opacity: 0.48; }
        .bubble-89 { width: 48px; height: 48px; background: var(--surface); bottom: 35%; left: 1%; animation: bubble-down 8s ease-in-out infinite; animation-delay: -6s; opacity: 0.45; }
        .bubble-90 { width: 40px; height: 40px; background: var(--accent); bottom: 42%; left: 0; animation: bubble-left 9s ease-in-out infinite; animation-delay: -1.2s; opacity: 0.5; }
        .bubble-91 { width: 44px; height: 44px; background: var(--accent); top: 45%; left: 42%; animation: bubble-up 7s ease-in-out infinite; animation-delay: -3s; opacity: 0.5; }
        .bubble-92 { width: 38px; height: 38px; background: var(--surface); top: 52%; left: 55%; animation: bubble-left 8s ease-in-out infinite; animation-delay: -5s; opacity: 0.48; }
        .bubble-93 { width: 52px; height: 52px; background: var(--border); top: 48%; left: 35%; animation: bubble-right 9s ease-in-out infinite; animation-delay: -2s; opacity: 0.45; }
        .bubble-94 { width: 36px; height: 36px; background: var(--accent); bottom: 25%; right: 2%; animation: bubble-diag2 6s ease-in-out infinite; animation-delay: -4.2s; opacity: 0.5; }
        .bubble-95 { width: 46px; height: 46px; background: var(--bg-elevated); bottom: 32%; right: 0; animation: bubble-up 8s ease-in-out infinite; animation-delay: -6.2s; opacity: 0.42; }
        .bubble-96 { width: 42px; height: 42px; background: var(--surface); bottom: 40%; right: 1%; animation: bubble-down 7s ease-in-out infinite; animation-delay: -0.5s; opacity: 0.48; }
        .bubble-97 { width: 50px; height: 50px; background: var(--accent); bottom: 48%; right: 0; animation: bubble-left 9s ease-in-out infinite; animation-delay: -2.8s; opacity: 0.45; }
        .bubble-98 { width: 34px; height: 34px; background: var(--border); bottom: 55%; right: 2%; animation: bubble-right 6s ease-in-out infinite; animation-delay: -5s; opacity: 0.5; }
        .bubble-99 { width: 48px; height: 48px; background: var(--surface); bottom: 62%; right: 0; animation: bubble-up 8s ease-in-out infinite; animation-delay: -1.5s; opacity: 0.48; }
        .bubble-100 { width: 40px; height: 40px; background: var(--accent); bottom: 70%; right: 1%; animation: bubble-diag1 7s ease-in-out infinite; animation-delay: -3.8s; opacity: 0.5; }
        .bubble-101 { width: 54px; height: 54px; background: var(--border); bottom: 78%; right: 0; animation: bubble-down 9s ease-in-out infinite; animation-delay: -6s; opacity: 0.42; }
        .bubble-102 { width: 38px; height: 38px; background: var(--surface); bottom: 85%; right: 2%; animation: bubble-left 6s ease-in-out infinite; animation-delay: -4s; opacity: 0.48; }
        .bubble-103 { width: 46px; height: 46px; background: var(--accent); bottom: 92%; right: 0; animation: bubble-right 8s ease-in-out infinite; animation-delay: -2.2s; opacity: 0.5; }
        .bubble-104 { width: 42px; height: 42px; background: var(--bg-elevated); bottom: 98%; right: 1%; animation: bubble-up 7s ease-in-out infinite; animation-delay: -5.5s; opacity: 0.45; }
        .bubble-105 { width: 36px; height: 36px; background: var(--border); bottom: 6%; right: 4%; animation: bubble-down 8s ease-in-out infinite; animation-delay: -0.8s; opacity: 0.5; }
        .bubble-106 { width: 50px; height: 50px; background: var(--surface); bottom: 14%; right: 3%; animation: bubble-left 9s ease-in-out infinite; animation-delay: -3.2s; opacity: 0.48; }
        .bubble-107 { width: 44px; height: 44px; background: var(--accent); bottom: 22%; right: 0; animation: bubble-right 6s ease-in-out infinite; animation-delay: -5.8s; opacity: 0.5; }
        .bubble-108 { width: 32px; height: 32px; background: var(--surface); bottom: 30%; right: 4%; animation: bubble-up 7s ease-in-out infinite; animation-delay: -2s; opacity: 0.48; }
        .bubble-109 { width: 48px; height: 48px; background: var(--border); bottom: 38%; right: 1%; animation: bubble-diag2 8s ease-in-out infinite; animation-delay: -4.5s; opacity: 0.45; }
        .bubble-110 { width: 40px; height: 40px; background: var(--accent); bottom: 46%; right: 0; animation: bubble-down 9s ease-in-out infinite; animation-delay: -6.5s; opacity: 0.5; }
        .bubble-111 { width: 58px; height: 58px; background: var(--accent); top: 96%; left: 8%; animation: bubble-up 8s ease-in-out infinite; animation-delay: -1s; opacity: 0.48; }
        .bubble-112 { width: 46px; height: 46px; background: var(--surface); top: 94%; left: 15%; animation: bubble-down 7s ease-in-out infinite; animation-delay: -3.5s; opacity: 0.5; }
        .bubble-113 { width: 42px; height: 42px; background: var(--border); top: 98%; left: 22%; animation: bubble-left 9s ease-in-out infinite; animation-delay: -5.2s; opacity: 0.48; }
        .bubble-114 { width: 52px; height: 52px; background: var(--accent); top: 92%; left: 30%; animation: bubble-right 6s ease-in-out infinite; animation-delay: -2.2s; opacity: 0.45; }
        .bubble-115 { width: 38px; height: 38px; background: var(--surface); top: 96%; left: 38%; animation: bubble-up 8s ease-in-out infinite; animation-delay: -4.8s; opacity: 0.5; }
        .bubble-116 { width: 44px; height: 44px; background: var(--border); top: 94%; right: 35%; animation: bubble-down 7s ease-in-out infinite; animation-delay: -0.5s; opacity: 0.48; }
        .bubble-117 { width: 50px; height: 50px; background: var(--accent); top: 98%; right: 28%; animation: bubble-left 9s ease-in-out infinite; animation-delay: -3s; opacity: 0.45; }
        .bubble-118 { width: 36px; height: 36px; background: var(--surface); top: 92%; right: 20%; animation: bubble-right 8s ease-in-out infinite; animation-delay: -5.5s; opacity: 0.5; }
        .bubble-119 { width: 48px; height: 48px; background: var(--border); top: 96%; right: 12%; animation: bubble-up 6s ease-in-out infinite; animation-delay: -2.8s; opacity: 0.48; }
        .bubble-120 { width: 42px; height: 42px; background: var(--accent); top: 94%; right: 5%; animation: bubble-down 7s ease-in-out infinite; animation-delay: -6s; opacity: 0.5; }
        .bubble-121 { width: 46px; height: 46px; background: var(--surface); top: 28%; left: 25%; animation: bubble-up 8s ease-in-out infinite; animation-delay: -1s; opacity: 0.48; }
        .bubble-122 { width: 38px; height: 38px; background: var(--accent); top: 35%; left: 38%; animation: bubble-down 7s ease-in-out infinite; animation-delay: -3.5s; opacity: 0.45; }
        .bubble-123 { width: 52px; height: 52px; background: var(--border); top: 42%; left: 52%; animation: bubble-diag1 9s ease-in-out infinite; animation-delay: -5s; opacity: 0.42; }
        .bubble-124 { width: 44px; height: 44px; background: var(--accent); top: 38%; left: 65%; animation: bubble-left 8s ease-in-out infinite; animation-delay: -2s; opacity: 0.48; }
        .bubble-125 { width: 36px; height: 36px; background: var(--surface); top: 32%; left: 78%; animation: bubble-right 6s ease-in-out infinite; animation-delay: -4.5s; opacity: 0.5; }
        .bubble-126 { width: 50px; height: 50px; background: var(--border); top: 48%; left: 22%; animation: bubble-down 9s ease-in-out infinite; animation-delay: -0.8s; opacity: 0.45; }
        .bubble-127 { width: 42px; height: 42px; background: var(--accent); top: 55%; left: 35%; animation: bubble-up 7s ease-in-out infinite; animation-delay: -3.2s; opacity: 0.48; }
        .bubble-128 { width: 48px; height: 48px; background: var(--surface); top: 52%; left: 48%; animation: bubble-diag2 8s ease-in-out infinite; animation-delay: -5.8s; opacity: 0.45; }
        .bubble-129 { width: 40px; height: 40px; background: var(--border); top: 58%; left: 62%; animation: bubble-left 6s ease-in-out infinite; animation-delay: -2.5s; opacity: 0.5; }
        .bubble-130 { width: 54px; height: 54px; background: var(--accent); top: 50%; left: 75%; animation: bubble-right 9s ease-in-out infinite; animation-delay: -4s; opacity: 0.42; }
        .bubble-131 { width: 44px; height: 44px; background: var(--surface); top: 62%; left: 28%; animation: bubble-up 8s ease-in-out infinite; animation-delay: -1.5s; opacity: 0.48; }
        .bubble-132 { width: 38px; height: 38px; background: var(--border); top: 68%; left: 42%; animation: bubble-down 7s ease-in-out infinite; animation-delay: -6s; opacity: 0.45; }
        .bubble-133 { width: 46px; height: 46px; background: var(--accent); top: 65%; left: 55%; animation: bubble-diag1 9s ease-in-out infinite; animation-delay: -3.8s; opacity: 0.48; }
        .bubble-134 { width: 42px; height: 42px; background: var(--bg-elevated); top: 70%; left: 68%; animation: bubble-left 7s ease-in-out infinite; animation-delay: -0.5s; opacity: 0.42; }
        .bubble-135 { width: 50px; height: 50px; background: var(--surface); top: 25%; left: 45%; animation: bubble-right 8s ease-in-out infinite; animation-delay: -4.2s; opacity: 0.45; }
        .bubble-136 { width: 36px; height: 36px; background: var(--accent); top: 45%; left: 30%; animation: bubble-up 6s ease-in-out infinite; animation-delay: -2.8s; opacity: 0.5; }
        .bubble-137 { width: 48px; height: 48px; background: var(--border); top: 40%; left: 58%; animation: bubble-down 9s ease-in-out infinite; animation-delay: -5.5s; opacity: 0.45; }
        .bubble-138 { width: 40px; height: 40px; background: var(--surface); top: 60%; left: 48%; animation: bubble-diag2 7s ease-in-out infinite; animation-delay: -1.2s; opacity: 0.48; }
        .bubble-139 { width: 44px; height: 44px; background: var(--accent); top: 33%; left: 62%; animation: bubble-left 8s ease-in-out infinite; animation-delay: -3.5s; opacity: 0.45; }
        .bubble-140 { width: 52px; height: 52px; background: var(--border); top: 55%; left: 72%; animation: bubble-right 9s ease-in-out infinite; animation-delay: -6.2s; opacity: 0.42; }
        @keyframes bubble-up {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(4px, -12px); }
        }
        @keyframes bubble-down {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(-6px, 10px); }
        }
        @keyframes bubble-left {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(-14px, 3px); }
        }
        @keyframes bubble-right {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(12px, -4px); }
        }
        @keyframes bubble-diag1 {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(10px, -8px); }
        }
        @keyframes bubble-diag2 {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(-8px, 10px); }
        }
        .photobooth-layout { position: relative; z-index: 1; display: flex; gap: 1.5rem; align-items: flex-start; flex-wrap: wrap; max-width: 900px; margin: 0 auto; }
        .photobooth-area { flex: 1 1 320px; min-width: 0; max-width: 400px; }
        .photobooth-gallery {
          flex: 0 1 260px; min-width: 220px; background: transparent; border: none;
          border-radius: 0; padding: 1rem; max-height: 70vh; display: flex; flex-direction: column; overflow: hidden;
        }
        .photobooth-gallery-title { font-family: var(--font-display); font-size: 1.1rem; margin: 0 0 0.75rem 0; color: var(--text); }
        .photobooth-gallery-undo { margin-bottom: 0.5rem; }
        .photobooth-gallery-undo .btn-undo { font-size: 0.85rem; padding: 0.4rem 0.75rem; }
        .photobooth-gallery-empty { font-size: 0.9rem; color: var(--text-muted); margin: 0; }
        .photobooth-gallery-list { overflow-x: auto; overflow-y: hidden; flex: 1; min-height: 0; display: flex; flex-direction: row; flex-wrap: wrap; gap: 0.75rem; align-content: flex-start; }
        .photobooth-gallery-item { background: transparent; border-radius: var(--radius-sm); overflow: hidden; border: none; flex: 0 0 auto; width: 100px; }
        .photobooth-gallery-item.expanded { min-width: 100px; }
        .photobooth-gallery-thumb { cursor: pointer; position: relative; display: block; }
        .photobooth-gallery-thumb img { width: 100%; aspect-ratio: 1; object-fit: cover; display: block; border-radius: 0; }
        .photobooth-gallery-type {
          position: absolute; bottom: 4px; left: 4px; right: 4px; font-size: 0.65rem; font-weight: 600; color: #fff;
          background: rgba(0,0,0,0.5); border-radius: 4px; padding: 2px 4px; text-align: center;
        }
        .photobooth-gallery-detail { padding: 0.5rem 0 0; }
        .photobooth-gallery-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .photobooth-gallery-actions .btn-secondary { padding: 0.4rem 0.75rem; font-size: 0.85rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: transparent; color: var(--text); text-decoration: none; }
        .camera-wrap { position: relative; border-radius: var(--radius); overflow: hidden; background: var(--surface); margin-bottom: 1rem; aspect-ratio: 4/3; }
        .camera-wrap video { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); }
        .strip-countdown {
          position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
          background: rgba(0,0,0,0.4); color: #fff; font-size: 4rem; font-weight: 700;
          font-family: var(--font-sans); text-shadow: 0 0 20px rgba(0,0,0,0.5);
          animation: strip-countdown-pulse 1s ease-in-out;
        }
        @keyframes strip-countdown-pulse {
          0% { opacity: 0; transform: scale(0.5); }
          20% { opacity: 1; transform: scale(1.1); }
          100% { opacity: 1; transform: scale(1); }
        }
        .strip-controls { margin-top: 0.5rem; }
        .strip-progress { margin: 0 0 0.5rem 0; font-size: 0.95rem; color: var(--text-muted); text-align: center; }
        .strip-buttons { display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: center; align-items: center; }
        .strip-buttons .btn-capture { flex: 1; min-width: 120px; }
        .btn-capture { display: block; width: 100%; padding: 0.75rem; border-radius: var(--radius-sm); background: var(--accent); color: var(--bg); border: none; font-weight: 600; font-size: 1rem; }
        .btn-capture:disabled { opacity: 0.5; cursor: not-allowed; }
        .result-wrap { text-align: center; }
        .result-wrap img { max-width: 100%; border-radius: var(--radius); box-shadow: var(--shadow); margin-bottom: 1rem; }
        .result-actions { display: flex; gap: 0.75rem; justify-content: center; flex-wrap: wrap; margin-top: 1rem; }
        .btn-primary { padding: 0.5rem 1rem; border-radius: var(--radius-sm); background: var(--accent); color: var(--bg); border: none; font-weight: 500; text-decoration: none; display: inline-block; }
        .btn-secondary { padding: 0.5rem 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border); background: transparent; color: var(--text); }
        .booth-result { text-align: center; }
        .booth-machine {
          position: relative;
          width: 100%;
          max-width: 200px;
          margin: 0 auto;
          background: linear-gradient(180deg, #2a2a2a 0%, #1a1a1a 100%);
          border-radius: 20px 20px 12px 12px;
          padding: 16px 14px 10px;
          box-shadow: inset 0 2px 8px rgba(255,255,255,0.06), 0 8px 24px rgba(0,0,0,0.5);
          border: 2px solid #333;
        }
        .booth-curtain {
          height: 10px;
          background: linear-gradient(90deg, #4a2c2a 0%, #5a3532 50%, #4a2c2a 100%);
          border-radius: 4px;
          margin-bottom: 12px;
          box-shadow: inset 0 1px 2px rgba(0,0,0,0.3);
        }
        .booth-slot {
          background: #0a0a0a;
          border-radius: 4px;
          padding: 4px 6px;
          min-height: 12px;
          overflow: visible;
          position: relative;
          box-shadow: inset 0 2px 8px rgba(0,0,0,0.8);
        }
        .booth-strip {
          display: flex;
          justify-content: center;
          transform: translateY(-100%);
          opacity: 0.98;
          transition: transform 1s cubic-bezier(0.34, 1.2, 0.64, 1), opacity 0.3s ease;
          filter: drop-shadow(0 6px 16px rgba(0,0,0,0.45));
        }
        .booth-strip-out {
          transform: translateY(0);
        }
        .booth-strip img {
          display: block;
          max-width: 100%;
          height: auto;
          border-radius: 2px;
        }
        .decorate-view { text-align: center; }
        .decorate-title { font-family: var(--font-display); font-size: 1.2rem; color: var(--accent); margin: 0 0 1rem 0; }
        .strip-preview-wrap {
          position: relative; display: inline-block; max-width: 200px; margin-bottom: 1rem;
          border-radius: var(--radius-sm); overflow: visible;
        }
        .strip-preview-wrap img { display: block; width: 100%; height: auto; border-radius: 4px; }
        .sticker-overlay {
          position: absolute; transform: translate(-50%, -50%);
          cursor: grab; user-select: none; touch-action: none;
          padding: 4px;
        }
        .sticker-overlay:active { cursor: grabbing; }
        .sticker-overlay.selected { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 8px; }
        .sticker-emoji { font-size: 2rem; line-height: 1; display: block; }
        .sticker-remove {
          position: absolute; top: -6px; right: -6px; width: 22px; height: 22px;
          border-radius: 50%; border: none; background: var(--accent); color: #fff;
          font-size: 1rem; line-height: 1; padding: 0; cursor: pointer;
        }
        .sticker-palette-box {
          margin-bottom: 1rem; padding: 1.25rem; background: var(--surface);
          border: 1px solid var(--border); border-radius: var(--radius);
          box-shadow: 0 2px 12px rgba(0,0,0,0.06); max-width: 320px; margin-left: auto; margin-right: auto;
        }
        .sticker-palette { display: flex; flex-direction: column; gap: 1rem; text-align: left; max-height: 280px; overflow-y: auto; }
        .sticker-category { display: flex; flex-direction: column; gap: 0.35rem; }
        .sticker-category-label { font-size: 0.8rem; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.04em; }
        .sticker-category-btns { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.4rem; }
        .sticker-btn {
          width: 100%; aspect-ratio: 1; max-width: 48px; max-height: 48px; margin: 0 auto;
          border-radius: 12px; border: 2px solid var(--border);
          background: var(--bg-elevated); font-size: 1.5rem; cursor: pointer;
          transition: transform 0.2s, box-shadow 0.2s; display: flex; align-items: center; justify-content: center;
        }
        .sticker-btn:hover { transform: scale(1.08); box-shadow: 0 4px 12px var(--accent-shadow); }
        .decorate-actions { display: flex; gap: 0.75rem; justify-content: center; flex-wrap: wrap; }
      `}</style>
    </div>
  )
}
