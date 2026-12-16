/**
 * Draw primitives for the magnified VAR review (decisions O2–O4).
 *
 * In the magnified view one meter can span hundreds of pixels. drawPlayer's
 * markers would grow into huge discs that hide the very gap being measured.
 * These primitives draw in screen space (CSS px) at a constant size instead:
 * a thin outline, plus a crosshair on the exact center point the engine
 * measures from. The caller passes coordinates already projected to the screen.
 */

/** Matches drawPlayer.ts PLAYER_COLORS, so teams keep their colors when magnified. */
const TEAM_COLORS = {
  attacker: '#2563EB',
  defender: '#DC2626',
  goalkeeper: '#FACC15',
  ball: '#FFFFFF',
} as const

/** Matches drawVARLines.ts. */
export const REFERENCE_COLOR = '#FB923C'
export const ATTACKER_LINE_COLOR = '#38BDF8'

export type ReviewMarkerKind = keyof typeof TEAM_COLORS

export interface ReviewMarker {
  x: number
  y: number
  kind: ReviewMarkerKind
  /** Shirt number, drawn beside the marker so it never covers the center. */
  label?: string
  /** The two measured points get a stronger outline and a crosshair. */
  measured: boolean
}

const RADIUS = 15
const CROSSHAIR = 10

export function drawReviewMarker(ctx: CanvasRenderingContext2D, marker: ReviewMarker): void {
  const { x, y, kind, label, measured } = marker
  const color = TEAM_COLORS[kind]
  const radius = kind === 'ball' ? 8 : RADIUS

  ctx.save()
  ctx.globalAlpha *= measured ? 1 : 0.55

  // A translucent body keeps the grass and the lines visible through the marker.
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fillStyle = kind === 'ball' ? 'rgba(255, 255, 255, 0.35)' : hexToRgba(color, 0.22)
  ctx.fill()
  ctx.lineWidth = measured ? 2.5 : 1.5
  ctx.strokeStyle = kind === 'ball' ? '#111827' : color
  ctx.stroke()

  if (measured) drawCrosshair(ctx, x, y)

  if (label) {
    ctx.font = '700 12px system-ui, -apple-system, "Segoe UI", sans-serif'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    const text = label
    const textWidth = ctx.measureText(text).width
    const chipX = x + radius + 5
    ctx.fillStyle = 'rgba(10, 22, 51, 0.85)'
    roundRect(ctx, chipX, y - 10, textWidth + 10, 20, 4)
    ctx.fill()
    ctx.fillStyle = '#FFFFFF'
    ctx.fillText(text, chipX + 5, y + 0.5)
  }
  ctx.restore()
}

/**
 * A crosshair with a dark halo, so it stays visible over green grass, white
 * markings and the colored lines. The center point is where the distance is
 * measured from (O2: player centers).
 */
function drawCrosshair(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const strokes = [
    { color: 'rgba(10, 22, 51, 0.75)', width: 3.5 },
    { color: '#FFFFFF', width: 1.5 },
  ]
  for (const { color, width } of strokes) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x - CROSSHAIR, y)
    ctx.lineTo(x + CROSSHAIR, y)
    ctx.moveTo(x, y - CROSSHAIR)
    ctx.lineTo(x, y + CROSSHAIR)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(x, y, 2.25, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
}

export interface MeasurementOverlay {
  /** Screen x of the offside line and of the receiver's center, CSS px. */
  referenceX: number
  attackerX: number
  top: number
  bottom: number
  offside: boolean
  /** e.g. "42 cm". Drawn as a bracket label between the lines. */
  distanceLabel: string
  /** Screen y of the dimension bracket, chosen by the caller to stay clear of the markers. */
  bracketY: number
}

/**
 * The magnified line overlay (O4): thin, constant-width lines at the exact
 * measured x positions, the gap tinted, and a dimension bracket with the
 * distance from marginCm. The attacker line is dashed, so it stays visible
 * even when it lies exactly on the reference line (a level call).
 */
export function drawMeasurementOverlay(ctx: CanvasRenderingContext2D, overlay: MeasurementOverlay): void {
  const { referenceX, attackerX, top, bottom, offside, distanceLabel, bracketY } = overlay
  const left = Math.min(referenceX, attackerX)
  const width = Math.abs(attackerX - referenceX)

  ctx.save()
  // A neutral wash: red or green over green grass turns muddy. The colored
  // lines and the verdict panel already say which way the call went.
  ctx.fillStyle = offside ? 'rgba(255, 255, 255, 0.26)' : 'rgba(255, 255, 255, 0.18)'
  ctx.fillRect(left, top, width, bottom - top)

  ctx.lineWidth = 2
  ctx.strokeStyle = REFERENCE_COLOR
  ctx.beginPath()
  ctx.moveTo(referenceX, top)
  ctx.lineTo(referenceX, bottom)
  ctx.stroke()

  ctx.strokeStyle = ATTACKER_LINE_COLOR
  ctx.setLineDash([7, 5])
  ctx.beginPath()
  ctx.moveTo(attackerX, top)
  ctx.lineTo(attackerX, bottom)
  ctx.stroke()
  ctx.setLineDash([])

  // Dimension bracket: |← 42 cm →|
  const y = bracketY
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(left, y)
  ctx.lineTo(left + width, y)
  ctx.moveTo(left, y - 6)
  ctx.lineTo(left, y + 6)
  ctx.moveTo(left + width, y - 6)
  ctx.lineTo(left + width, y + 6)
  ctx.stroke()

  ctx.font = '800 13px system-ui, -apple-system, "Segoe UI", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const labelWidth = ctx.measureText(distanceLabel).width + 14
  const labelX = left + width / 2
  ctx.fillStyle = 'rgba(10, 22, 51, 0.9)'
  roundRect(ctx, labelX - labelWidth / 2, y + 10, labelWidth, 22, 5)
  ctx.fill()
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(distanceLabel, labelX, y + 21.5)
  ctx.restore()
}

/** A labelled scale bar (e.g. "50 cm"), so the zoom level is explicit. */
export function drawScaleBar(ctx: CanvasRenderingContext2D, x: number, y: number, pxPerMeter: number): void {
  const options = [0.1, 0.25, 0.5, 1, 2]
  const meters = options.find(m => m * pxPerMeter >= 60) ?? 2
  const length = meters * pxPerMeter
  ctx.save()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(x - length, y)
  ctx.lineTo(x, y)
  ctx.moveTo(x - length, y - 5)
  ctx.lineTo(x - length, y + 5)
  ctx.moveTo(x, y - 5)
  ctx.lineTo(x, y + 5)
  ctx.stroke()
  ctx.font = '700 11px system-ui, -apple-system, "Segoe UI", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(meters < 1 ? `${Math.round(meters * 100)} cm` : `${meters} m`, x - length / 2, y - 7)
  ctx.restore()
}

/** A small text chip, used to name each band ("Receiver #9"). */
export function drawChip(ctx: CanvasRenderingContext2D, x: number, y: number, text: string): void {
  ctx.save()
  ctx.font = '700 11px system-ui, -apple-system, "Segoe UI", sans-serif'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  const width = ctx.measureText(text.toUpperCase()).width + 14
  ctx.fillStyle = 'rgba(10, 22, 51, 0.82)'
  roundRect(ctx, x, y, width, 22, 4)
  ctx.fill()
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(text.toUpperCase(), x + 7, y + 11.5)
  ctx.restore()
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function hexToRgba(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1), 16)
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`
}
