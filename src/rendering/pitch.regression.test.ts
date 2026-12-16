import { describe, expect, it } from 'vitest'
import { drawPitch } from './drawPitch'
import { colorsUsed, createRecordingContext } from './recordingContext'

/**
 * Regression guard for the human pitch drawing (approved with P1, "the visual
 * output is identical"). The exact sequence of canvas commands is stored as a
 * snapshot. Any change to drawPitch.ts, intended or not, fails this test until
 * a human reviews the new snapshot.
 */
describe('drawPitch regression', () => {
  it('draws exactly the approved command sequence', () => {
    const { ctx, commands } = createRecordingContext()
    drawPitch(ctx)
    expect(commands).toMatchSnapshot()
  })

  it('paints ten alternating stripes over the full 1050 × 680 canvas, then white markings', () => {
    const { ctx, commands } = createRecordingContext()
    drawPitch(ctx)
    const stripes = commands.filter(c => c.op === 'fillRect').slice(0, 10)
    expect(stripes.map(c => c.args)).toEqual(Array.from({ length: 10 }, (_, i) => [i * 105, 0, 105, 680]))
    const colors = colorsUsed(commands)
    expect(colors.slice(0, 10)).toEqual(Array.from({ length: 10 }, (_, i) => (i % 2 === 0 ? '#238636' : '#2A9442')))
    expect(new Set(colors.slice(10))).toEqual(new Set(['#FFFFFF']))
  })

  it('draws the boundary, both penalty and goal areas, and the halfway line', () => {
    const { ctx, commands } = createRecordingContext()
    drawPitch(ctx)
    const rects = commands.filter(c => c.op === 'strokeRect').map(c => c.args.map(n => Math.round(Number(n))))
    expect(rects[0]).toEqual([2, 2, 1047, 677])
    expect(rects).toHaveLength(5)
    expect(commands.some(c => c.op === 'moveTo' && c.args[0] === 525 && c.args[1] === 0)).toBe(true)
    expect(commands.some(c => c.op === 'lineTo' && c.args[0] === 525 && c.args[1] === 680)).toBe(true)
  })
})
