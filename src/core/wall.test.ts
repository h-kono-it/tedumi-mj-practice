import { describe, expect, it } from 'vitest'
import {
  DEAD_WALL_STACKS,
  DEAD_WALL_TILES,
  STACKS_PER_WALL,
  TILES_PER_WALL,
  TOTAL_DRAWS,
  TOTAL_STACKS,
  TOTAL_TILES,
  breakPoint,
  countSeat,
  deadWallIndex,
  deadWallStacks,
  doraIndicatorStack,
  drawsLeft,
  firstDrawStack,
  haiteiPos,
  rinshanPos,
  rollDice,
  stackRole,
  stepLeft,
  stepRight,
  totalDraws,
  wallTilesLeft,
  type Seat,
  type StackPos,
} from './wall'

describe('山の枚数', () => {
  it('17幢×2段×4人で136枚', () => {
    expect(TILES_PER_WALL).toBe(34)
    expect(TOTAL_TILES).toBe(136)
    expect(TOTAL_STACKS).toBe(68)
    expect(STACKS_PER_WALL * 2 * 4).toBe(TOTAL_TILES)
  })

  it('王牌14枚を除き配牌52枚を配ると70回ツモれる', () => {
    expect(DEAD_WALL_STACKS).toBe(7)
    expect(TOTAL_DRAWS).toBe(70)
    expect(TOTAL_TILES - DEAD_WALL_TILES - 13 * 4).toBe(TOTAL_DRAWS)
  })
})

describe('サイコロ', () => {
  it('2個の合計は2〜12', () => {
    for (let i = 0; i < 200; i++) {
      const { a, b, total } = rollDice()
      expect(a).toBeGreaterThanOrEqual(1)
      expect(a).toBeLessThanOrEqual(6)
      expect(b).toBeGreaterThanOrEqual(1)
      expect(b).toBeLessThanOrEqual(6)
      expect(total).toBe(a + b)
    }
  })

  it('乱数源を差し替えれば目を固定できる', () => {
    expect(rollDice(() => 0)).toEqual({ a: 1, b: 1, total: 2 })
    expect(rollDice(() => 0.999)).toEqual({ a: 6, b: 6, total: 12 })
  })
})

describe('countSeat', () => {
  it('振った人を1として反時計回りに数える', () => {
    // 東家が振った場合。1=東家 2=南家 3=西家 4=北家 5=東家 …
    const expected: Seat[] = [1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3]
    expected.forEach((seat, i) => {
      expect(countSeat(0, i + 2)).toBe(seat)
    })
  })

  it('5と9は一周して振った人自身に戻る', () => {
    for (const from of [0, 1, 2, 3] as Seat[]) {
      expect(countSeat(from, 5)).toBe(from)
      expect(countSeat(from, 9)).toBe(from)
    }
  })

  it('振った人が親でなくても数え方は同じ', () => {
    expect(countSeat(2, 2)).toBe(3)
    expect(countSeat(2, 4)).toBe(1)
    expect(countSeat(3, 3)).toBe(1)
  })
})

describe('開門位置', () => {
  it('割る人は出目で決まり、幢数は出目そのもの', () => {
    expect(breakPoint(7)).toEqual({ seat: 2, stackFromRight: 7, total: 7 })
    expect(breakPoint(5)).toEqual({ seat: 0, stackFromRight: 5, total: 5 })
    expect(breakPoint(12)).toEqual({ seat: 3, stackFromRight: 12, total: 12 })
  })

  it('出目が範囲外なら例外', () => {
    expect(() => breakPoint(1)).toThrow()
    expect(() => breakPoint(13)).toThrow()
  })

  it('取り始めは割れ目のひとつ左の幢', () => {
    expect(firstDrawStack(breakPoint(7))).toEqual({ seat: 2, fromRight: 8 })
  })

  it('出目が17なら山をまたぐ…ことはないが、左端で割れば上家の山から取り始める', () => {
    // 出目は12までなので通常は起きないが、幢の繋がり自体は上家へ続く
    const left = stepLeft({ seat: 0, fromRight: STACKS_PER_WALL }, 1)
    expect(left).toEqual({ seat: 3, fromRight: 1 })
  })
})

describe('幢の繋がり', () => {
  it('右へ辿ると下家の山の左端へ入る', () => {
    expect(stepRight({ seat: 0, fromRight: 1 }, 1)).toEqual({ seat: 1, fromRight: 17 })
    expect(stepRight({ seat: 1, fromRight: 1 }, 1)).toEqual({ seat: 2, fromRight: 17 })
    expect(stepRight({ seat: 3, fromRight: 1 }, 1)).toEqual({ seat: 0, fromRight: 17 })
  })

  it('左へ辿ると上家の山の右端へ入る', () => {
    expect(stepLeft({ seat: 0, fromRight: 17 }, 1)).toEqual({ seat: 3, fromRight: 1 })
    expect(stepLeft({ seat: 2, fromRight: 17 }, 1)).toEqual({ seat: 1, fromRight: 1 })
  })

  it('68幢進むと元に戻る', () => {
    const pos: StackPos = { seat: 1, fromRight: 9 }
    expect(stepLeft(pos, TOTAL_STACKS)).toEqual(pos)
    expect(stepRight(pos, TOTAL_STACKS)).toEqual(pos)
    expect(stepRight(stepLeft(pos, 23), 23)).toEqual(pos)
  })
})

describe('王牌', () => {
  it('割れ目の幢から右へ7幢', () => {
    // 出目7 → 西家の山の右から7幢目で割る。7幢すべてが西家の山に収まる
    const stacks = deadWallStacks(breakPoint(7))
    expect(stacks).toHaveLength(7)
    expect(stacks.map((s) => s.fromRight)).toEqual([7, 6, 5, 4, 3, 2, 1])
    expect(stacks.every((s) => s.seat === 2)).toBe(true)
  })

  it('出目が7未満だと下家の山にまたがる', () => {
    // 出目2 → 南家の山の右から2幢目。残り5幢は西家の山の左端側から borrow する
    const stacks = deadWallStacks(breakPoint(2))
    expect(stacks).toEqual([
      { seat: 1, fromRight: 2 },
      { seat: 1, fromRight: 1 },
      { seat: 2, fromRight: 17 },
      { seat: 2, fromRight: 16 },
      { seat: 2, fromRight: 15 },
      { seat: 2, fromRight: 14 },
      { seat: 2, fromRight: 13 },
    ])
  })

  it('王牌は常に14枚', () => {
    for (let total = 2; total <= 12; total++) {
      expect(deadWallStacks(breakPoint(total))).toHaveLength(DEAD_WALL_STACKS)
    }
  })

  it('deadWallIndex は王牌の外で null', () => {
    const bp = breakPoint(7)
    expect(deadWallIndex({ seat: 2, fromRight: 7 }, bp)).toBe(0)
    expect(deadWallIndex({ seat: 2, fromRight: 1 }, bp)).toBe(6)
    expect(deadWallIndex({ seat: 2, fromRight: 8 }, bp)).toBeNull()
    expect(deadWallIndex({ seat: 3, fromRight: 17 }, bp)).toBeNull()
  })

  it('役割は 嶺上2幢 → ドラ表示1幢 → カンドラ4幢', () => {
    const bp = breakPoint(7)
    const roles = deadWallStacks(bp).map((s) => stackRole(s, bp))
    expect(roles).toEqual([
      { kind: 'rinshan', order: 0 },
      { kind: 'rinshan', order: 1 },
      { kind: 'indicator', kan: 0 },
      { kind: 'indicator', kan: 1 },
      { kind: 'indicator', kan: 2 },
      { kind: 'indicator', kan: 3 },
      { kind: 'indicator', kan: 4 },
    ])
    expect(stackRole({ seat: 2, fromRight: 8 }, bp)).toEqual({ kind: 'live' })
  })
})

describe('ドラ表示牌', () => {
  it('開門位置から3幢目の上段', () => {
    expect(doraIndicatorStack(breakPoint(7))).toEqual({ seat: 2, fromRight: 5 })
    // 出目2 は王牌が西家の山にまたがるので、表示牌も西家の山にある
    expect(doraIndicatorStack(breakPoint(2))).toEqual({ seat: 2, fromRight: 17 })
  })

  it('カンのたびに1幢ずつ生牌の側へずれる', () => {
    const bp = breakPoint(7)
    expect([0, 1, 2, 3, 4].map((k) => doraIndicatorStack(bp, k).fromRight)).toEqual([5, 4, 3, 2, 1])
    expect(() => doraIndicatorStack(bp, 5)).toThrow()
  })
})

describe('嶺上牌', () => {
  it('開門側の2幢を上段→下段の順に取る', () => {
    const bp = breakPoint(7)
    expect(rinshanPos(bp, 0)).toEqual({ seat: 2, fromRight: 7, level: 'top' })
    expect(rinshanPos(bp, 1)).toEqual({ seat: 2, fromRight: 7, level: 'bottom' })
    expect(rinshanPos(bp, 2)).toEqual({ seat: 2, fromRight: 6, level: 'top' })
    expect(rinshanPos(bp, 3)).toEqual({ seat: 2, fromRight: 6, level: 'bottom' })
    expect(() => rinshanPos(bp, 4)).toThrow()
  })
})

describe('海底牌', () => {
  it('王牌の反対側の端。最後に残るのは下段', () => {
    const bp = breakPoint(7)
    // 出目7 なら王牌は西家の右7幢。その右隣＝南家の山の左端が生牌の最後
    expect(haiteiPos(bp, 0)).toEqual({ seat: 3, fromRight: 17, level: 'bottom' })
  })

  it('カンのたびに1枚ずつ手前へずれる', () => {
    const bp = breakPoint(7)
    expect(haiteiPos(bp, 1)).toEqual({ seat: 3, fromRight: 17, level: 'top' })
    expect(haiteiPos(bp, 2)).toEqual({ seat: 3, fromRight: 16, level: 'bottom' })
    expect(haiteiPos(bp, 3)).toEqual({ seat: 3, fromRight: 16, level: 'top' })
    expect(haiteiPos(bp, 4)).toEqual({ seat: 3, fromRight: 15, level: 'bottom' })
  })

  it('海底の幢は王牌に含まれない', () => {
    for (let total = 2; total <= 12; total++) {
      const bp = breakPoint(total)
      expect(deadWallIndex(haiteiPos(bp, 0), bp)).toBeNull()
    }
  })
})

describe('残りツモ回数', () => {
  it('ツモとカンの両方で1ずつ減る', () => {
    expect(drawsLeft(0, 0)).toBe(70)
    expect(drawsLeft(10, 0)).toBe(60)
    expect(drawsLeft(10, 2)).toBe(58)
    expect(totalDraws(0)).toBe(70)
    expect(totalDraws(4)).toBe(66)
  })

  it('マイナスにはしない', () => {
    expect(drawsLeft(70, 1)).toBe(0)
  })

  it('卓上の残り枚数は王牌14枚を含む', () => {
    expect(wallTilesLeft(0, 0)).toBe(84)
    expect(wallTilesLeft(70, 0)).toBe(14)
  })
})
