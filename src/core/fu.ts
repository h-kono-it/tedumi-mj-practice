/**
 * 符計算。
 *
 * 内訳を配列で返すのは、UIで1項目ずつ確認させるドリルを作るため。
 * `items` の合計が `raw`、それを10符単位に切り上げたものが `fu`。
 */

import { isYaochu } from './tile'
import type { Tile } from './tile'
import { isDoubleWind, isMenzen, isYakuhaiTile } from './hand'
import type { Decomposition, Group, WaitKind, WinContext } from './hand'
import { isPinfu } from './yaku'

export interface FuItem {
  label: string
  fu: number
  /** その符がどの牌から来たか（UIで牌を並べて見せるため） */
  tiles?: Tile[]
}

export interface FuResult {
  /** 切り上げ後の符。点数計算にはこれを使う */
  fu: number
  /** 切り上げ前の合計 */
  raw: number
  items: FuItem[]
}

const WAIT_LABEL: Record<WaitKind, string> = {
  ryanmen: '両面待ち',
  kanchan: '嵌張待ち',
  penchan: '辺張待ち',
  tanki: '単騎待ち',
  shanpon: '双碰待ち',
}

/** 嵌張・辺張・単騎だけが2符。両面と双碰は0符 */
function waitFu(wait: WaitKind): number {
  return wait === 'kanchan' || wait === 'penchan' || wait === 'tanki' ? 2 : 0
}

/** 面子ひとつの符。么九牌は中張牌の倍 */
function meldFu(group: Group, tsumo: boolean): FuItem {
  if (group.kind === 'shuntsu') {
    return { label: '順子', fu: 0, tiles: group.tiles }
  }
  const yaochu = isYaochu(group.tiles[0])
  // ロンで完成した刻子は明刻として数える（暗槓はロンでは完成しない）
  const concealed =
    !group.open && !(group.kind === 'koutsu' && group.hasWinningTile && !tsumo)

  let base: number
  let kindLabel: string
  if (group.kind === 'kantsu') {
    base = concealed ? 16 : 8
    kindLabel = concealed ? '暗槓' : '明槓'
  } else {
    base = concealed ? 4 : 2
    kindLabel = concealed ? '暗刻' : '明刻'
  }
  return {
    label: `${kindLabel}（${yaochu ? '么九牌' : '中張牌'}）`,
    fu: yaochu ? base * 2 : base,
    tiles: group.tiles,
  }
}

/** 雀頭の符。役牌の雀頭だけ2符 */
function pairFu(pair: Group, ctx: WinContext): FuItem {
  if (!isYakuhaiTile(pair.tiles[0], ctx)) {
    return { label: '雀頭', fu: 0, tiles: pair.tiles }
  }
  // ※流儀差：連風牌（場風かつ自風）の雀頭を4符とする流儀もあるが、ここでは2符とする
  const label = isDoubleWind(pair.tiles[0], ctx) ? '雀頭（連風牌）' : '雀頭（役牌）'
  return { label, fu: 2, tiles: pair.tiles }
}

/** 10符単位に切り上げる */
export function roundUpFu(raw: number): number {
  return Math.ceil(raw / 10) * 10
}

/** 面子分解ひとつに対する符を計算する */
export function calcFu(decomp: Decomposition, ctx: WinContext): FuResult {
  // 七対子は符を数えず25符固定
  if (decomp.form === 'chiitoitsu') {
    return { fu: 25, raw: 25, items: [{ label: '七対子', fu: 25 }] }
  }
  // 国士無双は役満なので符は点数に効かないが、副底だけ返しておく
  if (decomp.form === 'kokushi') {
    return { fu: 20, raw: 20, items: [{ label: '副底', fu: 20 }] }
  }

  const menzen = isMenzen(ctx)
  const pinfu = isPinfu(decomp, ctx)

  // 平和ツモは20符固定。ツモの2符を付けないので副底だけになる
  if (pinfu && ctx.tsumo) {
    return { fu: 20, raw: 20, items: [{ label: '副底（平和ツモは20符固定）', fu: 20 }] }
  }

  const items: FuItem[] = [{ label: '副底', fu: 20 }]
  if (menzen && !ctx.tsumo) items.push({ label: '門前ロン', fu: 10 })
  if (ctx.tsumo) items.push({ label: 'ツモ', fu: 2 })

  for (const meld of decomp.melds) items.push(meldFu(meld, ctx.tsumo))
  if (decomp.pair) items.push(pairFu(decomp.pair, ctx))
  items.push({
    label: WAIT_LABEL[decomp.wait],
    fu: waitFu(decomp.wait),
    tiles: decomp.groups[decomp.winningGroupIndex]?.tiles,
  })

  const raw = items.reduce((sum, item) => sum + item.fu, 0)

  // 喰い平和：鳴いた手で符が20符しか付かないときは30符とする（※流儀差）
  if (!menzen && raw === 20) {
    items.push({ label: '喰い平和の特例', fu: 10 })
    return { fu: 30, raw: 30, items }
  }

  return { fu: roundUpFu(raw), raw, items }
}
