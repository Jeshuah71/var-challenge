/**
 * A fake CanvasRenderingContext2D for tests: it records every method call and
 * every style assignment, so tests can assert exactly what a draw function
 * did, without a real canvas or a pixel comparison.
 *
 * It is strict on purpose. Only members of the real 2D context API are
 * accepted. Anything else (a typo, or an API that does not exist) throws, so
 * a draw function can never pass a test while calling something a real
 * browser would reject.
 */
export interface DrawCommand {
  op: string
  args: unknown[]
}

/** Methods of CanvasRenderingContext2D that the draw code may call. */
const METHODS = new Set([
  'arc', 'arcTo', 'beginPath', 'clearRect', 'clip', 'closePath', 'createImageData', 'createPattern',
  'drawImage', 'ellipse', 'fill', 'fillRect', 'fillText', 'getImageData', 'getLineDash', 'lineTo',
  'measureText', 'moveTo', 'putImageData', 'quadraticCurveTo', 'bezierCurveTo', 'rect', 'restore',
  'rotate', 'roundRect', 'save', 'scale', 'setLineDash', 'setTransform', 'stroke', 'strokeRect',
  'strokeText', 'transform', 'translate', 'resetTransform',
])

/** Settable properties of CanvasRenderingContext2D. */
const PROPERTIES = new Set([
  'fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'miterLimit', 'lineDashOffset',
  'globalAlpha', 'globalCompositeOperation', 'shadowColor', 'shadowBlur', 'shadowOffsetX', 'shadowOffsetY',
  'font', 'textAlign', 'textBaseline', 'direction', 'imageSmoothingEnabled', 'filter',
])

/** Methods that must return a value the draw code uses. */
const RESULTS: Record<string, (...args: unknown[]) => unknown> = {
  measureText: text => ({ width: String(text).length * 7 }),
  createPattern: () => null,
  getLineDash: () => [],
}

export function createRecordingContext(): { ctx: CanvasRenderingContext2D; commands: DrawCommand[] } {
  const commands: DrawCommand[] = []
  const state = new Map<string, unknown>()
  const handler: ProxyHandler<object> = {
    get(_, prop) {
      // Symbols are probed by test tooling (inspection, iteration), never by draw code.
      if (typeof prop === 'symbol') return undefined
      if (METHODS.has(prop)) {
        return (...args: unknown[]) => {
          commands.push({ op: prop, args })
          return RESULTS[prop]?.(...args)
        }
      }
      if (PROPERTIES.has(prop)) return state.get(prop)
      throw new TypeError(`The fake 2D context has no member "${prop}". A real CanvasRenderingContext2D would not either.`)
    },
    set(_, prop, value) {
      if (typeof prop === 'symbol' || !PROPERTIES.has(prop)) {
        throw new TypeError(`Cannot set unknown 2D context property "${String(prop)}"`)
      }
      state.set(prop, value)
      commands.push({ op: `set:${prop}`, args: [value] })
      return true
    },
  }
  // The proxy implements exactly the 2D API members listed above, and
  // rejects all others at runtime. TypeScript cannot see through a Proxy, so
  // this one cast is the only way to hand it to code typed against the real
  // interface. The runtime allowlist above is what makes it safe.
  const ctx = new Proxy({}, handler) as unknown as CanvasRenderingContext2D
  return { ctx, commands }
}

/** Every color assigned to fillStyle or strokeStyle, uppercased. */
export function colorsUsed(commands: readonly DrawCommand[]): string[] {
  return commands
    .filter(c => c.op === 'set:fillStyle' || c.op === 'set:strokeStyle')
    .map(c => String(c.args[0]).toUpperCase())
}
