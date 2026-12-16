import { describe, expect, it } from 'vitest'
import { analyzeScenario } from '../game/analysis'
import type { GamePhase } from '../game/contracts'
import { generateRound } from '../game/generator'
import { fitView, framePlay, layoutReview } from '../ui/canvas/framing'
import { layoutPrecision, precisionInput } from '../ui/canvas/precision'
import { approachPose, revealStages } from '../ui/canvas/timeline'
import { metersToPixelsX, metersToPixelsY } from '../utils/coordinates'
import { colorsUsed, createRecordingContext } from './recordingContext'
import { drawScene, type SceneInput } from './scene'

// Colors that would reveal the line or the verdict (drawVARLines and the magnified overlay).
const VAR_COLORS = ['#FB923C', '#38BDF8', 'RGBA(239, 68, 68, 0.35)', 'RGBA(74, 222, 128, 0.35)']

const round = generateRound('SCENE1', 7)
const analysis = analyzeScenario(round.scenario)
const view = fitView(framePlay(round, 'landscape'), 900, 600)

function input(phase: GamePhase, extra: Partial<SceneInput> = {}): SceneInput {
  return { width: 900, height: 600, dpr: 2, view, phase, round, ...extra }
}

/** drawVARLines is the only code that strokes with the reference orange (#FB923C). */
const usedVarLines = (colors: string[]) => colors.includes('#FB923C')

describe('drawScene: nothing reveals the verdict before review', () => {
  for (const phase of ['approach', 'decision'] as const) {
    it(`draws no VAR line, overlay or highlight during '${phase}'`, () => {
      const { ctx, commands } = createRecordingContext()
      const pose = phase === 'approach' ? approachPose(round, 0.5) : undefined
      drawScene(ctx, input(phase, { pose }))
      expect(colorsUsed(commands).filter(color => VAR_COLORS.includes(color))).toEqual([])
    })
  }

  it('draws every defender the same way: only the goalkeeper differs in color', () => {
    const { ctx, commands } = createRecordingContext()
    drawScene(ctx, input('decision'))
    const colors = colorsUsed(commands)
    const outfield = round.scenario.defenders.filter(p => !p.isGoalkeeper).length
    // drawPlayer fills each body once with its team color (PLAYER_COLORS).
    expect(colors.filter(c => c === '#DC2626')).toHaveLength(outfield)
    expect(colors.filter(c => c === '#FACC15')).toHaveLength(1)
  })

  it('reveals the lines during review, through the unchanged drawVARLines', () => {
    const { ctx, commands } = createRecordingContext()
    drawScene(ctx, input('review', {
      review: { analysis, reveal: revealStages(5000, false), magnify: 0, layout: null, distanceLabel: '42 cm' },
    }))
    expect(usedVarLines(colorsUsed(commands))).toBe(true)
    // The reveal clip is in place before the lines are painted.
    expect(commands.some(c => c.op === 'clip')).toBe(true)
  })

  it('draws nothing of the lines at the first instant of the review', () => {
    const { ctx, commands } = createRecordingContext()
    drawScene(ctx, input('review', {
      review: { analysis, reveal: revealStages(0, false), magnify: 0, layout: null, distanceLabel: '42 cm' },
    }))
    expect(usedVarLines(colorsUsed(commands))).toBe(false)
  })

  it('draws the magnified overlay only when the review asks for it', () => {
    const layout = layoutReview(analysis, round.scenario.attacker.position, 900, 600)
    const { ctx, commands } = createRecordingContext()
    drawScene(ctx, input('review', {
      review: { analysis, reveal: revealStages(5000, false), magnify: 1, layout, distanceLabel: '42 cm' },
    }))
    const texts = commands.filter(c => c.op === 'fillText').map(c => String(c.args[0]))
    expect(texts).toContain('42 cm')
    expect(texts.some(t => t.toLowerCase().includes('center to center'))).toBe(true)
  })
})

describe('drawScene: the precision strip (C7-01)', () => {
  const precision = layoutPrecision(precisionInput(round), 900, 600)

  it('draws the strip before the call without VAR colors, distances or verdict words', () => {
    const { ctx, commands } = createRecordingContext()
    drawScene(ctx, input('decision', { precision }))
    expect(colorsUsed(commands).filter(color => VAR_COLORS.includes(color))).toEqual([])
    const texts = commands.filter(c => c.op === 'fillText').map(c => String(c.args[0]))
    expect(texts).toContain('PRECISION VIEW')
    expect(texts).toContain(`#${round.scenario.attacker.id}`)
    // The only measurement text is the grid's own scale.
    expect(texts.filter(t => /\d\s*(cm|m)\b/i.test(t))).toEqual(['GRID 10 CM'])
    expect(texts.some(t => /offside|onside|level|correct/i.test(t))).toBe(false)
  })

  it('shows only a placeholder while the play is still running', () => {
    const { ctx, commands } = createRecordingContext()
    drawScene(ctx, input('approach', { precision, pose: approachPose(round, 0.4) }))
    const texts = commands.filter(c => c.op === 'fillText').map(c => String(c.args[0]))
    expect(texts).toContain('Opens when the play freezes')
    expect(texts).not.toContain('DEFENSE')
  })
})

describe('drawScene: transforms and sizing', () => {
  it('scales the backing store by the device pixel ratio', () => {
    const { ctx, commands } = createRecordingContext()
    drawScene(ctx, input('decision'))
    const transforms = commands.filter(c => c.op === 'setTransform').map(c => c.args)
    expect(transforms[0]).toEqual([2, 0, 0, 2, 0, 0])
    expect(transforms[1]).toEqual([2 * view.scale, 0, 0, 2 * view.scale, 2 * view.tx, 2 * view.ty])
  })

  it('enlarges markers about their own centers, so the measured point never moves', () => {
    const { ctx, commands } = createRecordingContext()
    drawScene(ctx, input('decision', { playerScale: 1.3 }))
    const receiver = round.scenario.attacker.position
    const cx = metersToPixelsX(receiver.x)
    const cy = metersToPixelsY(receiver.y)
    // translate(c) → scale(k) → translate(−c) maps the center onto itself.
    const index = commands.findIndex((c, i) =>
      c.op === 'translate' && c.args[0] === cx && c.args[1] === cy &&
      commands[i + 1]?.op === 'scale' && commands[i + 2]?.op === 'translate' &&
      commands[i + 2].args[0] === -cx && commands[i + 2].args[1] === -cy)
    expect(index).toBeGreaterThan(-1)
  })

  it('hides players on the start and results screens', () => {
    for (const phase of ['ready', 'complete'] as const) {
      const { ctx, commands } = createRecordingContext()
      drawScene(ctx, input(phase))
      expect(commands.some(c => c.op === 'fillText')).toBe(false)
      expect(colorsUsed(commands)).not.toContain('#2563EB')
    }
  })
})

describe('the recording context is strict (C7-09)', () => {
  it('rejects members that a real CanvasRenderingContext2D does not have', () => {
    const { ctx } = createRecordingContext()
    expect(() => Reflect.get(ctx, 'drawRoundedBox')).toThrow(TypeError)
    expect(() => Reflect.set(ctx, 'fillColour', 'red')).toThrow(TypeError)
  })

  it('still accepts everything the real draw code uses', () => {
    const { ctx } = createRecordingContext()
    const round = generateRound('STRICT', 9)
    const layout = layoutReview(analyzeScenario(round.scenario), round.scenario.attacker.position, 900, 600)
    expect(() => drawScene(ctx, {
      width: 900, height: 600, dpr: 2, view, phase: 'review', round,
      precision: layoutPrecision(precisionInput(round), 900, 600),
      review: { analysis: analyzeScenario(round.scenario), reveal: revealStages(5000, false), magnify: 1, layout, distanceLabel: '3 cm' },
    })).not.toThrow()
  })
})
