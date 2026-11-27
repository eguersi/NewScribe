import type { Project, SceneElement } from '@shared/project'
import type { Timeline } from '@shared/timeline'

const cache = new Map<string, HTMLVideoElement>()
const readiness = new WeakSet<HTMLVideoElement>()

function sourceUrl(source: string): string {
  if (/^(https?:|file:|blob:|data:)/i.test(source)) return source
  const normalized = source.replace(/\\/g, '/').replace(/^\/+/, '')
  return `file:///${normalized}`
}

function mimeForVideo(source: string): string {
  const ext = source.split(/[?#]/)[0].split('.').pop()?.toLowerCase()
  if (ext === 'webm') return 'video/webm'
  if (ext === 'ogv') return 'video/ogg'
  if (ext === 'mov') return 'video/quicktime'
  return 'video/mp4'
}

function getVideo(source: string): HTMLVideoElement {
  const existing = cache.get(source)
  if (existing) return existing
  const video = document.createElement('video')
  const isRemote = /^https?:/i.test(source)
  if (isRemote) video.crossOrigin = 'anonymous'
  video.preload = 'auto'
  video.playsInline = true
  video.muted = true
  video.loop = false
  const src = sourceUrl(source)
  if (/^(https?:|blob:|data:|file:)/i.test(source)) {
    video.src = src
    video.load()
  } else {
    // 本地路径在开发模式下不能直接以 file:// 载入；读成临时 Blob 仅供播放，
    // 工程和 .nspkg 仍然只保存路径。
    void window.newscribe.fs
      .readBinary(source)
      .then((bytes) => {
        const blob = new Blob([bytes], { type: mimeForVideo(source) })
        video.src = URL.createObjectURL(blob)
        video.load()
      })
      .catch(() => {
        window.dispatchEvent(new Event('newscribe:video-ready'))
      })
  }
  if (!readiness.has(video)) {
    readiness.add(video)
    const notify = (): void => {
      window.dispatchEvent(new Event('newscribe:video-ready'))
    }
    video.addEventListener('loadeddata', notify, { once: true })
    video.addEventListener('canplay', notify, { once: true })
    video.addEventListener('error', notify, { once: true })
  }
  cache.set(source, video)
  return video
}

export function videoLocalTime(
  element: SceneElement,
  timeline: Timeline,
  sceneTime: number
): number {
  const spec = element.video
  if (!spec) return 0
  const start = timeline.timing[element.id]?.appearStart ?? 0
  const offset = Math.max(0, sceneTime - start) + Math.max(0, spec.start)
  const stopAt =
    spec.stopMode === 'hold-end'
      ? timeline.timing[element.id]?.holdEnd
      : spec.stopMode === 'transition'
        ? timeline.timing[element.id]?.disappearStart
        : undefined
  const sceneOffset = stopAt === undefined
    ? offset - Math.max(0, spec.start)
    : Math.min(offset - Math.max(0, spec.start), Math.max(0, stopAt - start))
  const limited = sceneOffset + Math.max(0, spec.start)
  const duration = getVideo(spec.source).duration
  if (Number.isFinite(duration) && duration > 0) {
    if (spec.loop) return limited % duration
    return Math.min(duration, limited)
  }
  return limited
}

export function drawVideoElement(
  ctx: CanvasRenderingContext2D,
  element: SceneElement,
  localTime: number
): boolean {
  const spec = element.video
  if (!spec) return false
  const video = getVideo(spec.source)
  video.muted = spec.muted
  video.volume = Math.max(0, Math.min(1, spec.volume))
  video.loop = spec.loop
  if (video.readyState < 2) return false

  const duration = video.duration
  const time = Number.isFinite(duration) && duration > 0
    ? spec.loop ? localTime % duration : Math.min(duration, Math.max(0, localTime))
    : Math.max(0, localTime)
  if (Math.abs(video.currentTime - time) > 0.08) {
    try {
      video.currentTime = time
    } catch {
      // 元数据尚未就绪
    }
  }

  const vw = video.videoWidth || 1
  const vh = video.videoHeight || 1
  let dx = -element.width / 2
  let dy = -element.height / 2
  let dw = element.width
  let dh = element.height
  if (spec.fit !== 'stretch') {
    const scale = spec.fit === 'cover'
      ? Math.max(element.width / vw, element.height / vh)
      : Math.min(element.width / vw, element.height / vh)
    dw = vw * scale
    dh = vh * scale
    dx = -dw / 2
    dy = -dh / 2
  }
  try {
    ctx.drawImage(video, dx, dy, dw, dh)
    return true
  } catch {
    return false
  }
}

function waitForSeek(video: HTMLVideoElement): Promise<void> {
  if (video.readyState < 1) {
    return new Promise((resolve) => {
      const done = (): void => resolve()
      video.addEventListener('loadedmetadata', done, { once: true })
      video.addEventListener('error', done, { once: true })
      window.setTimeout(done, 1500)
    })
  }
  return Promise.resolve()
}

/** Export uses this before rendering each frame so drawImage sees the right frame. */
export async function seekVideoElements(
  project: Project,
  timeline: Timeline,
  time: number
): Promise<void> {
  for (const element of project.elements) {
    if (element.kind !== 'video' || !element.video) continue
    const video = getVideo(element.video.source)
    await waitForSeek(video)
    const target = videoLocalTime(element, timeline, time)
    if (Math.abs(video.currentTime - target) < 0.02) continue
    video.pause()
    await new Promise<void>((resolve) => {
      let settled = false
      const done = (): void => {
        if (settled) return
        settled = true
        video.removeEventListener('seeked', done)
        resolve()
      }
      video.addEventListener('seeked', done, { once: true })
      try {
        video.currentTime = target
      } catch {
        done()
      }
      window.setTimeout(done, 800)
    })
  }
}
