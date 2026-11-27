import type { SceneElement } from '@shared/project'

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
