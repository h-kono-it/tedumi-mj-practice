/**
 * 点数と支払いの分配。
 *
 * 座席は自風と同じ番号で表す（1=東家 2=南家 3=西家 4=北家）。
 * つまり親は必ず東家（seat 1）で、`payments[EAST]` のように引ける。
 *
 * 切り上げ満貫は採用しない（※流儀差）。30符4飜は7700、60符3飜も7700のまま。
 */

import { EAST, NORTH, SOUTH, WEST } from './tile'
import { decompose } from './hand'
import type { Decomposition, WinContext } from './hand'
import { calcFu } from './fu'
import type { FuResult } from './fu'
import { countDoraHan, judgeYaku } from './yaku'
import type { DoraCount, Yaku } from './yaku'

export type Seat = 1 | 2 | 3 | 4

export const SEATS: readonly Seat[] = [EAST, SOUTH, WEST, NORTH] as Seat[]

const SEAT_NAMES: Record<Seat, string> = { 1: '東家', 2: '南家', 3: '西家', 4: '北家' }

export function seatName(seat: Seat): string {
  return SEAT_NAMES[seat]
}

/** 親（起家ではなくその局の親）は東家 */
export function isDealerSeat(seat: Seat): boolean {
  return seat === EAST
}

export type Limit = 'mangan' | 'haneman' | 'baiman' | 'sanbaiman' | 'yakuman' | null

export interface PaymentInput {
  fu: number
  /** 役＋ドラの飜合計。役満のときは無視される */
  han: number
  /** 役満の倍数。1=役満、2=ダブル役満。0 なら役満ではない */
  yakuman?: number
  /** 和了者の座席 */
  winner: Seat
  tsumo: boolean
  /** ロンのときの放銃者。ツモなら不要 */
  loser?: Seat
  /** 本場 */
  honba?: number
  /** 場に出ている供託（リーチ棒）の本数 */
  riichiSticks?: number
}

export interface PaymentResult {
  /** 基本点（満貫などの頭打ち適用後） */
  base: number
  limit: Limit
  /** '満貫' など。頭打ちでなければ空文字 */
  limitLabel: string
  /** 素点の合計（積み棒・供託を除く） */
  points: number
  /** ツモのとき、親が払う額（親の和了なら子1人あたりの額） */
  fromDealer: number
  /** ツモのとき、子1人が払う額 */
  fromNonDealer: number
  /** ロンのとき、放銃者が払う素点 */
  ronPayment: number
  /** 積み棒による加算の合計 */
  honbaPoints: number
  /** 供託の合計 */
  riichiPoints: number
  /** 座席ごとの支払額（積み棒込み）。和了者は0 */
  payments: Record<Seat, number>
  /** 和了者の収入（素点＋積み棒＋供託） */
  income: number
}

/** 100点単位に切り上げる */
function ceil100(value: number): number {
  return Math.ceil(value / 100) * 100
}

/**
 * 基本点 `fu × 2^(2+han)`。満貫2000／跳満3000／倍満4000／三倍満6000／役満8000で頭打ち。
 * 切り上げ満貫を採らないので、30符4飜は1920のまま満貫にならない。
 */
export function basePoints(fu: number, han: number, yakumanMultiplier = 0): number {
  if (yakumanMultiplier > 0) return 8000 * yakumanMultiplier
  if (han >= 13) return 8000 // 数え役満（※流儀差：採用しない流儀もある）
  if (han >= 11) return 6000
  if (han >= 8) return 4000
  if (han >= 6) return 3000
  if (han >= 5) return 2000
  return Math.min(fu * 2 ** (2 + han), 2000)
}

function limitOf(fu: number, han: number, yakumanMultiplier: number): [Limit, string] {
  if (yakumanMultiplier > 0) {
    return ['yakuman', yakumanMultiplier === 1 ? '役満' : `${yakumanMultiplier}倍役満`]
  }
  if (han >= 13) return ['yakuman', '数え役満']
  if (han >= 11) return ['sanbaiman', '三倍満']
  if (han >= 8) return ['baiman', '倍満']
  if (han >= 6) return ['haneman', '跳満']
  if (han >= 5) return ['mangan', '満貫']
  // 4飜以下でも符が大きくて2000点に頭打ちされたら満貫（40符4飜など）
  if (fu * 2 ** (2 + han) >= 2000) return ['mangan', '満貫']
  return [null, '']
}

/** 符・飜から支払いを組み立てる。役の判定は済んでいる前提の純粋な計算 */
export function calcPayments(input: PaymentInput): PaymentResult {
  const yakumanMultiplier = input.yakuman ?? 0
  const honba = input.honba ?? 0
  const riichiSticks = input.riichiSticks ?? 0
  const base = basePoints(input.fu, input.han, yakumanMultiplier)
  const [limit, limitLabel] = limitOf(input.fu, input.han, yakumanMultiplier)
  const dealer = isDealerSeat(input.winner)

  const payments: Record<Seat, number> = { 1: 0, 2: 0, 3: 0, 4: 0 }
  let fromDealer = 0
  let fromNonDealer = 0
  let ronPayment = 0
  let points = 0

  if (input.tsumo) {
    if (dealer) {
      // 親のツモは3人から base×2 ずつ
      fromNonDealer = ceil100(base * 2)
      fromDealer = fromNonDealer
      for (const seat of SEATS) {
        if (seat === input.winner) continue
        payments[seat] = fromNonDealer + honba * 100
      }
      points = fromNonDealer * 3
    } else {
      fromDealer = ceil100(base * 2)
      fromNonDealer = ceil100(base)
      for (const seat of SEATS) {
        if (seat === input.winner) continue
        payments[seat] = (isDealerSeat(seat) ? fromDealer : fromNonDealer) + honba * 100
      }
      points = fromDealer + fromNonDealer * 2
    }
  } else {
    ronPayment = ceil100(base * (dealer ? 6 : 4))
    points = ronPayment
    if (input.loser !== undefined) {
      payments[input.loser] = ronPayment + honba * 300
    }
  }

  // 1本場につき、ロンなら放銃者が300点、ツモなら各家100点ずつ。和了者から見ればどちらも300点
  const honbaPoints = honba * 300
  const riichiPoints = riichiSticks * 1000

  return {
    base,
    limit,
    limitLabel,
    points,
    fromDealer,
    fromNonDealer,
    ronPayment,
    honbaPoints,
    riichiPoints,
    payments,
    income: points + honbaPoints + riichiPoints,
  }
}

export interface TableContext {
  /** ロンのときの放銃者 */
  loser?: Seat
  honba?: number
  riichiSticks?: number
}

export interface HandResult {
  /** 和了形になっているか */
  ok: boolean
  /** 形はあるが役がない（ドラだけでは和了れない） */
  noYaku: boolean
  /** 採用した面子分解 */
  decomposition: Decomposition | null
  yaku: Yaku[]
  /** 役だけの飜（ドラを含まない） */
  yakuHan: number
  yakumanMultiplier: number
  dora: DoraCount
  /** 役＋ドラの飜合計 */
  han: number
  fu: FuResult | null
  payment: PaymentResult | null
}

const EMPTY_DORA: DoraCount = { dora: 0, red: 0, ura: 0, total: 0 }

/**
 * 和了形の判定から支払いまでを一気に行う。
 *
 * 分解が複数あるときは基本点が最大になる解釈を採る（飜が同じなら符が高い方）。
 * 麻雀は「最も高くなる解釈で数える」ので、これが正しい選び方になる。
 */
export function evaluateHand(ctx: WinContext, table: TableContext = {}): HandResult {
  const decompositions = decompose(ctx)
  if (decompositions.length === 0) {
    return {
      ok: false,
      noYaku: false,
      decomposition: null,
      yaku: [],
      yakuHan: 0,
      yakumanMultiplier: 0,
      dora: EMPTY_DORA,
      han: 0,
      fu: null,
      payment: null,
    }
  }

  const dora = countDoraHan(ctx)
  const winner = ctx.seatWind as Seat

  let best: HandResult | null = null
  let bestScore = -1

  for (const decomp of decompositions) {
    const yakuResult = judgeYaku(decomp, ctx)
    const fu = calcFu(decomp, ctx)
    // 役なしのときドラは飜に数えない（ドラだけでは和了れない）
    const hasYaku = yakuResult.han > 0 || yakuResult.yakuman > 0
    const han = hasYaku ? yakuResult.han + dora.total : 0
    const base = hasYaku ? basePoints(fu.fu, han, yakuResult.yakuman) : 0

    const candidate: HandResult = {
      ok: true,
      noYaku: !hasYaku,
      decomposition: decomp,
      yaku: yakuResult.yaku,
      yakuHan: yakuResult.han,
      yakumanMultiplier: yakuResult.yakuman,
      dora,
      han,
      fu,
      payment: hasYaku
        ? calcPayments({
            fu: fu.fu,
            han,
            yakuman: yakuResult.yakuman,
            winner,
            tsumo: ctx.tsumo,
            loser: table.loser,
            honba: table.honba,
            riichiSticks: table.riichiSticks,
          })
        : null,
    }

    // 基本点が同じなら符が高い方（＝内訳が分かりやすい方）を採る
    const score = base * 1000 + fu.fu
    if (score > bestScore) {
      bestScore = score
      best = candidate
    }
  }

  return best as HandResult
}
