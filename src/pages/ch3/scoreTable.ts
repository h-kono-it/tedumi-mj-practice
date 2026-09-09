/**
 * 点数早見表まわりの共通ロジック。
 *
 * 3.3 点数計算 / 3.5 点数表 / 3.6 点数計算ドリル の3つが同じ表を使うので、
 * 数値の作り方をここ1か所に置く。表示する数字はすべて core/score から作り、手打ちしない。
 */

import { basePoints, calcPayments, type PaymentResult, type Seat } from '../../core/score'

/** 実戦でまず出会う符。読み物と最初のドリルはこの範囲に絞る */
export const FU_LIST = [20, 25, 30, 40, 50, 60, 70]

/** 早見表として引ける全範囲。80符以上は槓が絡んだときにしか出ない */
export const FU_LIST_FULL = [20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110]

export const HAN_LIST = [1, 2, 3, 4]

/** 満貫以上の区切り。代表の飜数と、その帯に入る飜の範囲 */
export const LIMIT_TIERS = [
  { han: 5, name: '満貫', range: '5飜' },
  { han: 6, name: '跳満', range: '6〜7飜' },
  { han: 8, name: '倍満', range: '8〜10飜' },
  { han: 11, name: '三倍満', range: '11〜12飜' },
  { han: 13, name: '数え役満', range: '13飜以上' },
]

function winnerSeat(dealer: boolean): Seat {
  return dealer ? 1 : 2
}

function loserSeat(dealer: boolean): Seat {
  return dealer ? 2 : 1
}

export function ronOf(fu: number, han: number, dealer: boolean): number {
  return calcPayments({
    fu,
    han,
    winner: winnerSeat(dealer),
    tsumo: false,
    loser: loserSeat(dealer),
  }).ronPayment
}

export function tsumoOf(fu: number, han: number, dealer: boolean): PaymentResult {
  return calcPayments({ fu, han, winner: winnerSeat(dealer), tsumo: true })
}

/** ツモの言い方。子は「子の分・親の分」、親は「◯◯オール」 */
export function tsumoLabel(fu: number, han: number, dealer: boolean): string {
  const p = tsumoOf(fu, han, dealer)
  return dealer ? `${p.fromNonDealer}オール` : `${p.fromNonDealer}・${p.fromDealer}`
}

export function limitLabelOf(fu: number, han: number): string {
  return calcPayments({ fu, han, winner: 2, tsumo: false, loser: 1 }).limitLabel
}

/** 基本点。読み物でそのまま出すために再輸出しておく */
export { basePoints }

/**
 * その符×飜が実際に起きうるか。
 * 20符は平和ツモだけ（門前ロンなら+10符で30符になる）ので、ロンの欄が埋まらない。
 * 20符・25符の1飜も、平和ツモ2飜／七対子2飜が下限なので存在しない。
 */
export function cellKinds(fu: number, han: number): { ron: boolean; tsumo: boolean } {
  if ((fu === 20 || fu === 25) && han === 1) return { ron: false, tsumo: false }
  if (fu === 20) return { ron: false, tsumo: true }
  return { ron: true, tsumo: true }
}

export function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]
}

export function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 表と満貫以上に実際に出てくるロンの点数の全部。選択肢が足りないときの埋め合わせに使う */
export const ALL_RON_VALUES: number[] = [
  ...new Set(
    [false, true].flatMap((dealer) => [
      ...FU_LIST.flatMap((fu) =>
        HAN_LIST.filter((han) => cellKinds(fu, han).ron).map((han) => ronOf(fu, han, dealer)),
      ),
      ...LIMIT_TIERS.map((t) => ronOf(30, t.han, dealer)),
    ]),
  ),
]

/**
 * 正解＋紛らわしい3つ。並びは昇順にして、位置から答えが割れないようにする。
 * 用意した候補が3つに満たないときは、実在する点数の中から額の近いものを借りる。
 */
export function buildChoices(answer: number, pool: number[]): number[] {
  const others = shuffle([...new Set(pool)].filter((v) => v !== answer))
  if (others.length < 3) {
    const near = ALL_RON_VALUES.filter((v) => v !== answer && !others.includes(v)).sort(
      (a, b) => Math.abs(a - answer) - Math.abs(b - answer),
    )
    others.push(...near.slice(0, 3 - others.length))
  }
  return [answer, ...others.slice(0, 3)].sort((a, b) => a - b)
}

/**
 * 文字列の選択肢版。ツモの「1300・2600」のような答えに使う。
 * 昇順の概念がないので、生成のたびに並びを混ぜる。
 */
export function buildTextChoices(answer: string, pool: string[]): string[] {
  const others = shuffle([...new Set(pool)].filter((v) => v !== answer))
  return shuffle([answer, ...others.slice(0, 3)])
}
