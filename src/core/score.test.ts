import { describe, expect, it } from 'vitest'
import { EAST, NORTH, SOUTH, WEST, parseTiles } from './tile'
import type { Tile } from './tile'
import type { CalledMeld, WinContext } from './hand'
import { basePoints, calcPayments, evaluateHand, seatName } from './score'
import type { Seat } from './score'

/** 子（南家）の和了 */
const KO: Seat = SOUTH
/** 親（東家）の和了 */
const OYA: Seat = EAST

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

function pon(notation: string): CalledMeld {
  return { kind: 'koutsu', tiles: parseTiles(notation), open: true }
}

describe('basePoints', () => {
  it('基本点は fu × 2^(2+han)', () => {
    expect(basePoints(30, 1)).toBe(240)
    expect(basePoints(20, 2)).toBe(320)
    expect(basePoints(25, 2)).toBe(400)
    expect(basePoints(30, 4)).toBe(1920)
  })

  it('切り上げ満貫は採用しない（30符4飜は1920のまま）', () => {
    expect(basePoints(30, 4)).toBe(1920)
    expect(basePoints(60, 3)).toBe(1920)
  })

  it('計算上2000点を超えたら満貫で頭打ち', () => {
    expect(basePoints(40, 4)).toBe(2000)
    expect(basePoints(70, 3)).toBe(2000)
  })

  it('飜数による頭打ち', () => {
    expect(basePoints(30, 5)).toBe(2000)
    expect(basePoints(30, 6)).toBe(3000)
    expect(basePoints(30, 8)).toBe(4000)
    expect(basePoints(30, 11)).toBe(6000)
    expect(basePoints(30, 13)).toBe(8000)
    expect(basePoints(0, 0, 1)).toBe(8000)
    expect(basePoints(0, 0, 2)).toBe(16000)
  })
})

describe('calcPayments（ロン）', () => {
  it('子・30符1飜ロンは1000点', () => {
    const r = calcPayments({ fu: 30, han: 1, winner: KO, tsumo: false, loser: EAST })
    expect(r.ronPayment).toBe(1000)
    expect(r.payments[EAST]).toBe(1000)
    expect(r.income).toBe(1000)
  })

  it('子・七対子ロン（25符2飜）は1600点', () => {
    expect(calcPayments({ fu: 25, han: 2, winner: KO, tsumo: false, loser: WEST }).ronPayment).toBe(
      1600,
    )
  })

  it('子・30符4飜ロンは7700点（切り上げ満貫なし）', () => {
    const r = calcPayments({ fu: 30, han: 4, winner: KO, tsumo: false, loser: EAST })
    expect(r.ronPayment).toBe(7700)
    expect(r.limit).toBeNull()
  })

  it('親・30符4飜ロンは11600点', () => {
    const r = calcPayments({ fu: 30, han: 4, winner: OYA, tsumo: false, loser: SOUTH })
    expect(r.ronPayment).toBe(11600)
    expect(r.payments[SOUTH]).toBe(11600)
  })

  it('子・40符4飜ロンは満貫8000点', () => {
    const r = calcPayments({ fu: 40, han: 4, winner: KO, tsumo: false, loser: EAST })
    expect(r.ronPayment).toBe(8000)
    expect(r.limit).toBe('mangan')
    expect(r.limitLabel).toBe('満貫')
  })

  it('親・跳満ロンは18000点', () => {
    const r = calcPayments({ fu: 30, han: 6, winner: OYA, tsumo: false, loser: NORTH })
    expect(r.ronPayment).toBe(18000)
    expect(r.limitLabel).toBe('跳満')
  })

  it('60符3飜も7700点', () => {
    expect(calcPayments({ fu: 60, han: 3, winner: KO, tsumo: false, loser: EAST }).ronPayment).toBe(
      7700,
    )
  })

  it('放銃者以外は払わない', () => {
    const r = calcPayments({ fu: 30, han: 3, winner: KO, tsumo: false, loser: WEST })
    expect(r.payments[EAST]).toBe(0)
    expect(r.payments[WEST]).toBe(3900)
    expect(r.payments[NORTH]).toBe(0)
    expect(r.payments[SOUTH]).toBe(0)
  })
})

describe('calcPayments（ツモ）', () => {
  it('子・平和ツモ（20符2飜）は 親700 / 子400 の合計1500点', () => {
    const r = calcPayments({ fu: 20, han: 2, winner: KO, tsumo: true })
    expect(r.fromDealer).toBe(700)
    expect(r.fromNonDealer).toBe(400)
    expect(r.points).toBe(1500)
    expect(r.payments[EAST]).toBe(700)
    expect(r.payments[WEST]).toBe(400)
    expect(r.payments[NORTH]).toBe(400)
    expect(r.payments[SOUTH]).toBe(0)
  })

  it('子・20符4飜ツモは 親2600 / 子1300', () => {
    const r = calcPayments({ fu: 20, han: 4, winner: KO, tsumo: true })
    expect(r.fromDealer).toBe(2600)
    expect(r.fromNonDealer).toBe(1300)
    expect(r.points).toBe(5200)
  })

  it('親・20符2飜ツモは各家700点ずつ', () => {
    const r = calcPayments({ fu: 20, han: 2, winner: OYA, tsumo: true })
    expect(r.fromNonDealer).toBe(700)
    expect(r.points).toBe(2100)
    expect(r.payments[SOUTH]).toBe(700)
    expect(r.payments[WEST]).toBe(700)
    expect(r.payments[NORTH]).toBe(700)
    expect(r.payments[EAST]).toBe(0)
  })

  it('子・満貫ツモは 親4000 / 子2000', () => {
    const r = calcPayments({ fu: 30, han: 5, winner: KO, tsumo: true })
    expect(r.fromDealer).toBe(4000)
    expect(r.fromNonDealer).toBe(2000)
    expect(r.points).toBe(8000)
  })

  it('子・役満ツモは 親16000 / 子8000', () => {
    const r = calcPayments({ fu: 20, han: 0, yakuman: 1, winner: KO, tsumo: true })
    expect(r.fromDealer).toBe(16000)
    expect(r.fromNonDealer).toBe(8000)
    expect(r.points).toBe(32000)
    expect(r.limitLabel).toBe('役満')
  })

  it('親・役満ツモは各家16000点ずつ', () => {
    const r = calcPayments({ fu: 20, han: 0, yakuman: 1, winner: OYA, tsumo: true })
    expect(r.fromNonDealer).toBe(16000)
    expect(r.points).toBe(48000)
  })

  it('各支払いは100点単位に切り上げる', () => {
    // 20符3飜 = 基本点640。子ツモなら 640→700、親から 1280→1300
    const r = calcPayments({ fu: 20, han: 3, winner: KO, tsumo: true })
    expect(r.fromNonDealer).toBe(700)
    expect(r.fromDealer).toBe(1300)
  })
})

describe('積み棒と供託', () => {
  it('ロンは放銃者が1本場につき300点を上乗せする', () => {
    const r = calcPayments({
      fu: 30,
      han: 4,
      winner: KO,
      tsumo: false,
      loser: EAST,
      honba: 2,
      riichiSticks: 1,
    })
    expect(r.payments[EAST]).toBe(7700 + 600)
    expect(r.honbaPoints).toBe(600)
    expect(r.riichiPoints).toBe(1000)
    expect(r.income).toBe(7700 + 600 + 1000)
    // 支払いの合計＋供託が和了者の収入と一致する
    const paid = Object.values(r.payments).reduce((a, b) => a + b, 0)
    expect(paid + r.riichiPoints).toBe(r.income)
  })

  it('ツモは各家が1本場につき100点ずつ上乗せする', () => {
    const r = calcPayments({
      fu: 20,
      han: 4,
      winner: KO,
      tsumo: true,
      honba: 2,
      riichiSticks: 1,
    })
    expect(r.payments[EAST]).toBe(2600 + 200)
    expect(r.payments[WEST]).toBe(1300 + 200)
    expect(r.payments[NORTH]).toBe(1300 + 200)
    expect(r.honbaPoints).toBe(600)
    expect(r.income).toBe(5200 + 600 + 1000)
    const paid = Object.values(r.payments).reduce((a, b) => a + b, 0)
    expect(paid + r.riichiPoints).toBe(r.income)
  })
})

describe('seatName', () => {
  it('座席の名前', () => {
    expect(seatName(EAST as Seat)).toBe('東家')
    expect(seatName(NORTH as Seat)).toBe('北家')
  })
})

describe('evaluateHand', () => {
  it('子・平和ツモを20符2飜として計算する', () => {
    // 123m456m789m だと一気通貫が付いて2飜では収まらないので、三色目を索子にしてある
    const result = evaluateHand(
      ctx('123m456m789s34p55p', '2p', { tsumo: true, seatWind: SOUTH, roundWind: EAST }),
    )
    expect(result.ok).toBe(true)
    expect(result.fu?.fu).toBe(20)
    expect(result.han).toBe(2) // 平和＋門前清自摸和
    expect(result.payment?.fromDealer).toBe(700)
    expect(result.payment?.fromNonDealer).toBe(400)
  })

  it('複数の解釈があるときは点数が高くなる方を採る（111222333m）', () => {
    // 刻子3つに読めば三暗刻2飜50符（20+10+8+4+4+2=48）、順子3つに読めば一盃口1飜40符（32）
    const result = evaluateHand(ctx('111222333m45p1z1z', '6p'), { loser: EAST })
    expect(result.decomposition?.melds.filter((m) => m.kind === 'koutsu')).toHaveLength(3)
    expect(result.fu?.fu).toBe(50)
    expect(result.yaku.map((y) => y.name)).toContain('三暗刻')
    expect(result.yaku.map((y) => y.name)).not.toContain('一盃口')
  })

  it('七対子より二盃口の方が高ければ二盃口を採る', () => {
    const result = evaluateHand(ctx('1122334455667m', '7m'), { loser: EAST })
    expect(result.decomposition?.form).toBe('standard')
    expect(result.yaku.map((y) => y.name)).toContain('二盃口')
  })

  it('役がなければドラがあっても和了れない', () => {
    // 鳴いて役がつかない形。ドラだけでは和了にならない
    const result = evaluateHand(
      ctx('456m789m45p11p', '3p', {
        called: [pon('222s')],
        doraIndicators: ['1s'],
      }),
      { loser: EAST },
    )
    expect(result.ok).toBe(true)
    expect(result.noYaku).toBe(true)
    expect(result.payment).toBeNull()
    expect(result.dora.dora).toBe(3)
  })

  it('和了形でなければ ok が false', () => {
    const result = evaluateHand(ctx('123m456m789m123p2z', '5z'))
    expect(result.ok).toBe(false)
    expect(result.payment).toBeNull()
  })

  it('積み棒と供託を含めた収入を返す', () => {
    const result = evaluateHand(ctx('123m456m789s34p55p', '2p', { tsumo: true }), {
      honba: 2,
      riichiSticks: 1,
    })
    expect(result.payment?.income).toBe(1500 + 600 + 1000)
  })
})
