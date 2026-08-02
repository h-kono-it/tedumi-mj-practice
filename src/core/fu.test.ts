import { describe, expect, it } from 'vitest'
import { EAST, SOUTH, parseTiles } from './tile'
import type { Tile } from './tile'
import { decompose } from './hand'
import type { CalledMeld, Decomposition, WinContext } from './hand'
import { calcFu, roundUpFu } from './fu'
import type { FuResult } from './fu'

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

function minkan(notation: string): CalledMeld {
  return { kind: 'kantsu', tiles: parseTiles(notation), open: true }
}

/** 分解をひとつ選んで符を出す。複数の読み方がある手は pick で絞る */
function fuOf(c: WinContext, pick: (d: Decomposition) => boolean = () => true): FuResult {
  const d = decompose(c).find(pick)
  if (!d) throw new Error('和了形になっていません')
  return calcFu(d, c)
}

/** 内訳から特定の項目の符を引く。無ければ undefined */
function itemFu(r: FuResult, label: string): number | undefined {
  return r.items.find((i) => i.label === label)?.fu
}

function labels(r: FuResult): string[] {
  return r.items.map((i) => i.label)
}

describe('roundUpFu', () => {
  it('10符単位に切り上げる', () => {
    expect(roundUpFu(20)).toBe(20)
    expect(roundUpFu(22)).toBe(30)
    expect(roundUpFu(30)).toBe(30)
    expect(roundUpFu(32)).toBe(40)
    expect(roundUpFu(38)).toBe(40)
    expect(roundUpFu(48)).toBe(50)
    expect(roundUpFu(62)).toBe(70)
  })
})

describe('副底と和了り方の符', () => {
  it('門前ロンは副底20符＋10符', () => {
    // 45m123m789m345p99s に 6m ロン。面子・雀頭・待ちはすべて0符なので副底＋門前ロンだけ
    const r = fuOf(ctx('45m123m789m345p99s', '6m'))
    expect(itemFu(r, '副底')).toBe(20)
    expect(itemFu(r, '門前ロン')).toBe(10)
    expect(r.raw).toBe(30)
    expect(r.fu).toBe(30)
  })

  it('ツモは2符。門前ロンの10符は付かない', () => {
    // 平和だとツモの2符を付けない特例に入ってしまうので、嵌張待ちの手で見る
    const r = fuOf(ctx('13m456m789m345p99s', '2m', { tsumo: true }))
    expect(itemFu(r, 'ツモ')).toBe(2)
    expect(labels(r)).not.toContain('門前ロン')
    expect(r.raw).toBe(24)
    expect(r.fu).toBe(30)
  })

  it('鳴いていれば門前ロンの10符は付かない', () => {
    const r = fuOf(ctx('456m789m34s99p', '5s', { called: [pon('222s')] }))
    expect(labels(r)).not.toContain('門前ロン')
    expect(r.raw).toBe(22)
  })

  it('暗槓は門前を崩さないので門前ロンの10符が付く', () => {
    const r = fuOf(ctx('234m567m34s99p', '5s', { called: [ankan('8888p')] }))
    expect(itemFu(r, '門前ロン')).toBe(10)
  })
})

describe('面子の符', () => {
  it('明刻は中張牌2符・么九牌4符', () => {
    const simple = fuOf(ctx('456m789m34s99p', '5s', { called: [pon('222s')] }))
    expect(itemFu(simple, '明刻（中張牌）')).toBe(2)
    expect(simple.raw).toBe(22)

    const yaochu = fuOf(ctx('456m789m34s22p', '5s', { called: [pon('999s')] }))
    expect(itemFu(yaochu, '明刻（么九牌）')).toBe(4)
    expect(yaochu.raw).toBe(24)
  })

  it('暗刻は中張牌4符・么九牌8符', () => {
    const simple = fuOf(ctx('222s234m567m34s99p', '5s'))
    expect(itemFu(simple, '暗刻（中張牌）')).toBe(4)
    expect(simple.raw).toBe(34)
    expect(simple.fu).toBe(40)

    const yaochu = fuOf(ctx('999s234m567m34s22p', '5s'))
    expect(itemFu(yaochu, '暗刻（么九牌）')).toBe(8)
    expect(yaochu.raw).toBe(38)
    expect(yaochu.fu).toBe(40)
  })

  it('明槓は中張牌8符・么九牌16符', () => {
    const simple = fuOf(ctx('234m567m34s99p', '5s', { called: [minkan('8888p')] }))
    expect(itemFu(simple, '明槓（中張牌）')).toBe(8)
    expect(simple.fu).toBe(30)

    const yaochu = fuOf(ctx('234m567m34s99p', '5s', { called: [minkan('1111z')] }))
    expect(itemFu(yaochu, '明槓（么九牌）')).toBe(16)
    expect(yaochu.fu).toBe(40)
  })

  it('暗槓は中張牌16符・么九牌32符', () => {
    const simple = fuOf(ctx('234m567m34s99p', '5s', { called: [ankan('8888p')] }))
    expect(itemFu(simple, '暗槓（中張牌）')).toBe(16)
    expect(simple.raw).toBe(46)
    expect(simple.fu).toBe(50)

    const yaochu = fuOf(ctx('234m567m34s99p', '5s', { called: [ankan('1111z')] }))
    expect(itemFu(yaochu, '暗槓（么九牌）')).toBe(32)
    expect(yaochu.raw).toBe(62)
    expect(yaochu.fu).toBe(70)
  })

  it('順子は0符', () => {
    const r = fuOf(ctx('45m123m789m345p99s', '6m'))
    expect(r.items.filter((i) => i.label === '順子')).toHaveLength(4)
    expect(itemFu(r, '順子')).toBe(0)
  })

  it('ロンで完成した刻子は明刻として数える', () => {
    // 11p と 11s の双碰。1p ロンなら明刻4符、1p ツモなら暗刻8符
    const shanpon = (d: Decomposition) => d.wait === 'shanpon'
    const ron = fuOf(ctx('11p11s234m567m789m', '1p'), shanpon)
    expect(itemFu(ron, '明刻（么九牌）')).toBe(4)
    expect(ron.raw).toBe(34)
    expect(ron.fu).toBe(40)

    const tsumo = fuOf(ctx('11p11s234m567m789m', '1p', { tsumo: true }), shanpon)
    expect(itemFu(tsumo, '暗刻（么九牌）')).toBe(8)
    expect(tsumo.raw).toBe(30)
    expect(tsumo.fu).toBe(30)
  })

  it('符は面子の内訳として牌も持つ（ドリルで牌を並べて見せるため）', () => {
    const r = fuOf(ctx('222s234m567m34s99p', '5s'))
    expect(r.items.find((i) => i.label === '暗刻（中張牌）')?.tiles).toEqual(['2s', '2s', '2s'])
  })
})

describe('雀頭の符', () => {
  const base = '123m456m789m345p'

  it('三元牌の雀頭は2符', () => {
    const r = fuOf(ctx(`${base}5z`, '5z'))
    expect(itemFu(r, '雀頭（役牌）')).toBe(2)
  })

  it('場風の雀頭は2符', () => {
    // 場風は東（1z）、自風は南
    const r = fuOf(ctx(`${base}1z`, '1z'))
    expect(itemFu(r, '雀頭（役牌）')).toBe(2)
  })

  it('自風の雀頭は2符', () => {
    const r = fuOf(ctx(`${base}2z`, '2z'))
    expect(itemFu(r, '雀頭（役牌）')).toBe(2)
  })

  it('客風の雀頭は0符', () => {
    // 西（3z）は場風でも自風でもない
    const r = fuOf(ctx(`${base}3z`, '3z'))
    expect(itemFu(r, '雀頭')).toBe(0)
    expect(labels(r)).not.toContain('雀頭（役牌）')
  })

  it('数牌の雀頭は0符', () => {
    const r = fuOf(ctx('45m123m789m345p99s', '6m'))
    expect(itemFu(r, '雀頭')).toBe(0)
  })

  it('連風牌の雀頭は2符（※流儀差：4符とする流儀もある）', () => {
    const r = fuOf(ctx(`${base}1z`, '1z', { seatWind: EAST, roundWind: EAST }))
    expect(itemFu(r, '雀頭（連風牌）')).toBe(2)
  })
})

describe('待ちの符', () => {
  it('嵌張待ちは2符', () => {
    // 13m の間に 2m
    const r = fuOf(ctx('13m456m789m345p99s', '2m'))
    expect(itemFu(r, '嵌張待ち')).toBe(2)
    expect(r.raw).toBe(32)
    expect(r.fu).toBe(40)
  })

  it('辺張待ちは2符', () => {
    // 12m に 3m
    const r = fuOf(ctx('12m456m789m345p99s', '3m'))
    expect(itemFu(r, '辺張待ち')).toBe(2)
    expect(r.fu).toBe(40)
  })

  it('単騎待ちは2符', () => {
    const r = fuOf(ctx('123m456m789m345p9s', '9s'))
    expect(itemFu(r, '単騎待ち')).toBe(2)
    expect(r.fu).toBe(40)
  })

  it('両面待ちは0符', () => {
    const r = fuOf(ctx('45m123m789m345p99s', '6m'))
    expect(itemFu(r, '両面待ち')).toBe(0)
  })

  it('双碰待ちは0符', () => {
    const r = fuOf(ctx('11p11s234m567m789m', '1p'), (d) => d.wait === 'shanpon')
    expect(itemFu(r, '双碰待ち')).toBe(0)
  })
})

describe('符が固定される形', () => {
  it('平和ツモは20符固定（ツモの2符を付けない）', () => {
    const r = fuOf(ctx('45m123m789m345p99s', '6m', { tsumo: true }), (d) => d.wait === 'ryanmen')
    expect(r.fu).toBe(20)
    expect(r.raw).toBe(20)
    expect(r.items).toHaveLength(1)
    expect(labels(r)).not.toContain('ツモ')
  })

  it('平和ロンは30符（副底＋門前ロン）', () => {
    const r = fuOf(ctx('45m123m789m345p99s', '6m'))
    expect(r.fu).toBe(30)
  })

  it('七対子は25符固定', () => {
    const ron = fuOf(ctx('1133557799m11p3p', '3p'))
    expect(ron.fu).toBe(25)
    expect(ron.raw).toBe(25)
    expect(ron.items).toEqual([{ label: '七対子', fu: 25 }])

    // ツモでも2符は付かず25符のまま
    const tsumo = fuOf(ctx('1133557799m11p3p', '3p', { tsumo: true }))
    expect(tsumo.fu).toBe(25)
  })

  it('喰い平和は30符', () => {
    // 鳴いて全部順子・雀頭は数牌・両面待ち。素点は20符しか付かないので30符に上げる
    const r = fuOf(ctx('234m567m34p55s', '2p', { called: [chi('678p')] }))
    expect(r.raw).toBe(30)
    expect(r.fu).toBe(30)
    expect(itemFu(r, '喰い平和の特例')).toBe(10)
  })

  it('喰い平和のツモは特例を使わずに22符→30符', () => {
    const r = fuOf(ctx('234m567m34p55s', '2p', { called: [chi('678p')], tsumo: true }))
    expect(r.raw).toBe(22)
    expect(r.fu).toBe(30)
    expect(labels(r)).not.toContain('喰い平和の特例')
  })

  it('国士無双は副底だけ返す（役満なので符は点数に効かない）', () => {
    const r = fuOf(ctx('19m19p19s1234567z', '1m'))
    expect(r.fu).toBe(20)
    expect(r.items).toEqual([{ label: '副底', fu: 20 }])
  })
})

describe('内訳の合計', () => {
  const cases: WinContext[] = [
    ctx('45m123m789m345p99s', '6m'),
    ctx('45m123m789m345p99s', '6m', { tsumo: true }),
    ctx('222s234m567m34s99p', '5s'),
    ctx('13m456m789m345p99s', '2m'),
    ctx('123m456m789m345p1z', '1z'),
    ctx('234m567m34s99p', '5s', { called: [ankan('1111z')] }),
    ctx('456m789m34s99p', '5s', { called: [pon('222s')] }),
    ctx('234m567m34p55s', '2p', { called: [chi('678p')] }),
    ctx('1133557799m11p3p', '3p'),
    ctx('19m19p19s1234567z', '1m'),
  ]

  it('items の合計が raw に一致する', () => {
    for (const c of cases) {
      const r = fuOf(c)
      const sum = r.items.reduce((a, i) => a + i.fu, 0)
      expect(sum).toBe(r.raw)
    }
  })

  it('raw を切り上げたものが fu になる（25符固定の七対子を除く）', () => {
    for (const c of cases) {
      const r = fuOf(c)
      if (r.fu === 25) continue
      expect(r.fu).toBe(roundUpFu(r.raw))
    }
  })

  it('符はどの手でも20符以上になる', () => {
    for (const c of cases) expect(fuOf(c).fu).toBeGreaterThanOrEqual(20)
  })
})
