/**
 * 鳴き（ポン・チー・カン）の可否判定と、九種九牌の判定。
 *
 * ネット麻雀では「ポン」「チー」のボタンが押せるときにしか光らないので、
 * 何が鳴けるかを自分で判断する機会がない。手積みではここを目で見て決める必要がある。
 * このファイルは UI から独立した純粋関数だけを置く。
 */

import {
  ALL_TILES,
  countTiles,
  isRed,
  isYaochu,
  normalize,
  rankOf,
  sortTiles,
  suitOf,
  tileName,
  type NormalTile,
  type Suit,
  type Tile,
} from './tile'

// ---------------------------------------------------------------------------
// 九種九牌
// ---------------------------------------------------------------------------

/** 么九牌は 1m9m1p9p1s9s と字牌 7 種で全 13 種類。9 種類は「13 種のうち 9 種」の意味。 */
export const YAOCHU_KIND_TOTAL = 13

/** 九種九牌の成立に必要な種類数。 */
export const NINE_TERMINALS_REQUIRED = 9

export interface YaochuEntry {
  tile: NormalTile
  /** その么九牌が手牌に何枚あるか。判定には使わないが、数え間違いの元なので返す */
  count: number
}

/** 手牌に含まれる么九牌を、種類ごとにまとめて牌の順に並べる。 */
export function yaochuEntries(tiles: readonly Tile[]): YaochuEntry[] {
  const counts = countTiles(tiles.filter((t) => isYaochu(t)))
  return sortTiles([...counts.keys()]).map((tile) => ({
    tile: normalize(tile),
    count: counts.get(normalize(tile)) ?? 0,
  }))
}

export interface NineTerminalsResult {
  /** 么九牌の種類数。九種九牌はこの数だけで決まる */
  kinds: number
  /** 么九牌の枚数。これで数えると間違える */
  tileCount: number
  ok: boolean
  entries: YaochuEntry[]
  /** ドリルの解説にそのまま出せる日本語の理由 */
  reason: string
}

/**
 * 九種九牌（九種倒牌）が成立するかを判定する。
 *
 * 数えるのは**種類**であって枚数ではない。同じ字牌が 3 枚あっても 1 種類。
 * 第一ツモまでに誰も鳴いていないこと、という条件は場の状況なのでここでは見ない。
 */
export function judgeNineTerminals(tiles: readonly Tile[]): NineTerminalsResult {
  const entries = yaochuEntries(tiles)
  const kinds = entries.length
  const tileCount = entries.reduce((sum, e) => sum + e.count, 0)
  const ok = kinds >= NINE_TERMINALS_REQUIRED

  const dupes = entries.filter((e) => e.count >= 2)
  let reason = `么九牌は${tileCount}枚あり、種類にすると${kinds}種類。`
  if (dupes.length > 0) {
    const list = dupes.map((e) => `${tileName(e.tile)}${e.count}枚`).join('・')
    reason += `${list}は、何枚あっても1種類と数える。`
  }
  reason += ok
    ? `${NINE_TERMINALS_REQUIRED}種類以上あるので九種九牌を宣言できる。`
    : `${NINE_TERMINALS_REQUIRED}種類に${NINE_TERMINALS_REQUIRED - kinds}種類足りないので宣言できない。`

  return { kinds, tileCount, ok, entries, reason }
}

// ---------------------------------------------------------------------------
// 鳴き
// ---------------------------------------------------------------------------

/** 自分から見た捨てた人の位置。上家＝左隣（自分の直前の手番）、下家＝右隣。 */
export type RelativeSeat = 'kamicha' | 'toimen' | 'shimocha'

export type CallKind = 'pon' | 'chi' | 'kan' | 'ron'

const SEAT_NAME: Record<RelativeSeat, string> = {
  kamicha: '上家',
  toimen: '対面',
  shimocha: '下家',
}

const SEAT_WHERE: Record<RelativeSeat, string> = {
  kamicha: '左隣',
  toimen: '正面',
  shimocha: '右隣',
}

export function seatName(seat: RelativeSeat): string {
  return SEAT_NAME[seat]
}

/** 「上家（左隣）」のような、位置が分かる表記。 */
export function seatLabel(seat: RelativeSeat): string {
  return `${SEAT_NAME[seat]}（${SEAT_WHERE[seat]}）`
}

export const CALL_NAME: Record<CallKind, string> = {
  pon: 'ポン',
  chi: 'チー',
  kan: 'カン',
  ron: 'ロン',
}

export interface ChiOption {
  /** 手牌から晒す 2 枚 */
  use: [Tile, Tile]
  /** できあがる順子（捨て牌を含めた 3 枚を昇順で） */
  meld: [Tile, Tile, Tile]
}

export interface CallJudgement {
  possible: boolean
  /** なぜ可能／不可能なのか。ドリルの解説に使う */
  reason: string
}

export interface ChiJudgement extends CallJudgement {
  /** 順子の作り方が複数あるとき、どの 2 枚を使うかの選択肢すべて */
  options: ChiOption[]
}

export interface CallReport {
  pon: CallJudgement
  kan: CallJudgement
  chi: ChiJudgement
  ron: CallJudgement
  /** 可能な鳴きだけを並べたもの。ロンも含む */
  possible: CallKind[]
}

/** 同じ種類の牌が手牌に何枚あるか。赤五は普通の五と同じ牌として数える。 */
function countOf(hand: readonly Tile[], tile: Tile): number {
  const key = normalize(tile)
  let n = 0
  for (const t of hand) if (normalize(t) === key) n += 1
  return n
}

/** 手牌から指定の数牌を 1 枚選ぶ。赤は手元に残したいので、普通の牌を優先する。 */
function findInHand(hand: readonly Tile[], suit: Suit, rank: number): Tile | null {
  let red: Tile | null = null
  for (const t of hand) {
    if (suitOf(t) !== suit || rankOf(t) !== rank) continue
    if (isRed(t)) {
      red ??= t
      continue
    }
    return t
  }
  return red
}

/** 捨て牌に対してチーの形が作れる組み合わせをすべて返す（位置の条件は見ない）。 */
export function chiOptions(hand: readonly Tile[], discard: Tile): ChiOption[] {
  const suit = suitOf(discard)
  if (suit === 'z') return []

  const r = rankOf(discard)
  const shapes: [number, number][] = [
    [r - 2, r - 1],
    [r - 1, r + 1],
    [r + 1, r + 2],
  ]

  const options: ChiOption[] = []
  for (const [a, b] of shapes) {
    if (a < 1 || b > 9) continue
    const ta = findInHand(hand, suit, a)
    const tb = findInHand(hand, suit, b)
    if (!ta || !tb) continue
    const meld = sortTiles([ta, tb, discard]) as [Tile, Tile, Tile]
    options.push({ use: [ta, tb], meld })
  }
  return options
}

/**
 * 捨てられた牌に対して、何が鳴けるかを判定する。
 *
 * - チーは上家からのみ。順子が作れても対面・下家の捨て牌では鳴けない
 * - ポン・大明槓は誰からでも
 * - ロンは「形の上でアガリになっているか」だけを見る（役の有無やフリテンは別）
 */
export function judgeCalls(hand: readonly Tile[], discard: Tile, from: RelativeSeat): CallReport {
  const name = tileName(discard)
  const same = countOf(hand, discard)

  const pon: CallJudgement =
    same >= 2
      ? {
          possible: true,
          reason: `手牌に${name}が${same}枚あるので、${seatName(from)}の捨て牌でもポンできる。ポンは誰の捨て牌からでも鳴ける。`,
        }
      : {
          possible: false,
          reason:
            same === 1
              ? `手牌の${name}は1枚だけ。ポンには手牌に同じ牌が2枚必要。`
              : `手牌に${name}がないのでポンできない。`,
        }

  const kan: CallJudgement =
    same >= 3
      ? {
          possible: true,
          reason: `手牌に${name}が3枚あるので大明槓できる。カンも誰の捨て牌からでも鳴ける。`,
        }
      : {
          possible: false,
          reason:
            same === 2
              ? `手牌の${name}は2枚。大明槓には3枚必要（2枚ならポン）。`
              : `手牌の${name}は${same}枚しかないのでカンできない。`,
        }

  const options = chiOptions(hand, discard)
  let chi: ChiJudgement
  if (from !== 'kamicha') {
    // 順子が作れるかどうかより先に位置で切れる。ここを取り違えるのが一番多い
    const shape = options.length > 0 ? '順子になる形は手牌にあるが、' : ''
    chi = {
      possible: false,
      reason: `${shape}チーは上家（左隣）からしかできない。この牌を捨てたのは${seatLabel(from)}。`,
      options,
    }
  } else if (suitOf(discard) === 'z') {
    chi = { possible: false, reason: `字牌（${name}）は順子にならないのでチーできない。`, options }
  } else if (options.length === 0) {
    chi = {
      possible: false,
      reason: `上家の捨て牌だが、${name}と順子を作れる2枚が手牌にない。`,
      options,
    }
  } else {
    const list = options.map((o) => o.use.map((t) => tileName(t)).join('と')).join('／')
    chi = {
      possible: true,
      reason: `上家の捨て牌で、手牌の${list}を使えば順子になるのでチーできる。`,
      options,
    }
  }

  const winning = isWinningShape([...hand, discard])
  const ron: CallJudgement = winning
    ? { possible: true, reason: `${name}でアガリの形になる。ロンできる（役があり、フリテンでないこと）。` }
    : { possible: false, reason: `${name}を足してもアガリの形にならない。` }

  const possible: CallKind[] = []
  if (ron.possible) possible.push('ron')
  if (pon.possible) possible.push('pon')
  if (kan.possible) possible.push('kan')
  if (chi.possible) possible.push('chi')

  return { pon, kan, chi, ron, possible }
}

/**
 * 鳴いた直後に切ってはいけない牌（食い替え）を返す。
 *
 * 鳴いた牌そのものは常に切れない。両面でチーしたときは、その順子の反対側
 * （2m3m で 1m をチーしたら 4m）も同じ待ちを食い替えることになるので切れない。
 */
export function kuikaeTiles(taken: Tile, use: readonly Tile[]): NormalTile[] {
  const forbidden: NormalTile[] = [normalize(taken)]
  const suit = suitOf(taken)
  if (suit === 'z' || use.length !== 2) return forbidden
  if (use.some((t) => suitOf(t) !== suit)) return forbidden

  const r = rankOf(taken)
  const [a, b] = [rankOf(use[0]), rankOf(use[1])].sort((x, y) => x - y)
  if (a === r + 1 && b === r + 2 && r + 3 <= 9) forbidden.push(`${r + 3}${suit}` as NormalTile)
  if (a === r - 2 && b === r - 1 && r - 3 >= 1) forbidden.push(`${r - 3}${suit}` as NormalTile)
  return forbidden
}

// ---------------------------------------------------------------------------
// アガリの形（ロン判定に使う最小限のもの）
// ---------------------------------------------------------------------------

const TILE_INDEX = new Map<NormalTile, number>(ALL_TILES.map((t, i) => [t, i] as const))

function toCounts(tiles: readonly Tile[]): number[] {
  const counts = new Array<number>(ALL_TILES.length).fill(0)
  for (const t of tiles) {
    const i = TILE_INDEX.get(normalize(t))
    if (i !== undefined) counts[i] += 1
  }
  return counts
}

/** 残りをすべて刻子・順子に分解できるか。counts は呼び出し後に元へ戻る。 */
function canSplitIntoSets(counts: number[], from: number): boolean {
  let i = from
  while (i < counts.length && counts[i] === 0) i += 1
  if (i >= counts.length) return true

  if (counts[i] >= 3) {
    counts[i] -= 3
    const ok = canSplitIntoSets(counts, i)
    counts[i] += 3
    if (ok) return true
  }

  // 順子は数牌のみ。字牌の並び（27〜33）と、各色の 8・9 始まりは順子にならない
  const rank = i % 9
  if (i < 27 && rank <= 6 && counts[i + 1] > 0 && counts[i + 2] > 0) {
    counts[i] -= 1
    counts[i + 1] -= 1
    counts[i + 2] -= 1
    const ok = canSplitIntoSets(counts, i)
    counts[i] += 1
    counts[i + 1] += 1
    counts[i + 2] += 1
    if (ok) return true
  }

  return false
}

/** 14 枚がアガリの形（4面子1雀頭・七対子・国士無双）になっているか。 */
export function isWinningShape(tiles: readonly Tile[]): boolean {
  if (tiles.length !== 14) return false
  const counts = toCounts(tiles)

  if (counts.filter((n) => n === 2).length === 7) return true

  // 国士無双：13 種の么九牌が 1 枚ずつ揃い、どれか 1 種だけが 2 枚
  const yaochu = ALL_TILES.filter((t) => isYaochu(t))
  const yaochuCounts = yaochu.map((t) => counts[TILE_INDEX.get(t) as number])
  if (yaochuCounts.every((n) => n >= 1) && yaochuCounts.reduce((a, b) => a + b, 0) === 14) return true

  for (let i = 0; i < counts.length; i++) {
    if (counts[i] < 2) continue
    counts[i] -= 2
    const ok = canSplitIntoSets(counts, 0)
    counts[i] += 2
    if (ok) return true
  }
  return false
}
