/**
 * A fake CanvasRenderingContext2D for tests: it records every method call and
 * every style assignment, so tests can assert exactly what a draw function
 * did, without a real canvas or a pixel comparison.
 */
export interface DrawCommand {
  op: string
  args: unknown[]
}

export function createRecordingContext(): { ctx: CanvasRenderingContext2D; commands: DrawCommand[] } {
  const commands: DrawCommand[] = []
  const state: Record<string | symbol, unknown> = {}
  const target = {
    measureText: (text: string) => ({ width: text.length * 7 }),
    createPattern: () => null,
    getLineDash: () => [],
  }
  const handler: ProxyHandler<typeof target> = {
    get(obj, prop) {
      if (prop in obj) {
        const value = Reflect.get(obj, prop)
        return typeof value === 'function'
          ? (...args: unknown[]) => {
              commands.push({ op: String(prop), args })
              return value(...args)
            }
          : value
      }
      if (prop in state) return state[prop]
      return (...args: unknown[]) => {
        commands.push({ op: String(prop), args })
      }
    },
    set(_, prop, value) {
      state[prop] = value
      commands.push({ op: `set:${String(prop)}`, args: [value] })
      return true
    },
  }
  // The proxy implements the subset of the 2D API the draw code uses, which is
  // all a test needs. TypeScript cannot see through a Proxy, so the cast is
  // confined to this one test helper.
  const ctx = new Proxy(target, handler) as unknown as CanvasRenderingContext2D
  return { ctx, commands }
}

/** Every color assigned to fillStyle or strokeStyle, uppercased. */
export function colorsUsed(commands: readonly DrawCommand[]): string[] {
  return commands
    .filter(c => c.op === 'set:fillStyle' || c.op === 'set:strokeStyle')
    .map(c => String(c.args[0]).toUpperCase())
}
