import { describe, expect, it } from 'vitest'
import { SCORE_SCENARIOS, scenarioCtx } from './scoreScenarios'
import { evaluateHand } from '../../core/score'

/**
 * 出題データの健全性。手牌を手で書いている以上、
 * 「和了形になっていない」「役がなくて和了れない」形が紛れ込むと問題として成立しない。
 */
describe('点数計算ドリルの出題データ', () => {
  it.each(SCORE_SCENARIOS.map((s, i) => [i, s] as const))(
    '%i: 和了形で、役があり、点数が出る',
    (_i, scenario) => {
      const result = evaluateHand(scenarioCtx(scenario), { loser: 3 })
      expect(result.ok).toBe(true)
      expect(result.noYaku).toBe(false)
      expect(result.fu).not.toBeNull()
      expect(result.payment).not.toBeNull()
    },
  )

  it('符が偏らないように、複数の符が出題される', () => {
    const fus = new Set(
      SCORE_SCENARIOS.map((s) => evaluateHand(scenarioCtx(s), { loser: 3 }).fu?.fu),
    )
    expect(fus.size).toBeGreaterThanOrEqual(4)
  })
})
