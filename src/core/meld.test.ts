import { describe, expect, it } from 'vitest'
import { parseTiles, stringifyTiles, type Tile } from './tile'
import {
  chiOptions,
  isWinningShape,
  judgeCalls,
  judgeNineTerminals,
  kuikaeTiles,
  yaochuEntries,
} from './meld'

const T = (notation: string): Tile[] => parseTiles(notation)

describe('九種九牌', () => {
  it('么九牌の種類が9種類あれば成立する', () => {
    // 1m 9m 1p 9p 1s 9s 東 南 西 の 9 種類
    const hand = T('19m19p19s123z4567m')
    const r = judgeNineTerminals(hand)
    expect(r.kinds).toBe(9)
    expect(r.ok).toBe(true)
  })

  it('8種類なら惜しくても不成立', () => {
    const hand = T('19m19p19s12z34567m')
    const r = judgeNineTerminals(hand)
    expect(r.kinds).toBe(8)
    expect(r.ok).toBe(false)
    expect(r.reason).toContain('1種類足りない')
  })

  it('同じ么九牌が何枚あっても1種類として数える', () => {
    // 么九牌は 13 枚あるが、種類は 1m 9m 1p 9p 1s 9s 東 南 の 8 種類
    const hand = T('119m199p119s1122z')
    const r = judgeNineTerminals(hand)
    expect(r.tileCount).toBe(13)
    expect(r.kinds).toBe(8)
    expect(r.ok).toBe(false)
    expect(r.reason).toContain('1種類と数える')
  })

  it('2や8は么九牌ではない', () => {
    const hand = T('28m28p28s1234z345m')
    const r = judgeNineTerminals(hand)
    expect(r.kinds).toBe(4)
  })

  it('赤五は么九牌に数えない', () => {
    const hand = T('19m0p19s1234z234m')
    expect(judgeNineTerminals(hand).kinds).toBe(8)
  })

  it('内訳は牌の順に、枚数つきで返る', () => {
    const entries = yaochuEntries(T('119m9p55s77z'))
    expect(entries.map((e) => e.tile)).toEqual(['1m', '9m', '9p', '7z'])
    expect(entries.map((e) => e.count)).toEqual([2, 1, 1, 2])
  })
})

describe('ポン・カン', () => {
  const hand = T('11m222p345s67s99z')

  it('同じ牌が2枚あればどの位置からでもポンできる', () => {
    for (const seat of ['kamicha', 'toimen', 'shimocha'] as const) {
      expect(judgeCalls(hand, '1m', seat).pon.possible).toBe(true)
    }
  })

  it('1枚しかなければポンできない', () => {
    expect(judgeCalls(hand, '3s', 'toimen').pon.possible).toBe(false)
  })

  it('3枚あれば大明槓できる（ポンも同時に可能）', () => {
    const r = judgeCalls(hand, '2p', 'shimocha')
    expect(r.kan.possible).toBe(true)
    expect(r.pon.possible).toBe(true)
  })

  it('2枚では大明槓できない', () => {
    expect(judgeCalls(hand, '1m', 'kamicha').kan.possible).toBe(false)
  })

  it('赤五は普通の五と同じ牌として数える', () => {
    const withRed = T('0m5m123p456s789s1z')
    expect(judgeCalls(withRed, '5m', 'toimen').pon.possible).toBe(true)
  })
})

describe('チー', () => {
  it('上家からなら順子になる形でチーできる', () => {
    const r = judgeCalls(T('34m123p456p789s11z'), '2m', 'kamicha')
    expect(r.chi.possible).toBe(true)
    expect(r.chi.options).toHaveLength(1)
    expect(stringifyTiles(r.chi.options[0].meld)).toBe('234m')
  })

  it('対面・下家からはチーできない', () => {
    for (const seat of ['toimen', 'shimocha'] as const) {
      const r = judgeCalls(T('34m123p456p789s11z'), '2m', seat)
      expect(r.chi.possible).toBe(false)
      expect(r.chi.reason).toContain('上家')
    }
  })

  it('字牌はチーできない', () => {
    const r = judgeCalls(T('1122z345m678p99s'), '1z', 'kamicha')
    expect(r.chi.possible).toBe(false)
    expect(r.chi.options).toHaveLength(0)
  })

  it('順子の作り方が複数あれば選択肢を全部返す', () => {
    // 4m を鳴くのに 23m / 35m / 56m の 3 通り
    const options = chiOptions(T('23m56m123p456p9s'), '4m')
    expect(options.map((o) => stringifyTiles(o.use))).toEqual(['23m', '35m', '56m'])
  })

  it('端の牌は外側の形を作らない', () => {
    expect(chiOptions(T('23m456p789s11z2s'), '1m').map((o) => stringifyTiles(o.use))).toEqual(['23m'])
    expect(chiOptions(T('78m456p123s11z2s'), '9m').map((o) => stringifyTiles(o.use))).toEqual(['78m'])
  })

  it('別の色の牌では順子にならない', () => {
    expect(chiOptions(T('34p345s678s11z2m'), '2m')).toHaveLength(0)
  })

  it('赤五しかなければ赤五を使う', () => {
    const options = chiOptions(T('0m6m123p456p789s'), '4m')
    expect(options.map((o) => o.use)).toContainEqual(['0m', '6m'])
  })
})

describe('ロン（形の判定）', () => {
  it('待ちになっていればロンできる', () => {
    const r = judgeCalls(T('123m456m789m123p9p'), '9p', 'toimen')
    expect(r.ron.possible).toBe(true)
  })

  it('形になっていなければロンできない', () => {
    expect(judgeCalls(T('123m456m789m123p5s'), '9p', 'toimen').ron.possible).toBe(false)
  })

  it('七対子・国士無双も形として認める', () => {
    expect(isWinningShape(T('1122m3344p5566s77z'))).toBe(true)
    expect(isWinningShape(T('19m19p19s12345677z'))).toBe(true)
  })

  it('14枚でなければアガリの形ではない', () => {
    expect(isWinningShape(T('123m456m789m123p'))).toBe(false)
  })
})

describe('鳴ける宣言の一覧', () => {
  it('ポンとチーが同時に可能なこともある', () => {
    const r = judgeCalls(T('33m45m123p456p78s'), '3m', 'kamicha')
    expect(r.possible).toContain('pon')
    expect(r.possible).toContain('chi')
  })

  it('何も鳴けないときは空になる', () => {
    const r = judgeCalls(T('19m19p19s1234567z'), '5m', 'kamicha')
    expect(r.possible).toEqual([])
  })
})

describe('食い替え', () => {
  it('鳴いた牌と同じ牌は切れない', () => {
    expect(kuikaeTiles('3m', T('3m3m'))).toEqual(['3m'])
  })

  it('両面でチーしたら反対側の牌も切れない', () => {
    expect(kuikaeTiles('1m', T('23m')).sort()).toEqual(['1m', '4m'])
    expect(kuikaeTiles('7m', T('56m')).sort()).toEqual(['4m', '7m'])
  })

  it('嵌張・辺張でチーした場合は鳴いた牌だけ', () => {
    expect(kuikaeTiles('4m', T('35m'))).toEqual(['4m'])
    expect(kuikaeTiles('3m', T('12m'))).toEqual(['3m'])
    expect(kuikaeTiles('7s', T('89s'))).toEqual(['7s'])
  })
})
