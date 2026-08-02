/**
 * 役の判定。
 *
 * 面子分解ひとつ（`Decomposition`）に対して成立する役を返す。
 * 分解が複数あるときにどれを採るかは呼び出し側（`score.ts`）の仕事。
 *
 * 採用しているルール：喰いタンあり・後付けあり・切り上げ満貫なし。
 */

import {
  CHUN,
  HAKU,
  HATSU,
  NORTH,
  isHonor,
  isRed,
  isSimple,
  isTerminal,
  isYaochu,
  nextTile,
  normalize,
  rankOf,
  suitOf,
} from './tile'
import type { Tile } from './tile'
import {
  allTiles,
  isConcealedSet,
  isMenzen,
  isYakuhaiTile,
  numberSuitsOf,
  tileIndex,
} from './hand'
import type { Decomposition, Group, WinContext } from './hand'

export interface Yaku {
  name: string
  /** 飜数。役満のときは 0 */
  han: number
  /** 役満の倍数。役満でなければ 0 */
  yakuman: number
}

export interface YakuResult {
  yaku: Yaku[]
  /** 役の飜合計（ドラを含まない）。役満成立時は 0 */
  han: number
  /** 役満の倍数合計。0 なら役満なし */
  yakuman: number
}

export interface DoraCount {
  dora: number
  /** 赤ドラ */
  red: number
  /** 裏ドラ（立直していないときは 0） */
  ura: number
  total: number
}

const WIND_NAMES = ['', '東', '南', '西', '北']

function han(name: string, value: number): Yaku {
  return { name, han: value, yakuman: 0 }
}

function yakuman(name: string, multiplier = 1): Yaku {
  return { name, han: 0, yakuman: multiplier }
}

/** 順子の一番小さい牌の 34種インデックス。順子でなければ -1 */
function shuntsuStart(group: Group): number {
  return group.kind === 'shuntsu' ? tileIndex(group.tiles[0]) : -1
}

function isSet(group: Group): boolean {
  return group.kind === 'koutsu' || group.kind === 'kantsu'
}

/**
 * 平和の形か。
 * 門前・4面子すべて順子・雀頭が役牌でない・両面待ち、の4条件。
 * 客風（場風でも自風でもない風牌）の雀頭は平和を妨げない。
 */
export function isPinfu(decomp: Decomposition, ctx: WinContext): boolean {
  if (decomp.form !== 'standard' || !decomp.pair) return false
  if (!isMenzen(ctx)) return false
  if (!decomp.melds.every((m) => m.kind === 'shuntsu')) return false
  if (isYakuhaiTile(decomp.pair.tiles[0], ctx)) return false
  return decomp.wait === 'ryanmen'
}

/** ドラ・赤ドラ・裏ドラの枚数。役ではないので飜の合計を出すときだけ足す */
export function countDoraHan(ctx: WinContext): DoraCount {
  const tiles = allTiles(ctx)
  const countFor = (indicators: readonly Tile[] | undefined): number => {
    if (!indicators) return 0
    let n = 0
    for (const indicator of indicators) {
      const dora = nextTile(indicator)
      for (const tile of tiles) if (normalize(tile) === dora) n++
    }
    return n
  }
  const dora = countFor(ctx.doraIndicators)
  const red = tiles.filter(isRed).length
  // 裏ドラは立直していたときだけ乗る
  const ura = ctx.riichi || ctx.doubleRiichi ? countFor(ctx.uraIndicators) : 0
  return { dora, red, ura, total: dora + red + ura }
}

/** 役満だけを判定する。成立していれば通常役は数えない */
function judgeYakuman(decomp: Decomposition, ctx: WinContext): Yaku[] {
  const out: Yaku[] = []
  const tiles = allTiles(ctx)
  const menzen = isMenzen(ctx)

  if (decomp.form === 'kokushi') {
    // ※流儀差：国士無双十三面をダブル役満とする流儀もあるが、ここでは採らない
    out.push(yakuman('国士無双'))
    return out
  }
  if (decomp.form === 'chiitoitsu') {
    if (tiles.every(isHonor)) out.push(yakuman('字一色'))
    return out
  }

  const sets = decomp.melds.filter(isSet)
  const kans = decomp.melds.filter((m) => m.kind === 'kantsu')
  const concealedSets = decomp.melds.filter((m) => isConcealedSet(m, ctx.tsumo))

  // ※流儀差：四暗刻単騎をダブル役満とする流儀もあるが、ここでは単倍とする
  if (concealedSets.length === 4) out.push(yakuman('四暗刻'))

  const dragonSets = sets.filter((m) => rankOf(m.tiles[0]) >= HAKU && isHonor(m.tiles[0]))
  if (dragonSets.length === 3) out.push(yakuman('大三元'))

  const windSets = sets.filter((m) => isHonor(m.tiles[0]) && rankOf(m.tiles[0]) <= NORTH)
  const pairIsWind =
    decomp.pair !== null && isHonor(decomp.pair.tiles[0]) && rankOf(decomp.pair.tiles[0]) <= NORTH
  if (windSets.length === 4) out.push(yakuman('大四喜'))
  else if (windSets.length === 3 && pairIsWind) out.push(yakuman('小四喜'))

  if (tiles.every(isHonor)) out.push(yakuman('字一色'))
  if (tiles.every(isTerminal)) out.push(yakuman('清老頭'))

  // ※流儀差：發を含まない緑一色を認めない流儀もあるが、ここでは認める
  const GREEN = new Set(['2s', '3s', '4s', '6s', '8s', '6z'])
  if (tiles.every((t) => GREEN.has(normalize(t)))) out.push(yakuman('緑一色'))

  if (kans.length === 4) out.push(yakuman('四槓子'))

  if (menzen && ctx.called.length === 0 && isChuuren(tiles)) {
    // ※流儀差：純正九蓮宝燈（9面待ち）をダブル役満とする流儀もあるが、ここでは採らない
    out.push(yakuman('九蓮宝燈'))
  }

  return out
}

/** 1112345678999 ＋ 同じ色の1枚、の形か */
function isChuuren(tiles: readonly Tile[]): boolean {
  if (tiles.length !== 14) return false
  const suits = numberSuitsOf(tiles)
  if (suits.size !== 1) return false
  if (tiles.some(isHonor)) return false

  const counts = new Array<number>(10).fill(0)
  for (const tile of tiles) counts[rankOf(tile)]++
  const base = [0, 3, 1, 1, 1, 1, 1, 1, 1, 3]
  let extra = 0
  for (let r = 1; r <= 9; r++) {
    const diff = counts[r] - base[r]
    if (diff < 0) return false
    extra += diff
  }
  return extra === 1
}

/** 通常役（1〜6飜）を判定する */
function judgeNormal(decomp: Decomposition, ctx: WinContext): Yaku[] {
  const out: Yaku[] = []
  const tiles = allTiles(ctx)
  const menzen = isMenzen(ctx)

  // --- 状況役 ---
  if (ctx.doubleRiichi) out.push(han('ダブル立直', 2))
  else if (ctx.riichi) out.push(han('立直', 1))
  if (ctx.ippatsu && (ctx.riichi || ctx.doubleRiichi)) out.push(han('一発', 1))
  if (ctx.tsumo && menzen) out.push(han('門前清自摸和', 1))
  if (ctx.haitei && ctx.tsumo) out.push(han('海底摸月', 1))
  if (ctx.houtei && !ctx.tsumo) out.push(han('河底撈魚', 1))
  if (ctx.rinshan && ctx.tsumo) out.push(han('嶺上開花', 1))
  if (ctx.chankan && !ctx.tsumo) out.push(han('槍槓', 1))

  // --- 断幺九（喰いタンあり） ---
  if (tiles.every(isSimple)) out.push(han('断幺九', 1))

  // --- 染め手 ---
  const suits = numberSuitsOf(tiles)
  const hasHonor = tiles.some(isHonor)
  if (suits.size === 1 && !hasHonor) out.push(han('清一色', menzen ? 6 : 5))
  else if (suits.size <= 1 && hasHonor) out.push(han('混一色', menzen ? 3 : 2))

  if (decomp.form === 'chiitoitsu') {
    out.push(han('七対子', 2))
    if (tiles.every(isYaochu)) out.push(han('混老頭', 2))
    return out
  }

  const melds = decomp.melds
  const pair = decomp.pair as Group
  const sets = melds.filter(isSet)
  const shuntsuList = melds.filter((m) => m.kind === 'shuntsu')

  // --- 平和 ---
  if (isPinfu(decomp, ctx)) out.push(han('平和', 1))

  // --- 役牌 ---
  for (const meld of sets) {
    const tile = meld.tiles[0]
    if (!isHonor(tile)) continue
    const rank = rankOf(tile)
    if (rank === HAKU) out.push(han('役牌 白', 1))
    else if (rank === HATSU) out.push(han('役牌 發', 1))
    else if (rank === CHUN) out.push(han('役牌 中', 1))
    else {
      // 連風牌は場風と自風の2つが別々に付いて合計2飜（※流儀差：1飜とする流儀もある）
      if (rank === ctx.roundWind) out.push(han(`場風 ${WIND_NAMES[rank]}`, 1))
      if (rank === ctx.seatWind) out.push(han(`自風 ${WIND_NAMES[rank]}`, 1))
    }
  }

  // --- 一盃口・二盃口 ---
  if (menzen) {
    const seen = new Map<number, number>()
    for (const meld of shuntsuList) {
      const key = shuntsuStart(meld)
      seen.set(key, (seen.get(key) ?? 0) + 1)
    }
    let pairs = 0
    for (const n of seen.values()) pairs += Math.floor(n / 2)
    if (pairs >= 2) out.push(han('二盃口', 3))
    else if (pairs === 1) out.push(han('一盃口', 1))
  }

  // --- 三色同順 ---
  const startsBySuit = new Map<string, Set<number>>()
  for (const meld of shuntsuList) {
    const suit = suitOf(meld.tiles[0])
    const set = startsBySuit.get(suit) ?? new Set<number>()
    set.add(rankOf(meld.tiles[0]))
    startsBySuit.set(suit, set)
  }
  const sanshokuJun = [...(startsBySuit.get('m') ?? [])].some(
    (r) => startsBySuit.get('p')?.has(r) && startsBySuit.get('s')?.has(r),
  )
  if (sanshokuJun) out.push(han('三色同順', menzen ? 2 : 1))

  // --- 一気通貫 ---
  const ittsuu = (['m', 'p', 's'] as const).some((suit) => {
    const starts = startsBySuit.get(suit)
    return starts?.has(1) && starts.has(4) && starts.has(7)
  })
  if (ittsuu) out.push(han('一気通貫', menzen ? 2 : 1))

  // --- 三色同刻 ---
  const setRanksBySuit = new Map<string, Set<number>>()
  for (const meld of sets) {
    const tile = meld.tiles[0]
    if (isHonor(tile)) continue
    const set = setRanksBySuit.get(suitOf(tile)) ?? new Set<number>()
    set.add(rankOf(tile))
    setRanksBySuit.set(suitOf(tile), set)
  }
  const sanshokuKo = [...(setRanksBySuit.get('m') ?? [])].some(
    (r) => setRanksBySuit.get('p')?.has(r) && setRanksBySuit.get('s')?.has(r),
  )
  if (sanshokuKo) out.push(han('三色同刻', 2))

  // --- 対々和・三暗刻・三槓子 ---
  if (sets.length === 4) out.push(han('対々和', 2))
  const concealedSets = melds.filter((m) => isConcealedSet(m, ctx.tsumo))
  if (concealedSets.length === 3) out.push(han('三暗刻', 2))
  const kanCount = melds.filter((m) => m.kind === 'kantsu').length
  if (kanCount === 3) out.push(han('三槓子', 2))

  // --- 小三元 ---
  const dragonSets = sets.filter((m) => isHonor(m.tiles[0]) && rankOf(m.tiles[0]) >= HAKU)
  const pairIsDragon = isHonor(pair.tiles[0]) && rankOf(pair.tiles[0]) >= HAKU
  if (dragonSets.length === 2 && pairIsDragon) out.push(han('小三元', 2))

  // --- 混老頭・チャンタ・純チャン ---
  const allGroups = [...melds, pair]
  const allYaochu = tiles.every(isYaochu)
  if (allYaochu) {
    // ※流儀差：混老頭とチャンタは複合させない（混老頭が上位という扱い）
    out.push(han('混老頭', 2))
  } else if (allGroups.every((g) => g.tiles.some(isTerminal))) {
    out.push(han('純全帯幺九', menzen ? 3 : 2))
  } else if (allGroups.every((g) => g.tiles.some(isYaochu))) {
    out.push(han('混全帯幺九', menzen ? 2 : 1))
  }

  return out
}

/** 面子分解ひとつに対する役の判定 */
export function judgeYaku(decomp: Decomposition, ctx: WinContext): YakuResult {
  const yakumanList = judgeYakuman(decomp, ctx)
  if (yakumanList.length > 0) {
    return {
      yaku: yakumanList,
      han: 0,
      yakuman: yakumanList.reduce((sum, y) => sum + y.yakuman, 0),
    }
  }
  const list = judgeNormal(decomp, ctx)
  return { yaku: list, han: list.reduce((sum, y) => sum + y.han, 0), yakuman: 0 }
}
