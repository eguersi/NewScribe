import type { SceneElement } from '@shared/project'

export function sourceSize(image: CanvasImageSource): { width: number; height: number } {
  if (image instanceof HTMLImageElement) {
    return { width: image.naturalWidth || image.width, height: image.naturalHeight || image.height }
  }
  if (image instanceof HTMLVideoElement) {
    return { width: image.videoWidth, height: image.videoHeight }
  }
  if (image instanceof ImageBitmap) return { width: image.width, height: image.height }
  const sized = image as { width?: number; height?: number }
  return { width: sized.width ?? 1, height: sized.height ?? 1 }
}

export function clipImageCrop(
  ctx: CanvasRenderingContext2D,
  element: SceneElement
): void {
  const crop = element.crop
  if (!crop) return
  ctx.beginPath()
  ctx.rect(
    -element.width / 2 + crop.x * element.width,
    -element.height / 2 + crop.y * element.height,
    Math.max(0.001, crop.width * element.width),
    Math.max(0.001, crop.height * element.height)
  )
  ctx.clip()
}

export function drawCroppedImage(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  element: SceneElement
): void {
  const crop = element.crop
  if (!crop) {
    ctx.drawImage(image, -element.width / 2, -element.height / 2, element.width, element.height)
    return
  }
  ctx.save()
  clipImageCrop(ctx, element)
  ctx.drawImage(image, -element.width / 2, -element.height / 2, element.width, element.height)
  ctx.restore()
}

/** Draw an optional outline around an image element in its local coordinate space. */
export function drawImageOutline(ctx: CanvasRenderingContext2D, element: SceneElement): void {
  const outline = element.imageOutline
  if (!outline?.enabled || outline.width <= 0) return

  ctx.save()
  ctx.strokeStyle = outline.color
  ctx.lineWidth = outline.width
  ctx.lineJoin = 'miter'
  ctx.strokeRect(-element.width / 2, -element.height / 2, element.width, element.height)
  ctx.restore()
}
