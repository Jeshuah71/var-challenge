import { expect, it } from 'vitest'
import { difficultyForRound } from './difficulty'

it('narrows bands after rounds 3, 6 and 8', () => {
  expect(Array.from({ length: 10 }, (_, i) => difficultyForRound(i))).toEqual([
    'easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'hard', 'hard', 'expert', 'expert',
  ])
  for (const index of [-1, 1.5, 10, NaN]) expect(() => difficultyForRound(index)).toThrow()
})
