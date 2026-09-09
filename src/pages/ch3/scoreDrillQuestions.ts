/**
 * 3.6 点数計算ドリルの出題ロジック。
 *
 * 出題は「正解が1つに決まる」「選択肢の見た目から正解が割れない」の2つを守る必要があるので、
 * UIから切り離してテストできるようにしてある。解説の文章だけが ScoreDrill.tsx 側にある。
 */

import type { WinContext } from '../../core/hand'
import { calcPayments, evaluateHand } from '../../core/score'
import type { HandResult, PaymentResult, Seat } from '../../core/score'
import { SCORE_SCENARIOS, scenarioCtx } from './scoreScenarios'
import type { ScoreScenario } from './scoreScenarios'
import {
  FU_LIST,
  FU_LIST_FULL,
  HAN_LIST,
  LIMIT_TIERS,
  buildTextChoices,
  cellKinds,
  pick,
  ronOf,
  tsumoLabel,
} from './scoreTable'

/** 卓上で口に出す形。ロンは「5200点」、子のツモは「1300・2600」、親のツモは「2000オール」 */
export function callFrom(p: PaymentResult, dealer: boolean, tsumo: boolean): string {
  if (!tsumo) return `${p.ronPayment}点`
  return dealer ? `${p.fromNonDealer}オール` : `${p.fromNonDealer}・${p.fromDealer}`
}

export function payOf(
  fu: number,
  han: number,
  dealer: boolean,
  tsumo: boolean,
  yakuman = 0,
): PaymentResult {
  return calcPayments({
    fu,
    han,
    yakuman,
    winner: dealer ? 1 : 2,
    tsumo,
    loser: dealer ? 2 : 1,
  })
}

export function callOf(
  fu: number,
  han: number,
  dealer: boolean,
  tsumo: boolean,
  yakuman = 0,
): string {
  return callFrom(payOf(fu, han, dealer, tsumo, yakuman), dealer, tsumo)
}

/**
 * 満貫以上を含めた出題用の飜。4飜までは表から、それ以上は帯の代表値から選ぶ。
 * 80符以上に満貫以上を組み合わせても実戦では出てこない形になるので、高い符は表の範囲に留める。
 */
function pickHan(fu: number): number {
  if (fu > 70 || Math.random() < 0.65) {
    const list = HAN_LIST.filter((h) => cellKinds(fu, h).tsumo)
    return pick(list)
  }
  return pick(LIMIT_TIERS).han
}

/**
 * 候補が3つに満たないときだけ、満貫以上の帯から借りる。
 * 1飜の手に倍満の額を混ぜても迷いようがないので、足りているときは足さない。
 */
function padWithTiers(
  pool: string[],
  answer: string,
  dealer: boolean,
  tsumo: boolean,
): string[] {
  if (new Set(pool.filter((v) => v !== answer)).size >= 3) return pool
  return [...pool, ...LIMIT_TIERS.map((t) => callOf(30, t.han, dealer, tsumo))]
}

export interface TsumoQuestion {
  dealer: boolean
  fu: number
  han: number
  answer: string
  choices: string[]
}

export function makeTsumoQuestion(): TsumoQuestion {
  const dealer = Math.random() < 0.5
  const fu = pick(FU_LIST)
  const han = pickHan(fu)
  const answer = tsumoLabel(fu, han, dealer)

  // 迷いどころは「隣の符」「隣の飜」、そして子と親の取り違え
  const pool: string[] = []
  for (const h of [han - 1, han + 1]) {
    if (h >= 1 && cellKinds(fu, h).tsumo) pool.push(tsumoLabel(fu, h, dealer))
  }
  const i = FU_LIST.indexOf(fu)
  for (const f of [FU_LIST[i - 1], FU_LIST[i + 1]]) {
    if (f !== undefined && cellKinds(f, han).tsumo) pool.push(tsumoLabel(f, han, dealer))
  }
  pool.push(tsumoLabel(30, han, dealer), tsumoLabel(40, han, dealer))

  return {
    dealer,
    fu,
    han,
    answer,
    choices: buildTextChoices(answer, padWithTiers(pool, answer, dealer, true)),
  }
}

export interface CallQuestion {
  seat: Seat
  dealer: boolean
  tsumo: boolean
  fu: number
  han: number
  answer: string
  choices: string[]
}

export function makeCallQuestion(): CallQuestion {
  const seat = pick([1, 2, 3, 4] as Seat[])
  const dealer = seat === 1
  const fu = pick(FU_LIST_FULL)
  const han = pickHan(fu)
  // 20符はロンでは出ない符なので、その組み合わせだけツモに寄せる
  const tsumo = fu === 20 ? true : Math.random() < 0.5
  const answer = callOf(fu, han, dealer, tsumo)

  const pool: string[] = [callOf(fu, han, !dealer, tsumo)]
  for (const h of [han - 1, han + 1]) {
    if (h >= 1 && cellKinds(fu, h).tsumo) pool.push(callOf(fu, h, dealer, tsumo))
  }
  const i = FU_LIST_FULL.indexOf(fu)
  for (const f of [FU_LIST_FULL[i - 1], FU_LIST_FULL[i + 1]]) {
    if (f !== undefined && cellKinds(f, han).ron) pool.push(callOf(f, han, dealer, tsumo))
  }
  return {
    seat,
    dealer,
    tsumo,
    fu,
    han,
    answer,
    choices: buildTextChoices(answer, padWithTiers(pool, answer, dealer, tsumo)),
  }
}

export interface ReverseEntry {
  fu: number
  han: number
  value: number
}

function gridEntries(dealer: boolean): ReverseEntry[] {
  const all: ReverseEntry[] = []
  for (const fu of FU_LIST) {
    for (const han of HAN_LIST) {
      if (cellKinds(fu, han).ron) all.push({ fu, han, value: ronOf(fu, han, dealer) })
    }
  }
  return all
}

/** 答えが1つに決まる点数だけを出題する。満貫の8000のように複数の符飜で出る額は除く */
function uniqueEntries(all: ReverseEntry[]): ReverseEntry[] {
  const counts = new Map<number, number>()
  for (const e of all) counts.set(e.value, (counts.get(e.value) ?? 0) + 1)
  return all.filter((e) => counts.get(e.value) === 1)
}

const REVERSE = {
  child: { all: gridEntries(false), unique: uniqueEntries(gridEntries(false)) },
  dealer: { all: gridEntries(true), unique: uniqueEntries(gridEntries(true)) },
}

export interface ReverseQuestion {
  dealer: boolean
  entry: ReverseEntry
  answer: string
  choices: string[]
}

export function entryLabel(e: ReverseEntry): string {
  return `${e.fu}符${e.han}飜`
}

export function makeReverseQuestion(): ReverseQuestion {
  const dealer = Math.random() < 0.5
  const table = dealer ? REVERSE.dealer : REVERSE.child
  const entry = pick(table.unique)
  const answer = entryLabel(entry)
  // 同じ点数になる組み合わせを混ぜると答えが2つになるので、額が違うものだけを候補にする
  const pool = table.all.filter((e) => e.value !== entry.value).map(entryLabel)
  return { dealer, entry, answer, choices: buildTextChoices(answer, pool) }
}

export interface TotalQuestion {
  scenario: ScoreScenario
  ctx: WinContext
  result: HandResult
  dealer: boolean
  loser: Seat
  /** 役満は飜を数えないので聞かない */
  asksHan: boolean
  /** 満貫以上は符が点数に効かないので聞かない。聞かれないこと自体がルールの確認になる */
  asksFu: boolean
  answer: string
  choices: string[]
}

export function makeTotalQuestion(): TotalQuestion {
  const scenario = pick(SCORE_SCENARIOS)
  const ctx = scenarioCtx(scenario)
  const winner = ctx.seatWind as Seat
  const loser = (((winner % 4) + 1) as Seat)
  const result = evaluateHand(ctx, { loser })
  const dealer = winner === 1
  const tsumo = ctx.tsumo
  const p = result.payment as PaymentResult
  const answer = callFrom(p, dealer, tsumo)
  const yakuman = result.yakumanMultiplier
  const fu = result.fu?.fu ?? 30
  const han = result.han

  // 親子の取り違えはどの手でも起きるので、まずそれを候補に置く
  const pool: string[] = [callOf(fu, han, !dealer, tsumo, yakuman)]
  if (yakuman === 0 && han < 5) {
    // 4飜以下は符と飜が点数に効くので、隣の符・隣の飜が本物の迷いどころになる
    for (const h of [han - 1, han + 1]) {
      if (h >= 1) pool.push(callOf(fu, h, dealer, tsumo))
    }
    const i = FU_LIST_FULL.indexOf(fu)
    for (const f of [FU_LIST_FULL[i - 1], FU_LIST_FULL[i + 1]]) {
      if (f !== undefined && cellKinds(f, han).tsumo) pool.push(callOf(f, han, dealer, tsumo))
    }
  }

  return {
    scenario,
    ctx,
    result,
    dealer,
    loser,
    asksHan: yakuman === 0,
    asksFu: yakuman === 0 && han < 5,
    answer,
    // 満貫以上は符も±1飜も点数を変えないので、隣の帯と取り違えるのが唯一の間違い方になる
    choices: buildTextChoices(answer, padWithTiers(pool, answer, dealer, tsumo)),
  }
}
