/**
 * 牌の表現。
 *
 * 数牌は `1m`〜`9m`（萬子）, `1p`〜`9p`（筒子）, `1s`〜`9s`（索子）。
 * 字牌は `1z`〜`7z` = 東 南 西 北 白 發 中。
 * 赤ドラは `0m` `0p` `0s`（それぞれ赤五）で表し、`normalize()` で普通の五に落とす。
 */

export type Suit = 'm' | 'p' | 's' | 'z'

export const MAN = ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m'] as const
export const PIN = ['1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p'] as const
export const SOU = ['1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s'] as const
export const HONOR = ['1z', '2z', '3z', '4z', '5z', '6z', '7z'] as const

/** 赤ドラを除いた 34 種。牌山はこれを 4 枚ずつ持つ。 */
export const ALL_TILES = [...MAN, ...PIN, ...SOU, ...HONOR] as const

export type NormalTile = (typeof ALL_TILES)[number]
export type RedTile = '0m' | '0p' | '0s'
export type Tile = NormalTile | RedTile

export const RED_TILES: readonly RedTile[] = ['0m', '0p', '0s']

/** 風牌・三元牌の添字（`1z`〜`7z` の数字部分） */
export const EAST = 1
export const SOUTH = 2
export const WEST = 3
export const NORTH = 4
export const HAKU = 5
export const HATSU = 6
export const CHUN = 7

export function suitOf(tile: Tile): Suit {
  return tile[1] as Suit
}

/** 数牌なら 1〜9、字牌なら 1〜7。赤五は 5 を返す。 */
export function rankOf(tile: Tile): number {
  const n = Number(tile[0])
  return n === 0 ? 5 : n
}

/** 赤五を普通の五に落とす。それ以外はそのまま。 */
export function normalize(tile: Tile): NormalTile {
  if (tile === '0m') return '5m'
  if (tile === '0p') return '5p'
  if (tile === '0s') return '5s'
  return tile
}

export function isRed(tile: Tile): tile is RedTile {
  return tile[0] === '0'
}

export function isHonor(tile: Tile): boolean {
  return suitOf(tile) === 'z'
}

export function isWind(tile: Tile): boolean {
  return isHonor(tile) && rankOf(tile) <= NORTH
}

export function isDragon(tile: Tile): boolean {
  return isHonor(tile) && rankOf(tile) >= HAKU
}

/** 老頭牌（数牌の 1 と 9） */
export function isTerminal(tile: Tile): boolean {
  if (isHonor(tile)) return false
  const r = rankOf(tile)
  return r === 1 || r === 9
}

/** 么九牌（老頭牌＋字牌）。九種九牌・国士・符計算で使う。 */
export function isYaochu(tile: Tile): boolean {
  return isHonor(tile) || isTerminal(tile)
}

/** 中張牌（数牌の 2〜8） */
export function isSimple(tile: Tile): boolean {
  return !isYaochu(tile)
}

/**
 * ドラ表示牌から実際のドラを求める。
 * 数牌は 9 → 1 に戻り、風牌は 東南西北 で一周、三元牌は 白發中 で一周する。
 */
export function nextTile(indicator: Tile): NormalTile {
  const tile = normalize(indicator)
  const suit = suitOf(tile)
  const rank = rankOf(tile)

  if (suit !== 'z') {
    const next = rank === 9 ? 1 : rank + 1
    return `${next}${suit}` as NormalTile
  }
  if (rank <= NORTH) {
    const next = rank === NORTH ? EAST : rank + 1
    return `${next}z` as NormalTile
  }
  const next = rank === CHUN ? HAKU : rank + 1
  return `${next}z` as NormalTile
}

const SUIT_ORDER: Record<Suit, number> = { m: 0, p: 1, s: 2, z: 3 }

export function compareTiles(a: Tile, b: Tile): number {
  const sa = SUIT_ORDER[suitOf(a)]
  const sb = SUIT_ORDER[suitOf(b)]
  if (sa !== sb) return sa - sb
  const ra = rankOf(a)
  const rb = rankOf(b)
  if (ra !== rb) return ra - rb
  // 同じ数字なら赤を先に置く（手牌の見た目を安定させるため）
  return (isRed(a) ? 0 : 1) - (isRed(b) ? 0 : 1)
}

export function sortTiles(tiles: readonly Tile[]): Tile[] {
  return [...tiles].sort(compareTiles)
}

const KANJI_DIGITS = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九']
const HONOR_NAMES = ['', '東', '南', '西', '北', '白', '發', '中']

/** 「一萬」「五筒（赤）」「東」のような読み上げ用の名前。 */
export function tileName(tile: Tile): string {
  const suit = suitOf(tile)
  const rank = rankOf(tile)
  if (suit === 'z') return HONOR_NAMES[rank]
  const unit = suit === 'm' ? '萬' : suit === 'p' ? '筒' : '索'
  return `${KANJI_DIGITS[rank]}${unit}${isRed(tile) ? '（赤）' : ''}`
}

/**
 * `123m456p789s11z` のような省略記法をパースする。
 * `0` は赤五として扱う（`06m` なら赤五萬と六萬）。
 */
export function parseTiles(notation: string): Tile[] {
  const tiles: Tile[] = []
  let digits = ''
  for (const ch of notation.replace(/\s/g, '')) {
    if (ch >= '0' && ch <= '9') {
      digits += ch
      continue
    }
    if (ch === 'm' || ch === 'p' || ch === 's' || ch === 'z') {
      for (const d of digits) tiles.push(`${d}${ch}` as Tile)
      digits = ''
      continue
    }
    throw new Error(`牌の記法として解釈できない文字です: ${ch}`)
  }
  if (digits) throw new Error(`種類を示す m/p/s/z が末尾にありません: ${notation}`)
  return tiles
}

/** `parseTiles` の逆。同じ種類をまとめて `123m11z` の形にする。 */
export function stringifyTiles(tiles: readonly Tile[]): string {
  let out = ''
  let digits = ''
  let suit: Suit | null = null
  for (const tile of sortTiles(tiles)) {
    const s = suitOf(tile)
    if (suit !== null && s !== suit) {
      out += digits + suit
      digits = ''
    }
    suit = s
    digits += tile[0]
  }
  if (suit !== null) out += digits + suit
  return out
}

/** 牌の種類ごとの枚数を数える。赤五は普通の五に合算される。 */
export function countTiles(tiles: readonly Tile[]): Map<NormalTile, number> {
  const counts = new Map<NormalTile, number>()
  for (const tile of tiles) {
    const key = normalize(tile)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

/** 山に積む 136 枚。`reds` を指定すると各色の五を 1 枚ずつ赤に差し替える。 */
export function buildFullSet(options: { reds?: boolean } = {}): Tile[] {
  const tiles: Tile[] = []
  for (const tile of ALL_TILES) {
    for (let i = 0; i < 4; i++) tiles.push(tile)
  }
  if (options.reds) {
    for (const [normal, red] of [
      ['5m', '0m'],
      ['5p', '0p'],
      ['5s', '0s'],
    ] as const) {
      tiles[tiles.indexOf(normal)] = red
    }
  }
  return tiles
}
