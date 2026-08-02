import { describe, expect, it } from 'vitest'
import { EAST, SOUTH, parseTiles } from './tile'
import type { Tile } from './tile'
import { decompose } from './hand'
import type { CalledMeld, Decomposition, WinContext } from './hand'
import { countDoraHan, isPinfu, judgeYaku } from './yaku'
import type { YakuResult } from './yaku'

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

/** 分解をひとつ選んで役を判定する。複数の読み方がある手は pick で絞る */
function judge(c: WinContext, pick: (d: Decomposition) => boolean = () => true): YakuResult {
  const d = decompose(c).find(pick)
  if (!d) throw new Error('和了形になっていません')
  return judgeYaku(d, c)
}

function names(c: WinContext, pick?: (d: Decomposition) => boolean): string[] {
  return judge(c, pick).yaku.map((y) => y.name)
}

/** 成立した役の飜数。成立していなければ 0 */
function hanOf(c: WinContext, name: string, pick?: (d: Decomposition) => boolean): number {
  return judge(c, pick).yaku.find((y) => y.name === name)?.han ?? 0
}

const standard = (d: Decomposition) => d.form === 'standard'

/** 断幺九・平和になる素直な門前手（状況役の土台に使う） */
const PINFU = '234m567m345p78p55s'

describe('状況役', () => {
  it('立直・ダブル立直・一発', () => {
    expect(names(ctx(PINFU, '6p', { riichi: true }))).toContain('立直')
    const dbl = names(ctx(PINFU, '6p', { doubleRiichi: true }))
    expect(dbl).toContain('ダブル立直')
    expect(dbl).not.toContain('立直')
    expect(hanOf(ctx(PINFU, '6p', { doubleRiichi: true }), 'ダブル立直')).toBe(2)
    expect(names(ctx(PINFU, '6p', { riichi: true, ippatsu: true }))).toContain('一発')
  })

  it('立直していなければ一発は付かない', () => {
    expect(names(ctx(PINFU, '6p', { ippatsu: true }))).not.toContain('一発')
  })

  it('門前清自摸和は門前ツモのときだけ', () => {
    expect(names(ctx(PINFU, '6p', { tsumo: true }))).toContain('門前清自摸和')
    expect(names(ctx(PINFU, '6p'))).not.toContain('門前清自摸和')
    const called = ctx('567m345p78p55s', '6p', { tsumo: true, called: [chi('234m')] })
    expect(names(called)).not.toContain('門前清自摸和')
  })

  it('暗槓だけなら門前ツモが付く', () => {
    const c = ctx('234m567m34s99p', '5s', { tsumo: true, called: [ankan('8888p')] })
    expect(names(c)).toContain('門前清自摸和')
  })

  it('海底摸月はツモ・河底撈魚はロン', () => {
    expect(names(ctx(PINFU, '6p', { tsumo: true, haitei: true }))).toContain('海底摸月')
    expect(names(ctx(PINFU, '6p', { haitei: true }))).not.toContain('海底摸月')
    expect(names(ctx(PINFU, '6p', { houtei: true }))).toContain('河底撈魚')
    expect(names(ctx(PINFU, '6p', { tsumo: true, houtei: true }))).not.toContain('河底撈魚')
  })

  it('嶺上開花はツモ・槍槓はロン', () => {
    expect(names(ctx(PINFU, '6p', { tsumo: true, rinshan: true }))).toContain('嶺上開花')
    expect(names(ctx(PINFU, '6p', { chankan: true }))).toContain('槍槓')
    expect(names(ctx(PINFU, '6p', { tsumo: true, chankan: true }))).not.toContain('槍槓')
  })
})

describe('断幺九', () => {
  it('么九牌が1枚も無ければ成立する', () => {
    expect(names(ctx(PINFU, '6p'))).toContain('断幺九')
  })

  it('鳴いても成立する（喰いタンあり）', () => {
    const c = ctx('567m345p78p55s', '6p', { called: [chi('234m')] })
    expect(names(c)).toContain('断幺九')
  })

  it('么九牌が混ざれば成立しない', () => {
    expect(names(ctx('123m567m345p78p55s', '6p'))).not.toContain('断幺九')
    expect(names(ctx('234m567m345p78p11z', '6p'))).not.toContain('断幺九')
  })
})

describe('平和', () => {
  it('門前・全部順子・雀頭が役牌でない・両面待ちで成立する', () => {
    const c = ctx(PINFU, '6p')
    expect(names(c)).toContain('平和')
    expect(isPinfu(decompose(c)[0], c)).toBe(true)
  })

  it('鳴くと成立しない', () => {
    const c = ctx('567m345p78p55s', '6p', { called: [chi('234m')] })
    expect(names(c)).not.toContain('平和')
  })

  it('雀頭が役牌なら成立しない', () => {
    // 場風の東が雀頭
    expect(names(ctx('234m567m345p78p11z', '6p'))).not.toContain('平和')
    // 三元牌が雀頭
    expect(names(ctx('234m567m345p78p55z', '6p'))).not.toContain('平和')
  })

  it('客風の雀頭なら成立する', () => {
    // 西（3z）は場風でも自風でもない
    expect(names(ctx('234m567m345p78p33z', '6p'))).toContain('平和')
  })

  it('両面待ち以外では成立しない', () => {
    // 嵌張
    expect(names(ctx('234m567m345p68p55s', '7p'))).not.toContain('平和')
    // 辺張
    expect(names(ctx('12m456m789m345p55s', '3m'))).not.toContain('平和')
    // 単騎
    expect(names(ctx('123m456m789m345p5s', '5s'))).not.toContain('平和')
  })

  it('刻子があれば成立しない', () => {
    expect(names(ctx('222s234m567m34s99p', '5s'))).not.toContain('平和')
  })
})

describe('役牌', () => {
  const base = '234m567m345p55p'

  it('三元牌の刻子は1飜ずつ', () => {
    expect(names(ctx(`${base}55z`, '5z'))).toContain('役牌 白')
    expect(names(ctx(`${base}66z`, '6z'))).toContain('役牌 發')
    expect(names(ctx(`${base}77z`, '7z'))).toContain('役牌 中')
    expect(hanOf(ctx(`${base}55z`, '5z'), '役牌 白')).toBe(1)
  })

  it('鳴いた役牌も1飜', () => {
    const c = ctx('234m567m345p5p', '5p', { called: [pon('555z')] })
    expect(names(c)).toContain('役牌 白')
  })

  it('場風と自風はそれぞれ1飜', () => {
    // 場風は東、自風は南
    expect(names(ctx(`${base}11z`, '1z'))).toContain('場風 東')
    expect(names(ctx(`${base}22z`, '2z'))).toContain('自風 南')
  })

  it('客風の刻子には役が付かない', () => {
    const list = names(ctx(`${base}33z`, '3z'))
    expect(list).not.toContain('場風 西')
    expect(list).not.toContain('自風 西')
  })

  it('連風牌は場風と自風で合わせて2飜（※流儀差）', () => {
    const c = ctx(`${base}11z`, '1z', { seatWind: EAST, roundWind: EAST })
    expect(names(c)).toContain('場風 東')
    expect(names(c)).toContain('自風 東')
    expect(judge(c).han).toBe(2)
  })
})

describe('一盃口・二盃口', () => {
  it('門前なら一盃口1飜', () => {
    expect(hanOf(ctx('112233m456p78p55s', '6p'), '一盃口')).toBe(1)
  })

  it('鳴いていれば一盃口は付かない', () => {
    const c = ctx('123m456p78p55s', '6p', { called: [chi('123m')] })
    expect(names(c)).not.toContain('一盃口')
  })

  it('二盃口は3飜で、一盃口とは重ならない', () => {
    const c = ctx('112233m44556p11s', '6p')
    const list = names(c, standard)
    expect(list).toContain('二盃口')
    expect(list).not.toContain('一盃口')
    expect(hanOf(c, '二盃口', standard)).toBe(3)
  })
})

describe('食い下がりのある役', () => {
  it('三色同順は門前2飜・鳴いて1飜', () => {
    expect(hanOf(ctx('123m456m123p12s99p', '3s'), '三色同順')).toBe(2)
    const called = ctx('456m123p12s99p', '3s', { called: [chi('123m')] })
    expect(hanOf(called, '三色同順')).toBe(1)
  })

  it('一気通貫は門前2飜・鳴いて1飜', () => {
    expect(hanOf(ctx('123m456m789m45p55s', '3p'), '一気通貫')).toBe(2)
    const called = ctx('456m789m45p55s', '3p', { called: [chi('123m')] })
    expect(hanOf(called, '一気通貫')).toBe(1)
  })

  it('混全帯幺九は門前2飜・鳴いて1飜', () => {
    expect(hanOf(ctx('123m789p111z12s99m', '3s'), '混全帯幺九')).toBe(2)
    const called = ctx('789p111z12s99m', '3s', { called: [chi('123m')] })
    expect(hanOf(called, '混全帯幺九')).toBe(1)
  })

  it('純全帯幺九は門前3飜・鳴いて2飜', () => {
    expect(hanOf(ctx('123m789m123p78s99p', '9s'), '純全帯幺九')).toBe(3)
    const called = ctx('789m123p78s99p', '9s', { called: [chi('123m')] })
    expect(hanOf(called, '純全帯幺九')).toBe(2)
  })

  it('混一色は門前3飜・鳴いて2飜', () => {
    expect(hanOf(ctx('123m456m789m11z22z', '1z'), '混一色')).toBe(3)
    const called = ctx('456m789m11z22z', '1z', { called: [chi('123m')] })
    expect(hanOf(called, '混一色')).toBe(2)
  })

  it('清一色は門前6飜・鳴いて5飜', () => {
    expect(hanOf(ctx('123m456m789m11m23m', '1m'), '清一色', standard)).toBe(6)
    const called = ctx('456m789m11m23m', '1m', { called: [chi('123m')] })
    expect(hanOf(called, '清一色')).toBe(5)
  })

  it('清一色と混一色は重ならない', () => {
    const list = names(ctx('123m456m789m11m23m', '1m'), standard)
    expect(list).toContain('清一色')
    expect(list).not.toContain('混一色')
  })

  it('純全帯幺九と混全帯幺九は重ならない', () => {
    const list = names(ctx('123m789m123p78s99p', '9s'))
    expect(list).toContain('純全帯幺九')
    expect(list).not.toContain('混全帯幺九')
  })
})

describe('刻子系の役', () => {
  it('三色同刻は鳴いても2飜', () => {
    expect(hanOf(ctx('111m111p11s456m99p', '1s'), '三色同刻')).toBe(2)
    const called = ctx('111m111p456m9p', '9p', { called: [pon('111s')] })
    expect(hanOf(called, '三色同刻')).toBe(2)
  })

  it('対々和は2飜', () => {
    // 3p ロンで 333p が明刻になるので三暗刻は付かない
    const c = ctx('111m33p999m22z', '3p', { called: [pon('555s')] })
    expect(hanOf(c, '対々和')).toBe(2)
    expect(names(c)).not.toContain('三暗刻')
  })

  it('三暗刻は2飜。ロンで完成した刻子は暗刻に数えない', () => {
    const tsumo = ctx('111m333p999m2z', '2z', { tsumo: true, called: [pon('555s')] })
    expect(hanOf(tsumo, '三暗刻')).toBe(2)
    // 999m をロンで完成させると暗刻は2つになる
    const ron = ctx('111m333p99m22z', '9m', { called: [pon('555s')] })
    expect(names(ron)).not.toContain('三暗刻')
  })

  it('三槓子は2飜', () => {
    const c = ctx('45m99p', '6m', {
      called: [ankan('1111m'), minkan('2222p'), ankan('3333s')],
    })
    expect(hanOf(c, '三槓子')).toBe(2)
  })

  it('小三元は2飜（役牌2つと重なって実質4飜）', () => {
    const c = ctx('555z666z77z234m56m', '7m')
    expect(hanOf(c, '小三元')).toBe(2)
    expect(names(c)).toContain('役牌 白')
    expect(names(c)).toContain('役牌 發')
  })

  it('混老頭は2飜。チャンタとは重ねない（※流儀差）', () => {
    const c = ctx('111m999s111z22z99p', '2z')
    const list = names(c)
    expect(list).toContain('混老頭')
    expect(list).toContain('対々和')
    expect(list).not.toContain('混全帯幺九')
    expect(hanOf(c, '混老頭')).toBe(2)
  })
})

describe('七対子', () => {
  it('七対子は2飜', () => {
    const chiitoi = (d: Decomposition) => d.form === 'chiitoitsu'
    const c = ctx('1133557799m11p3p', '3p')
    expect(hanOf(c, '七対子', chiitoi)).toBe(2)
  })

  it('断幺九や混一色と複合する', () => {
    expect(names(ctx('2233445566m22p8p', '8p'))).toContain('断幺九')
    expect(names(ctx('223344556677m1z', '1z'))).toContain('混一色')
  })

  it('么九牌だけなら混老頭が付く', () => {
    // 字牌だけにすると字一色（役満）になってしまうので老頭牌を混ぜる
    const c = ctx('1199m1199p1122z3z', '3z')
    const list = names(c)
    expect(list).toContain('七対子')
    expect(list).toContain('混老頭')
  })
})

describe('役満', () => {
  it('国士無双', () => {
    const r = judge(ctx('19m19p19s1234567z', '1m'))
    expect(r.yaku.map((y) => y.name)).toEqual(['国士無双'])
    expect(r.yakuman).toBe(1)
    expect(r.han).toBe(0)
  })

  it('四暗刻', () => {
    const c = ctx('111m333p555s999m2z', '2z', { tsumo: true })
    expect(names(c)).toContain('四暗刻')
  })

  it('ロンで4つ目の刻子が完成した場合は四暗刻にならない', () => {
    // 2z 単騎ロンなら4つとも暗刻のままだが、刻子をロンで完成させると明刻になる
    const c = ctx('111m333p55s999m22z', '5s')
    expect(names(c, standard)).not.toContain('四暗刻')
  })

  it('大三元', () => {
    expect(names(ctx('555z666z77z234m11p', '7z'))).toContain('大三元')
  })

  it('小四喜と大四喜', () => {
    expect(names(ctx('111z222z33z44z234m', '3z'))).toContain('小四喜')
    const dai = names(ctx('111z222z333z444z1m', '1m'))
    expect(dai).toContain('大四喜')
    expect(dai).not.toContain('小四喜')
  })

  it('字一色（4面子1雀頭でも七対子でも）', () => {
    expect(names(ctx('111z222z333z555z6z', '6z'))).toContain('字一色')
    expect(names(ctx('1122334455667z', '7z'))).toContain('字一色')
  })

  it('清老頭', () => {
    expect(names(ctx('111m999m111p999p9s', '9s'))).toContain('清老頭')
  })

  it('緑一色', () => {
    expect(names(ctx('234s234s666s888s6z', '6z'))).toContain('緑一色')
  })

  it('四槓子', () => {
    const c = ctx('5m', '5m', {
      called: [ankan('1111m'), ankan('2222p'), ankan('3333s'), minkan('4444m')],
    })
    expect(names(c)).toContain('四槓子')
  })

  it('九蓮宝燈', () => {
    expect(names(ctx('1112345678999m', '5m'), standard)).toContain('九蓮宝燈')
  })

  it('役満が成立したら通常役は数えない', () => {
    const r = judge(ctx('555z666z77z234m11p', '7z'))
    expect(r.han).toBe(0)
    expect(r.yaku.map((y) => y.name)).not.toContain('役牌 白')
  })

  it('複数の役満は倍数が足される', () => {
    // 字一色かつ四暗刻（2z 単騎ロンで刻子はすべて暗刻のまま）
    const r = judge(ctx('111z333z555z777z2z', '2z'))
    expect(r.yakuman).toBe(2)
  })
})

describe('countDoraHan', () => {
  it('ドラ表示牌の次の牌を数える', () => {
    const c = ctx('234m567m345p78p55s', '6p', { doraIndicators: ['1m'] })
    expect(countDoraHan(c).dora).toBe(1)
    expect(countDoraHan(c).total).toBe(1)
  })

  it('表示牌が複数あればすべて数える', () => {
    const c = ctx('234m567m345p78p55s', '6p', { doraIndicators: ['1m', '4s'] })
    // ドラは 2m（1枚）と 5s（2枚）
    expect(countDoraHan(c).dora).toBe(3)
  })

  it('赤五は赤ドラとして数える', () => {
    const c = ctx('406m234m345p78p55s', '6p')
    const d = countDoraHan(c)
    expect(d.red).toBe(1)
    expect(d.total).toBe(1)
  })

  it('副露の牌もドラに数える', () => {
    const c = ctx('456m789m45p11p', '3p', {
      called: [pon('222s')],
      doraIndicators: ['1s'],
    })
    expect(countDoraHan(c).dora).toBe(3)
  })

  it('裏ドラは立直しているときだけ数える', () => {
    const tiles = '234m567m345p78p55s'
    const noRiichi = ctx(tiles, '6p', { uraIndicators: ['4p'] })
    expect(countDoraHan(noRiichi).ura).toBe(0)

    const riichi = ctx(tiles, '6p', { riichi: true, uraIndicators: ['4p'] })
    expect(countDoraHan(riichi).ura).toBe(1)

    const doubleRiichi = ctx(tiles, '6p', { doubleRiichi: true, uraIndicators: ['4p'] })
    expect(countDoraHan(doubleRiichi).ura).toBe(1)
  })

  it('表示牌が無ければ0', () => {
    expect(countDoraHan(ctx('234m567m345p78p55s', '6p')).total).toBe(0)
  })

  it('ドラは役ではないので役の一覧には入らない', () => {
    const c = ctx('234m567m345p78p55s', '6p', { doraIndicators: ['1m'] })
    expect(names(c).some((n) => n.includes('ドラ'))).toBe(false)
  })
})

describe('judgeYaku の合計', () => {
  it('飜の合計は各役の飜を足したもの', () => {
    const r = judge(ctx('234m567m345p78p55s', '6p', { riichi: true, ippatsu: true }))
    // 立直1＋一発1＋平和1＋断幺九1
    expect(r.han).toBe(4)
    expect(r.han).toBe(r.yaku.reduce((a, y) => a + y.han, 0))
    expect(r.yakuman).toBe(0)
  })

  it('役が無ければ空になる', () => {
    // 鳴いた么九牌混じりの手。役が付く要素が無い
    const c = ctx('456m789m45p11p', '3p', { called: [pon('222s')] })
    expect(judge(c).yaku).toHaveLength(0)
    expect(judge(c).han).toBe(0)
  })
})
