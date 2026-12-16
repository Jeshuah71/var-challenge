import { expect, it } from 'vitest'
import { createRng } from './rng'

it('replays independent streams', () => {
  const stream = (seed: string) => Array.from({ length: 20 }, createRng(seed).next)
  expect(stream('seed')).toEqual(stream('seed'))
  expect(stream('seed')).not.toEqual(stream('seeD'))
})

it('spreads samples across inclusive bins', () => {
  const rng = createRng('bins')
  const counts = [0, 0, 0, 0]
  for (let i = 0; i < 10000; i++) counts[rng.int(-2, 1) + 2]++
  for (const count of counts) expect(Math.abs(count - 2500)).toBeLessThan(200)
  expect(rng.int(4, 4)).toBe(4)
  expect(rng.pick(['only'])).toBe('only')
  expect(rng.chance(0)).toBe(false)
  expect(rng.chance(1)).toBe(true)
  expect(() => rng.pick([])).toThrow(RangeError)
  expect(() => rng.int(1.5, 2)).toThrow(RangeError)
})
