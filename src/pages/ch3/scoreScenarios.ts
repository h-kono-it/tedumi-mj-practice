/**
 * 3.6 点数計算ドリルの出題データ。
 *
 * 符・飜・点数の正解はすべて evaluateHand() に計算させる。ここに書くのは手牌と状況、
 * それに「この形で何を覚えてほしいか」の一行だけ。数値を手で書かないので食い違わない。
 */

import type { CalledMeld, WinContext } from '../../core/hand'
import { parseTiles } from '../../core/tile'
import type { Tile } from '../../core/tile'

export function chi(notation: string): CalledMeld {
  return { kind: 'shuntsu', tiles: parseTiles(notation), open: true }
}

export function pon(tile: Tile): CalledMeld {
  return { kind: 'koutsu', tiles: [tile, tile, tile], open: true }
}

export function ankan(tile: Tile): CalledMeld {
  return { kind: 'kantsu', tiles: [tile, tile, tile, tile], open: false }
}

export interface ScoreScenario {
  concealed: string
  called?: CalledMeld[]
  winningTile: Tile
  tsumo?: boolean
  /** 1=東家=親。省略時は南家（子） */
  seatWind?: number
  roundWind?: number
  riichi?: boolean
  ippatsu?: boolean
  /**
   * ドラ表示牌。槓があるとカンドラが即めくられるので、槓の数だけ増える。
   * 立直しているなら同じ枚数の裏ドラ表示牌も要る（`uraIndicators`）。
   */
  doraIndicators?: Tile[]
  /** 裏ドラ表示牌。立直していない手では見ないので置かない */
  uraIndicators?: Tile[]
  /** この形で押さえてほしい一点。答え合わせの最後に出す */
  point: string
}

export function scenarioCtx(s: ScoreScenario): WinContext {
  return {
    concealed: parseTiles(s.concealed),
    called: s.called ?? [],
    winningTile: s.winningTile,
    tsumo: s.tsumo ?? false,
    seatWind: s.seatWind ?? 2,
    roundWind: s.roundWind ?? 1,
    riichi: s.riichi,
    ippatsu: s.ippatsu,
    doraIndicators: s.doraIndicators,
    uraIndicators: s.uraIndicators,
  }
}

export const SCORE_SCENARIOS: ScoreScenario[] = [
  {
    // 20符が出る唯一の形
    concealed: '234m567m234p78p55s',
    winningTile: '9p',
    tsumo: true,
    doraIndicators: ['9m'],
    point: '平和ツモは20符固定。ツモの2符も門前ロンの10符も付かないので、20符はこの形にしか出ない。',
  },
  {
    // 25符固定。符を数える必要がない
    concealed: '1122m3344p5566s7z',
    winningTile: '7z',
    riichi: true,
    doraIndicators: ['3m'],
    uraIndicators: ['1p'],
    point: '七対子は25符固定。ロンでもツモでも、待ちが何でも25符。数えずに決め打ってよい。',
  },
  {
    // 平和ロン＝30符。いちばん多い形
    concealed: '234m567m345p78p33s',
    winningTile: '6p',
    doraIndicators: ['9m'],
    point: '平和のロンは 20符＋門前ロン10符 で30符。実戦でいちばん多い符なので、まずこれを基準にする。',
  },
  {
    // 同じ形でも待ちが嵌張なら符が1段階上がる
    concealed: '234m88m345p567p46s',
    winningTile: '5s',
    riichi: true,
    doraIndicators: ['9m'],
    uraIndicators: ['3p'],
    point: '嵌張待ちは2符。20＋10＋2＝32で切り上げて40符。両面なら30符なので、待ちの形だけで1段階変わる。',
  },
  {
    // 鳴いていてもツモの2符は付く
    concealed: '345m678m56s88s',
    called: [chi('234p')],
    winningTile: '7s',
    tsumo: true,
    doraIndicators: ['9m'],
    point: '鳴いた手でもツモは＋2符。20＋2＝22を切り上げて30符になる（喰い平和形のツモ）。',
  },
  {
    // 暗刻ひとつで30符から40符へ
    concealed: '234m888m567p99p23s',
    winningTile: '4s',
    riichi: true,
    doraIndicators: ['9s'],
    uraIndicators: ['5s'],
    point: '中張牌の暗刻は4符。20＋10＋4＝34で40符。同じ立直のみでも30符1飜1000点との差が出る。',
  },
  {
    // 暗刻3つ＋単騎。符の足し算の練習になる
    concealed: '222m678m555p888s9s',
    winningTile: '9s',
    tsumo: true,
    doraIndicators: ['9m'],
    point: '暗刻3つで4符×3、単騎待ちで2符、ツモで2符。20＋12＋2＋2＝36を切り上げて40符。',
  },
  {
    // 么九の暗刻は8符。鳴いていても符は伸びる
    concealed: '111m999p33s55m',
    called: [pon('7z')],
    winningTile: '3s',
    doraIndicators: ['4p'],
    point: '么九牌の暗刻は8符と大きい。鳴いた手でも符が伸びるので、対々和は符を数える価値がある。',
  },
  {
    // 親。同じ点数計算でも受け取りが1.5倍
    concealed: '345m456p678p2333s',
    winningTile: '4s',
    seatWind: 1,
    riichi: true,
    ippatsu: true,
    doraIndicators: ['9m'],
    uraIndicators: ['1p'],
    point: '親の和了は子の1.5倍。符と飜の出し方は同じで、最後にかける倍率だけが4倍から6倍に変わる。',
  },
  {
    // 鳴きの染め手。符は伸びないが飜で稼ぐ
    concealed: '234s678s11s99s',
    called: [pon('6z')],
    winningTile: '9s',
    doraIndicators: ['9m'],
    point: '鳴いた混一色は2飜。符は30符止まりでも、飜が乗れば点数は伸びる。符と飜は別物と考える。',
  },
  {
    // 暗槓で符が跳ね上がる
    concealed: '234m567p78p99s',
    called: [ankan('1z')],
    winningTile: '9p',
    seatWind: 1,
    roundWind: 1,
    doraIndicators: ['9m', '3s'],
    point:
      '字牌の暗槓は32符。20＋10＋32＝62で70符。槓が入ったら符を数え直す。' +
      'ドラ表示牌が2枚あるのは、槓をした時点でカンドラがめくられているため。',
  },
  {
    // 鳴いた役牌のみ。実戦でいちばん出る安手
    concealed: '234m567m45p99p',
    called: [pon('5z')],
    winningTile: '3p',
    doraIndicators: ['9m'],
    point: '役牌1つを鳴いただけの手。20＋白の明刻4＝24で30符、1飜で1000点。これが点数の下限。',
  },
  {
    // 満貫以上は符を数えても点数が変わらない
    concealed: '123456789s2355s',
    winningTile: '4s',
    doraIndicators: ['9m'],
    point: '飜が5を超えたら符は点数に効かない。30符でも70符でも倍満は倍満なので、数えるのをやめてよい。',
  },
  {
    // 役満は符も飜も関係ない
    concealed: '555z666z77z234m11p',
    winningTile: '7z',
    doraIndicators: ['9m'],
    point: '役満は符も飜も見ない。子は32000、親は48000で固定。数え役満（13飜）と同じ額になる。',
  },
]
