import { expect, it } from 'vitest'
import { generateRound } from './generator'

it('replays each round independently of generation order', () => {
  const first = generateRound('ABCD', 7)
  expect(generateRound('WXYZ', 7).scenario).not.toEqual(first.scenario)
  expect(generateRound('ABCD', 6).motions).not.toEqual(first.motions)
  expect(generateRound('ABCD', 7)).toEqual(first)
})
