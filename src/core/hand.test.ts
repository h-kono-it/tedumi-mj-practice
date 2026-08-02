import { describe, expect, it } from 'vitest'
import { EAST, SOUTH, parseTiles, stringifyTiles } from './tile'
import type { Tile } from './tile'
import {
  decompose,
  decomposeChiitoitsu,
  decomposeKokushi,
  decomposeStandard,
  isConcealedSet,
  isMenzen,
  isWinningHand,
} from './hand'
import type { CalledMeld, WinContext } from './hand'

function ctx(concealed: string, winningTile: Tile, extra: Partial<WinContext> = {}): WinContext {
  return {
    concealed: parseTiles(concealed),
    called: [],
    winningTile,
    tsumo: false,
    seatWind: SOUTH,
    roundWind: EAST,
    ...extra,
  }
}

function chi(notation: string): CalledMeld {
  return { kind: 'shuntsu', tiles: parseTiles(notation), open: true }
}

function pon(notation: string): CalledMeld {
  return { kind: 'koutsu', tiles: parseTiles(notation), open: true }
}

function ankan(notation: string): CalledMeld {
  return { kind: 'kantsu', tiles: parseTiles(notation), open: false }
}

describe('decomposeStandard', () => {
  it('4面子1雀頭にひととおりに分かれる手', () => {
    const results = decomposeStandard(ctx('123m456m789m123p1z', '1z'))
    expect(results).toHaveLength(1)
    const d = results[0]
    expect(d.form).toBe('standard')
    expect(d.melds).toHaveLength(4)
    expect(stringifyTiles(d.pair?.tiles ?? [])).toBe('11z')
    expect(d.wait).toBe('tanki')
    // 手牌14枚がちょうど使い切られている
    expect(d.groups.flatMap((g) => g.tiles)).toHaveLength(14)
  })

  it('111222333m は刻子3つとも順子3つとも解釈でき、両方が列挙される', () => {
    const results = decomposeStandard(ctx('111222333m45p1z1z', '6p'))
    expect(results).toHaveLength(2)
    const kinds = results.map((d) =>
      d.melds
        .map((m) => m.kind)
        .sort()
        .join(','),
    )
    expect(kinds).toContain('koutsu,koutsu,koutsu,shuntsu')
    expect(kinds).toContain('shuntsu,shuntsu,shuntsu,shuntsu')
  })

  it('和了牌をどの面子に使ったかで待ちが変わる（両面と単騎）', () => {
    // 11p23p の形。1p 和了は 23p の両面とも 11p 雀頭の単騎とも読める
    const results = decomposeStandard(ctx('11p23p234m567m789s', '1p'))
    const waits = new Set(results.map((d) => d.wait))
    expect(waits.has('ryanmen')).toBe(true)
    expect(waits.has('tanki')).toBe(true)
  })

  it('待ちの形を判定する', () => {
    // 12m に 3m → 辺張
    expect(decomposeStandard(ctx('12m456m789m123p1z1z', '3m'))[0].wait).toBe('penchan')
    // 13m に 2m → 嵌張
    expect(decomposeStandard(ctx('13m456m789m123p1z1z', '2m'))[0].wait).toBe('kanchan')
    // 45m に 6m → 両面
    expect(decomposeStandard(ctx('45m123m789m123p1z1z', '6m'))[0].wait).toBe('ryanmen')
    // 89m に 7m → 辺張
    expect(decomposeStandard(ctx('89m123m456m123p1z1z', '7m'))[0].wait).toBe('penchan')
  })

  it('副露があっても分解できる', () => {
    const called = [chi('123m'), pon('555p')]
    const results = decomposeStandard(ctx('456m78m9s9s', '9m', { called }))
    expect(results).toHaveLength(1)
    const d = results[0]
    expect(d.melds).toHaveLength(4)
    expect(d.melds.filter((m) => m.called)).toHaveLength(2)
    expect(d.melds.filter((m) => m.open)).toHaveLength(2)
    expect(d.wait).toBe('ryanmen')
  })

  it('暗槓は門前を崩さない', () => {
    const c = ctx('12m456m789m55p', '3m', { called: [ankan('1111z')] })
    expect(isMenzen(c)).toBe(true)
    expect(decomposeStandard(c)).toHaveLength(1)
    expect(isMenzen(ctx('12m456m789m55p', '3m', { called: [chi('123p')] }))).toBe(false)
  })

  it('和了形でなければ空になる', () => {
    expect(decomposeStandard(ctx('123m456m789m123p2z', '5z'))).toHaveLength(0)
    expect(isWinningHand(ctx('123m456m789m123p2z', '5z'))).toBe(false)
  })

  it('和了牌はその面子の中に入っている', () => {
    const d = decomposeStandard(ctx('123m456m789m12p1z1z', '3p'))[0]
    const winning = d.groups[d.winningGroupIndex]
    expect(winning.hasWinningTile).toBe(true)
    expect(winning.tiles).toContain('3p')
    expect(d.groups.filter((g) => g.hasWinningTile)).toHaveLength(1)
  })

  it('赤五を持っていても分解で失われない', () => {
    const d = decomposeStandard(ctx('123m40m6m789m123p1z', '1z'))[0]
    expect(d.groups.flatMap((g) => g.tiles)).toContain('0m')
  })
})

describe('isConcealedSet', () => {
  it('ロンで完成した刻子は明刻として扱う', () => {
    // 11p と 11s の双碰。1p ツモなら暗刻、1p ロンなら明刻
    const shanpon = decomposeStandard(ctx('11p11s234m567m789m', '1p')).find(
      (d) => d.wait === 'shanpon',
    )
    const set = shanpon?.melds.find((m) => m.kind === 'koutsu')
    expect(set).toBeDefined()
    expect(isConcealedSet(set!, false)).toBe(false)
    expect(isConcealedSet(set!, true)).toBe(true)
  })
})

describe('decomposeChiitoitsu', () => {
  it('7種の対子なら成立する', () => {
    const d = decomposeChiitoitsu(ctx('1133557799m11p3p', '3p'))
    expect(d).not.toBeNull()
    expect(d?.groups).toHaveLength(7)
    expect(d?.wait).toBe('tanki')
    expect(d?.melds).toHaveLength(0)
  })

  it('同じ牌4枚を2組と数える形は認めない', () => {
    expect(decomposeChiitoitsu(ctx('1111m335577p99s9s', '9s'))).toBeNull()
  })

  it('鳴いていたら成立しない', () => {
    expect(decomposeChiitoitsu(ctx('1133557799m1p', '1p', { called: [chi('123s')] }))).toBeNull()
  })
})

describe('decomposeKokushi', () => {
  it('么九牌13種＋どれか1枚で成立する', () => {
    const d = decomposeKokushi(ctx('19m19p19s1234567z', '1m'))
    expect(d).not.toBeNull()
    expect(d?.form).toBe('kokushi')
    expect(d?.pair?.tiles).toEqual(['1m', '1m'])
  })

  it('中張牌が混ざれば成立しない', () => {
    expect(decomposeKokushi(ctx('19m19p12s1234567z', '1m'))).toBeNull()
  })
})

describe('decompose', () => {
  it('七対子と二盃口の両方に読める手は両方返す', () => {
    const results = decompose(ctx('1122334455667m', '7m'))
    expect(results.some((d) => d.form === 'chiitoitsu')).toBe(true)
    expect(results.some((d) => d.form === 'standard')).toBe(true)
  })
})
