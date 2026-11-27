import { useRef, useState } from 'react'
import type { ImageCrop, SceneElement } from '@shared/project'
import { Icon } from './Icon'

const FULL: ImageCrop = { x: 0, y: 0, width: 1, height: 1 }
const MIN = 0.04

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function round(value: number): number {
  return Math.round(value * 10000) / 10000
}

type Mode = 'move' | 'nw' | 'ne' | 'sw' | 'se'

export function CropDialog({
  element,
  imageUrl,
  onCancel,
  onApply
}: {
  element: SceneElement
  imageUrl: string
  onCancel: () => void
  onApply: (crop: ImageCrop | undefined) => void
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{
    mode: Mode
    startX: number
    startY: number
    crop: ImageCrop
  } | null>(null)
  const [crop, setCrop] = useState<ImageCrop>(() => element.crop ?? FULL)

  const begin = (mode: Mode) => (event: React.PointerEvent<HTMLElement>): void => {
    event.preventDefault()
    event.stopPropagation()
    dragRef.current = {
      mode,
      startX: event.clientX,
      startY: event.clientY,
      crop: { ...crop }
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const move = (event: React.PointerEvent<HTMLDivElement>): void => {
    const drag = dragRef.current
    const stage = stageRef.current
    if (!drag || !stage) return
    const bounds = stage.getBoundingClientRect()
    if (bounds.width <= 0 || bounds.height <= 0) return
    const dx = (event.clientX - drag.startX) / bounds.width
    const dy = (event.clientY - drag.startY) / bounds.height
    const base = drag.crop

    if (drag.mode === 'move') {
      setCrop({
        ...base,
        x: round(clamp(base.x + dx, 0, 1 - base.width)),
        y: round(clamp(base.y + dy, 0, 1 - base.height))
      })
      return
    }

    let left = base.x
    let top = base.y
    let right = base.x + base.width
    let bottom = base.y + base.height
    if (drag.mode.includes('w')) left = clamp(base.x + dx, 0, right - MIN)
    if (drag.mode.includes('e')) right = clamp(base.x + base.width + dx, left + MIN, 1)
    if (drag.mode.includes('n')) top = clamp(base.y + dy, 0, bottom - MIN)
    if (drag.mode.includes('s')) bottom = clamp(base.y + base.height + dy, top + MIN, 1)
    setCrop({ x: round(left), y: round(top), width: round(right - left), height: round(bottom - top) })
  }

  const end = (): void => {
    dragRef.current = null
  }

  const isFull =
    crop.x <= 0.0001 &&
    crop.y <= 0.0001 &&
    crop.width >= 0.9999 &&
    crop.height >= 0.9999

  return (
    <div className="modal-backdrop">
      <div className="modal crop-modal">
        <div className="modal-head">
          <h2>裁剪图片</h2>
          <button className="icon-btn" onClick={onCancel} aria-label="关闭">
            <Icon name="close" />
          </button>
        </div>
        <p className="hint small">非破坏性裁剪：只改变画面显示和导出，不修改原图文件。</p>
        <div className="crop-stage" ref={stageRef} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
          {imageUrl ? <img src={imageUrl} alt="" draggable={false} /> : <div className="crop-missing">图片素材不可用</div>}
          <div
            className="crop-box"
            style={{
              left: `${crop.x * 100}%`,
              top: `${crop.y * 100}%`,
              width: `${crop.width * 100}%`,
              height: `${crop.height * 100}%`
            }}
            onPointerDown={begin('move')}
          >
            <span className="crop-handle nw" onPointerDown={begin('nw')} />
            <span className="crop-handle ne" onPointerDown={begin('ne')} />
            <span className="crop-handle sw" onPointerDown={begin('sw')} />
            <span className="crop-handle se" onPointerDown={begin('se')} />
          </div>
        </div>
        <div className="crop-readout">
          <span>X {Math.round(crop.x * 100)}%</span>
          <span>Y {Math.round(crop.y * 100)}%</span>
          <span>宽 {Math.round(crop.width * 100)}%</span>
          <span>高 {Math.round(crop.height * 100)}%</span>
        </div>
        <div className="modal-actions">
          <button className="tool-btn" onClick={() => setCrop(FULL)}>全图</button>
          <button className="tool-btn" onClick={onCancel}>取消</button>
          <button className="tool-btn primary" onClick={() => onApply(isFull ? undefined : crop)}>应用裁剪</button>
        </div>
      </div>
    </div>
  )
}
