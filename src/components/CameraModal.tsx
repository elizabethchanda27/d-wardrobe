import { useEffect, useRef, useState } from 'react'

interface CameraModalProps {
  open: boolean
  onCapture: (imageData: string) => void
  onClose: () => void
  title?: string
}

export default function CameraModal({ open, onCapture, onClose, title = 'Take photo' }: CameraModalProps) {
  const [error, setError] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    const getStream = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: 640, height: 480 },
        })
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.play().catch(() => {})
        }
      } catch {
        setError('Camera access needed. Allow camera and try again.')
      }
    }
    getStream()
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [open])

  const handleCapture = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !video.videoWidth) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    ctx.drawImage(video, 0, 0)
    onCapture(canvas.toDataURL('image/png'))
    onClose()
  }

  if (!open) return null

  return (
    <div className="camera-modal-overlay" onClick={onClose}>
      <div className="camera-modal card" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {error ? (
          <p className="camera-modal-error">{error}</p>
        ) : (
          <div className="camera-modal-video-wrap">
            <video ref={videoRef} autoPlay playsInline muted />
          </div>
        )}
        <canvas ref={canvasRef} style={{ display: 'none' }} />
        <div className="camera-modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={handleCapture}
            disabled={!!error}
          >
            Capture
          </button>
        </div>
      </div>
      <style>{`
        .camera-modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.7); display: flex; align-items: center; justify-content: center; z-index: 30; padding: 1rem; }
        .camera-modal { max-width: 420px; width: 100%; }
        .camera-modal h3 { margin: 0 0 1rem 0; font-size: 1.1rem; }
        .camera-modal-error { color: #e08888; margin: 0 0 1rem 0; font-size: 0.9rem; }
        .camera-modal-video-wrap { width: 100%; aspect-ratio: 4/3; background: #1a1a1a; border-radius: 8px; overflow: hidden; margin-bottom: 1rem; }
        .camera-modal-video-wrap video { width: 100%; height: 100%; object-fit: cover; display: block; }
        .camera-modal-actions { display: flex; gap: 0.75rem; justify-content: flex-end; }
        .btn-primary { padding: 0.5rem 1rem; border-radius: 8px; background: var(--accent); color: var(--bg); border: none; font-weight: 500; cursor: pointer; }
        .btn-secondary { padding: 0.5rem 1rem; border-radius: 8px; border: 1px solid var(--border); background: transparent; color: var(--text); cursor: pointer; }
      `}</style>
    </div>
  )
}
