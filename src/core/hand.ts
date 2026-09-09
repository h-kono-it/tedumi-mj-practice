/**
 * 面子分解。
 *
 * 和了形（4面子1雀頭 / 七対子 / 国士無双）への分解を **すべて** 列挙する。
 * 1つの手が複数の解釈を持つことがあり（`111222333m` は刻子3つとも順子3つとも読める）、
 * どれを採るかで飜も符も変わるため、点数が最大になる解釈を後段で選べるようにしている。
 */

import {
  ALL_TILES,
  EAST,
  HAKU,
  NORTH,
  compareTiles,
  isHonor,
  isYaochu,
  normalize,
  rankOf,
  suitOf,
} from './tile'
import type { NormalTile, Tile } from './tile'

export type MeldKind = 'shuntsu' | 'koutsu' | 'kantsu'
/** 雀頭も同じ形で扱いたいので面子の種類に混ぜる */
export type GroupKind = MeldKind | 'pair'

/** 待ちの形。符計算で嵌張・辺張・単騎だけが2符つく */
export type WaitKind = 'ryanmen' | 'kanchan' | 'penchan' | 'tanki' | 'shanpon'

export type HandForm = 'standard' | 'chiitoitsu' | 'kokushi'

/**
 * 副露（暗槓を含む）。
 * `open` は「他家から鳴いたか」。暗槓だけが `false` で、加槓・明槓・ポン・チーは `true`。
 */
export interface CalledMeld {
  kind: MeldKind
  /** 構成牌。順子3枚・刻子3枚・槓子4枚。赤五を含めてよい */
  tiles: Tile[]
  open: boolean
}

/** 分解後の面子ひとつ（雀頭も含む） */
export interface Group {
  kind: GroupKind
  tiles: Tile[]
  /** 明面子か。暗槓と手の内の面子は false */
  open: boolean
  /** 副露から来たか（暗槓は called=true, open=false） */
  called: boolean
  /** 和了牌をこの面子の一部として使ったか */
  hasWinningTile: boolean
}

export interface Decomposition {
  form: HandForm
  /** 面子（standard は4つ。七対子・国士は空） */
  melds: Group[]
  /** 雀頭（七対子は null。国士は対子になっている牌） */
  pair: Group | null
  /** 全グループ。standard は melds + pair、七対子は7対子、国士は対子と単牌13種 */
  groups: Group[]
  wait: WaitKind
  /** 和了牌を含むグループの `groups` 内での位置 */
  winningGroupIndex: number
}

/** 和了時の状況。役判定・符計算・点数計算すべての入力になる */
export interface WinContext {
  /** 手の内の牌（副露と和了牌を除く） */
  concealed: Tile[]
  /** 副露（暗槓を含む）。門前なら空配列 */
  called: CalledMeld[]
  /** 和了牌 */
  winningTile: Tile
  /** ツモ和了なら true、ロンなら false */
  tsumo: boolean
  /** 自風。1=東 2=南 3=西 4=北（`tile.ts` の EAST 等と同じ値） */
  seatWind: number
  /** 場風 */
  roundWind: number
  riichi?: boolean
  doubleRiichi?: boolean
  ippatsu?: boolean
  /** 海底摸月（ツモ） */
  haitei?: boolean
  /** 河底撈魚（ロン） */
  houtei?: boolean
  /** 嶺上開花（ツモ） */
  rinshan?: boolean
  /** 槍槓（ロン） */
  chankan?: boolean
  /** ドラ表示牌 */
  doraIndicators?: Tile[]
  /** 裏ドラ表示牌。立直していないときは数えない */
  uraIndicators?: Tile[]
}

const TILE_INDEX = new Map<NormalTile, number>()
ALL_TILES.forEach((tile, i) => TILE_INDEX.set(tile, i))

/** 34種のうち何番目か。赤五は普通の五として扱う */
export function tileIndex(tile: Tile): number {
  return TILE_INDEX.get(normalize(tile)) as number
}

/** 手牌全体（手の内＋和了牌＋副露）。ドラ数えや染め手の判定で使う */
export function allTiles(ctx: WinContext): Tile[] {
  return [...ctx.concealed, ctx.winningTile, ...ctx.called.flatMap((m) => m.tiles)]
}

/** 門前か。暗槓は門前を崩さない */
export function isMenzen(ctx: WinContext): boolean {
  return ctx.called.every((m) => !m.open)
}

/**
 * 暗刻・暗槓として扱えるか。
 * ロンで完成した刻子は明刻扱いになる（三暗刻・四暗刻・符の判定で効く）。
 */
export function isConcealedSet(group: Group, tsumo: boolean): boolean {
  if (group.kind !== 'koutsu' && group.kind !== 'kantsu') return false
  if (group.open) return false
  if (!tsumo && group.kind === 'koutsu' && group.hasWinningTile) return false
  return true
}

/** 34種ごとの枚数配列 */
function toCounts(tiles: readonly Tile[]): number[] {
  const counts = new Array<number>(34).fill(0)
  for (const tile of tiles) counts[tileIndex(tile)]++
  return counts
}

interface StructGroup {
  kind: GroupKind
  indices: number[]
}

/**
 * 残り牌から面子を `need` 個取り出す組み合わせをすべて返す。
 * 常に「残っている最小の牌」から使うので、同じ組み合わせを重複して数えない。
 */
function extractMelds(counts: number[], need: number): StructGroup[][] {
  if (need === 0) return counts.some((c) => c > 0) ? [] : [[]]

  let i = 0
  while (i < 34 && counts[i] === 0) i++
  if (i === 34) return []

  const out: StructGroup[][] = []

  if (counts[i] >= 3) {
    counts[i] -= 3
    for (const rest of extractMelds(counts, need - 1)) {
      out.push([{ kind: 'koutsu', indices: [i, i, i] }, ...rest])
    }
    counts[i] += 3
  }

  // 数牌（インデックス27未満）で、同じ色の中に3つ並びが取れるとき
  if (i < 27 && i % 9 <= 6 && counts[i + 1] > 0 && counts[i + 2] > 0) {
    counts[i]--
    counts[i + 1]--
    counts[i + 2]--
    for (const rest of extractMelds(counts, need - 1)) {
      out.push([{ kind: 'shuntsu', indices: [i, i + 1, i + 2] }, ...rest])
    }
    counts[i]++
    counts[i + 1]++
    counts[i + 2]++
  }

  return out
}

/** 手の内を「面子 needMelds 個 ＋ 雀頭1つ」に分ける構造をすべて返す */
function enumerateStructures(counts: number[], needMelds: number): StructGroup[][] {
  const out: StructGroup[][] = []
  for (let p = 0; p < 34; p++) {
    if (counts[p] < 2) continue
    counts[p] -= 2
    for (const melds of extractMelds(counts, needMelds)) {
      out.push([...melds, { kind: 'pair', indices: [p, p] }])
    }
    counts[p] += 2
  }
  return out
}

/** 実際の牌（赤五を保ったまま）を1枚ずつ払い出す入れ物 */
function makePool(tiles: readonly Tile[]) {
  const pool = new Map<NormalTile, Tile[]>()
  for (const tile of tiles) {
    const key = normalize(tile)
    const list = pool.get(key)
    if (list) list.push(tile)
    else pool.set(key, [tile])
  }
  return (index: number): Tile => {
    const key = ALL_TILES[index]
    const list = pool.get(key)
    if (!list || list.length === 0) throw new Error(`牌が足りません: ${key}`)
    return list.pop() as Tile
  }
}

function waitOf(group: StructGroup, winIndex: number): WaitKind {
  if (group.kind === 'pair') return 'tanki'
  if (group.kind === 'koutsu') return 'shanpon'
  // 順子。和了牌が真ん中なら嵌張、端でも 123 の 3 と 789 の 7 は辺張
  const pos = group.indices.indexOf(winIndex)
  if (pos === 1) return 'kanchan'
  const startRank = (group.indices[0] % 9) + 1
  if (pos === 0) return startRank + 2 === 9 ? 'penchan' : 'ryanmen'
  return startRank === 1 ? 'penchan' : 'ryanmen'
}

function groupFromCalled(meld: CalledMeld): Group {
  return {
    kind: meld.kind,
    tiles: [...meld.tiles].sort(compareTiles),
    open: meld.open,
    called: true,
    hasWinningTile: false,
  }
}

function structKey(groups: StructGroup[]): string {
  return groups.map((g) => `${g.kind}:${g.indices.join(',')}`).join('/')
}

/** 4面子1雀頭への分解をすべて返す */
export function decomposeStandard(ctx: WinContext): Decomposition[] {
  const needMelds = 4 - ctx.called.length
  if (needMelds < 0) return []

  const concealedAll = [...ctx.concealed, ctx.winningTile]
  if (concealedAll.length !== needMelds * 3 + 2) return []

  const winIndex = tileIndex(ctx.winningTile)
  const calledGroups = ctx.called.map(groupFromCalled)
  const results: Decomposition[] = []
  const seen = new Set<string>()

  for (const struct of enumerateStructures(toCounts(concealedAll), needMelds)) {
    // 和了牌をどのグループの一部として使ったかで、待ちの形も符も変わる
    for (let k = 0; k < struct.length; k++) {
      if (!struct[k].indices.includes(winIndex)) continue
      const wait = waitOf(struct[k], winIndex)

      // 同じ構造・同じ待ちになる割り当ては1つあれば足りる
      const key = `${structKey(struct)}|${k === struct.length - 1 ? 'pair' : struct[k].kind}|${wait}`
      if (seen.has(key)) continue
      seen.add(key)

      const take = makePool(ctx.concealed)
      const built: Group[] = struct.map((g, gi) => {
        const tiles: Tile[] = []
        let usedWinning = false
        for (const index of g.indices) {
          if (gi === k && !usedWinning && index === winIndex) {
            tiles.push(ctx.winningTile)
            usedWinning = true
            continue
          }
          tiles.push(take(index))
        }
        return {
          kind: g.kind,
          tiles: tiles.sort(compareTiles),
          open: false,
          called: false,
          hasWinningTile: gi === k,
        }
      })

      const pair = built[built.length - 1]
      const melds = [...calledGroups, ...built.slice(0, built.length - 1)]
      const groups = [...melds, pair]
      results.push({
        form: 'standard',
        melds,
        pair,
        groups,
        wait,
        winningGroupIndex: groups.indexOf(built[k]),
      })
    }
  }

  return results
}

/** 七対子の分解。同じ牌4枚を2組と数える形は認めない（※流儀差：認める流儀もある） */
export function decomposeChiitoitsu(ctx: WinContext): Decomposition | null {
  if (ctx.called.length > 0) return null
  const tiles = [...ctx.concealed, ctx.winningTile]
  if (tiles.length !== 14) return null

  const counts = toCounts(tiles)
  if (counts.some((c) => c !== 0 && c !== 2)) return null

  const winIndex = tileIndex(ctx.winningTile)
  const take = makePool(ctx.concealed)
  const groups: Group[] = []
  let winningGroupIndex = -1

  for (let i = 0; i < 34; i++) {
    if (counts[i] !== 2) continue
    const isWinning = i === winIndex
    if (isWinning) winningGroupIndex = groups.length
    const tilePair = isWinning ? [ctx.winningTile, take(i)] : [take(i), take(i)]
    groups.push({
      kind: 'pair',
      tiles: tilePair.sort(compareTiles),
      open: false,
      called: false,
      hasWinningTile: isWinning,
    })
  }
  if (groups.length !== 7) return null

  // 七対子は必ず単騎待ち
  return { form: 'chiitoitsu', melds: [], pair: null, groups, wait: 'tanki', winningGroupIndex }
}

/** 国士無双の分解 */
export function decomposeKokushi(ctx: WinContext): Decomposition | null {
  if (ctx.called.length > 0) return null
  const tiles = [...ctx.concealed, ctx.winningTile]
  if (tiles.length !== 14) return null
  if (!tiles.every(isYaochu)) return null

  const counts = toCounts(tiles)
  const kinds = counts.filter((c) => c > 0).length
  if (kinds !== 13) return null
  if (counts.some((c) => c > 2)) return null

  const winIndex = tileIndex(ctx.winningTile)
  const take = makePool(ctx.concealed)
  const groups: Group[] = []
  let pair: Group | null = null
  let winningGroupIndex = -1

  for (let i = 0; i < 34; i++) {
    if (counts[i] === 0) continue
    const isWinning = i === winIndex
    const tilesOfGroup: Tile[] = []
    for (let n = 0; n < counts[i]; n++) {
      if (isWinning && n === 0) tilesOfGroup.push(ctx.winningTile)
      else tilesOfGroup.push(take(i))
    }
    const group: Group = {
      kind: counts[i] === 2 ? 'pair' : 'koutsu',
      tiles: tilesOfGroup.sort(compareTiles),
      open: false,
      called: false,
      hasWinningTile: isWinning,
    }
    // 単牌13種は面子ではないが、型を増やさずに持たせるため kind は形だけの値にしている
    if (counts[i] === 2) pair = group
    if (isWinning) winningGroupIndex = groups.length
    groups.push(group)
  }

  return { form: 'kokushi', melds: [], pair, groups, wait: 'tanki', winningGroupIndex }
}

/** 和了形への分解をすべて返す。和了形でなければ空配列 */
export function decompose(ctx: WinContext): Decomposition[] {
  const results = decomposeStandard(ctx)
  const chiitoi = decomposeChiitoitsu(ctx)
  if (chiitoi) results.push(chiitoi)
  const kokushi = decomposeKokushi(ctx)
  if (kokushi) results.push(kokushi)
  return results
}

/** 和了形になっているか（役の有無は見ない） */
export function isWinningHand(ctx: WinContext): boolean {
  return decompose(ctx).length > 0
}

/** 三元牌、または場風・自風の牌なら true（雀頭の符と平和の判定で使う） */
export function isYakuhaiTile(tile: Tile, ctx: WinContext): boolean {
  if (!isHonor(tile)) return false
  const rank = rankOf(tile)
  if (rank >= HAKU) return true
  return rank === ctx.roundWind || rank === ctx.seatWind
}

/** 場風かつ自風の連風牌か。雀頭の符が流儀で割れる箇所 */
export function isDoubleWind(tile: Tile, ctx: WinContext): boolean {
  if (!isHonor(tile)) return false
  const rank = rankOf(tile)
  if (rank < EAST || rank > NORTH) return false
  return rank === ctx.roundWind && rank === ctx.seatWind
}

/** 数牌の色だけを集める（染め手の判定用） */
export function numberSuitsOf(tiles: readonly Tile[]): Set<string> {
  const suits = new Set<string>()
  for (const tile of tiles) {
    const suit = suitOf(tile)
    if (suit !== 'z') suits.add(suit)
  }
  return suits
}

/** 和了牌がその面子の何枚目か。和了牌を含まない面子なら undefined */
export function winningIndexOf(group: Group, ctx: WinContext): number | undefined {
  if (!group.hasWinningTile) return undefined
  const i = group.tiles.indexOf(ctx.winningTile)
  return i < 0 ? undefined : i
}
