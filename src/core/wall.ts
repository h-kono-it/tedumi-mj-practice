/**
 * 山（牌山）まわりのルール。サイコロ・開門位置・王牌・海底を扱う。
 *
 * 座席と卓の向きの前提：
 *   東家＝親を手前（下）に置き、そこから反時計回りに 南家（右）・西家（上）・北家（左）が座る。
 *   打順（東→南→西→北）は反時計回り、下家は自分の右隣になる。
 *
 * 山の向きの前提：
 *   各自の山は自分の正面に 17幢 並ぶ。「右端」はその山を積んだ人から見た右で、
 *   右へ辿ると下家の山（の左端）へ、左へ辿ると上家の山（の右端）へ繋がる。
 *   牌を取っていく向きは左方向なので、山は 親 → 北家 → 西家 → 南家 の順に消費される。
 */

export type Seat = 0 | 1 | 2 | 3

/** 0=東家（親）から反時計回り。 */
export const SEATS: readonly Seat[] = [0, 1, 2, 3]
export const SEAT_NAMES: readonly string[] = ['東家', '南家', '西家', '北家']
export const SEAT_WINDS: readonly string[] = ['東', '南', '西', '北']

export function seatName(seat: Seat): string {
  return SEAT_NAMES[seat]
}

/** 1人が積む山は 17幢×2段＝34枚。4人分でちょうど 136枚になる。 */
export const STACKS_PER_WALL = 17
export const TILES_PER_STACK = 2
export const TILES_PER_WALL = STACKS_PER_WALL * TILES_PER_STACK
export const WALL_COUNT = 4
export const TOTAL_TILES = TILES_PER_WALL * WALL_COUNT
export const TOTAL_STACKS = STACKS_PER_WALL * WALL_COUNT

/** 王牌は常に 14枚＝7幢。カンをしても枚数は変わらない。 */
export const DEAD_WALL_TILES = 14
export const DEAD_WALL_STACKS = DEAD_WALL_TILES / TILES_PER_STACK

/** 王牌のうち嶺上牌になるのは開門側の 2幢＝4枚。残る 5幢の上段が表ドラ表示牌、下段が裏ドラ表示牌。 */
export const RINSHAN_TILES = 4
export const INDICATOR_STACKS = DEAD_WALL_STACKS - RINSHAN_TILES / TILES_PER_STACK
/** カンは1局に4回まで（＝カンドラ表示牌も4枚まで）。 */
export const MAX_KANS = 4

/** 配牌は1人13枚。 */
export const HAND_SIZE = 13
/** 配牌後にツモれる枚数。136 −（王牌14）−（配牌13×4＝52）＝70。 */
export const TOTAL_DRAWS = TOTAL_TILES - DEAD_WALL_TILES - HAND_SIZE * WALL_COUNT

function toSeat(n: number): Seat {
  return (((n % 4) + 4) % 4) as Seat
}

// --- サイコロ ---------------------------------------------------------------

export interface DiceRoll {
  a: number
  b: number
  /** 2〜12 */
  total: number
}

/** サイコロを2個振る。テストから目を固定できるように乱数源を差し替えられる。 */
export function rollDice(random: () => number = Math.random): DiceRoll {
  const a = 1 + Math.floor(random() * 6)
  const b = 1 + Math.floor(random() * 6)
  return { a, b, total: a + b }
}

/** 出目としてありうる値（2〜12）。 */
export const DICE_TOTALS: readonly number[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

// --- 開門位置 ---------------------------------------------------------------

/**
 * サイコロの目で座席を数える。振った人を 1 として反時計回り（下家の方向）へ数える。
 * 4人しかいないので 5 と 9 は一周して振った人自身に戻る。
 * 親決めの1度振り目・2度振り目も、開門する山を決めるのも、この数え方は同じ。
 */
export function countSeat(from: Seat, total: number): Seat {
  return toSeat(from + total - 1)
}

export interface BreakPoint {
  /** 山を割られる人（その人の山から取り始める） */
  seat: Seat
  /** その人の山の右から何幢目で割るか。出目そのものなので 2〜12。この幢から右が王牌側になる。 */
  stackFromRight: number
  /** 元になった出目 */
  total: number
}

/**
 * 開門位置を求める。
 * ① 出目の数だけ、親を 1 として反時計回りに数え、山を割る人を決める。
 * ② その人の山を右端から出目の数だけ幢を数え、数えた幢と次の幢の間で割る。
 * ③ 割れ目の左から順に取っていき、割れ目の右（数えた幢を含む）7幢＝14枚が王牌になる。
 * 同じ出目を「人を数える」「幢を数える」で2回使うのがこのルールの肝。
 */
export function breakPoint(total: number, dealer: Seat = 0): BreakPoint {
  if (!Number.isInteger(total) || total < 2 || total > 12) {
    throw new Error(`サイコロ2個の出目は 2〜12 です: ${total}`)
  }
  return { seat: countSeat(dealer, total), stackFromRight: total, total }
}

// --- 山の中の位置 -----------------------------------------------------------

/** 幢（2枚1組）の位置。`fromRight` はその山の持ち主から見た右端からの番号で 1〜17。 */
export interface StackPos {
  seat: Seat
  fromRight: number
}

/** 幢の中の1枚。 */
export interface TilePos extends StackPos {
  level: 'top' | 'bottom'
}

/**
 * 68幢を一続きの輪とみなしたときの通し番号。左方向（＝牌を取っていく方向）へ増える。
 * 左へ辿ると上家の山に入るので、山の並び順は 東家 → 北家 → 西家 → 南家 になる。
 */
function toIndex(pos: StackPos): number {
  const order = toSeat(-pos.seat)
  return order * STACKS_PER_WALL + (pos.fromRight - 1)
}

function fromIndex(index: number): StackPos {
  const i = ((index % TOTAL_STACKS) + TOTAL_STACKS) % TOTAL_STACKS
  const order = Math.floor(i / STACKS_PER_WALL)
  return { seat: toSeat(-order), fromRight: (i % STACKS_PER_WALL) + 1 }
}

/** 左（牌を取っていく向き＝上家の山の方向）へ n 幢進む。 */
export function stepLeft(pos: StackPos, n: number): StackPos {
  return fromIndex(toIndex(pos) + n)
}

/** 右（王牌の側＝下家の山の方向）へ n 幢進む。 */
export function stepRight(pos: StackPos, n: number): StackPos {
  return fromIndex(toIndex(pos) - n)
}

/** 割れ目の幢（＝王牌の端）。 */
export function breakStack(bp: BreakPoint): StackPos {
  return { seat: bp.seat, fromRight: bp.stackFromRight }
}

/** 最初に取る幢。割れ目のひとつ左。 */
export function firstDrawStack(bp: BreakPoint): StackPos {
  return stepLeft(breakStack(bp), 1)
}

/** 王牌の 7幢。開門位置側から右へ順に並べて返す。 */
export function deadWallStacks(bp: BreakPoint): StackPos[] {
  const head = breakStack(bp)
  return Array.from({ length: DEAD_WALL_STACKS }, (_, i) => stepRight(head, i))
}

/**
 * 王牌の中で開門位置側から何幢目か（0 起点）。王牌でなければ null。
 * 0,1 が嶺上牌、2 がドラ表示牌、3〜6 がカンドラ表示牌の幢。
 */
export function deadWallIndex(pos: StackPos, bp: BreakPoint): number | null {
  const diff = (toIndex(breakStack(bp)) - toIndex(pos) + TOTAL_STACKS) % TOTAL_STACKS
  return diff < DEAD_WALL_STACKS ? diff : null
}

export type StackRole =
  | { kind: 'live' }
  /** 嶺上牌の幢。`order` は開門位置側から 0,1 */
  | { kind: 'rinshan'; order: number }
  /** ドラ表示牌の幢。`kan` は 0 が最初のドラ、1〜4 がカンドラ */
  | { kind: 'indicator'; kan: number }

/** 幢が山のどの役割かを返す。図を描くときに使う。 */
export function stackRole(pos: StackPos, bp: BreakPoint): StackRole {
  const i = deadWallIndex(pos, bp)
  if (i === null) return { kind: 'live' }
  if (i < 2) return { kind: 'rinshan', order: i }
  return { kind: 'indicator', kan: i - 2 }
}

// --- ドラ・嶺上・海底 -------------------------------------------------------

/**
 * ドラ表示牌の幢。開門位置から数えて 3幢目の上段をめくる。
 * カンのたびに 1幢ずつ左（生牌の側）へずれ、4回目のカンで王牌の端まで届く。
 */
export function doraIndicatorStack(bp: BreakPoint, kan = 0): StackPos {
  if (kan < 0 || kan > MAX_KANS) throw new Error(`カンは 0〜${MAX_KANS} 回です: ${kan}`)
  return stepRight(breakStack(bp), 2 + kan)
}

/** ドラ表示牌（上段）の位置。 */
export function doraIndicatorPos(bp: BreakPoint, kan = 0): TilePos {
  return { ...doraIndicatorStack(bp, kan), level: 'top' }
}

/** 裏ドラ表示牌（同じ幢の下段）の位置。 */
export function uraIndicatorPos(bp: BreakPoint, kan = 0): TilePos {
  return { ...doraIndicatorStack(bp, kan), level: 'bottom' }
}

/**
 * 嶺上牌 4枚の位置。開門位置側の 2幢を、上段→下段→上段→下段の順に取る。
 * `n` は何回目のカンか（0 起点）。
 */
export function rinshanPos(bp: BreakPoint, n: number): TilePos {
  if (n < 0 || n >= RINSHAN_TILES) throw new Error(`嶺上牌は 4枚です: ${n}`)
  const stack = stepRight(breakStack(bp), Math.floor(n / 2))
  return { ...stack, level: n % 2 === 0 ? 'top' : 'bottom' }
}

/**
 * 海底牌（最後にツモれる 1枚）の位置。
 * 生牌の列は割れ目から左へ一周し、王牌の反対の端で終わる。
 * カンをすると山の最後の 1枚が王牌へ移るので、海底はそのぶん手前へずれる。
 */
export function haiteiPos(bp: BreakPoint, kans = 0): TilePos {
  if (kans < 0 || kans > MAX_KANS) throw new Error(`カンは 0〜${MAX_KANS} 回です: ${kans}`)
  // 王牌の端（開門位置から右へ6幢目）のさらに右隣が、生牌の最後の幢。
  const stack = stepRight(breakStack(bp), DEAD_WALL_STACKS + Math.floor(kans / 2))
  // 幢は上段から取るので、最後に残るのは下段。1枚ずつ逆順にずれる。
  return { ...stack, level: kans % 2 === 0 ? 'bottom' : 'top' }
}

// --- 残り枚数 ---------------------------------------------------------------

/**
 * あと何回ツモれるか。
 * 開局時は 70回。ツモ（＝生牌を1枚取る）で1減り、カンでも
 * 「嶺上牌を取ったぶん山の最後の1枚が王牌へ移る」ので1減る。
 */
export function drawsLeft(drawn: number, kans = 0): number {
  return Math.max(0, TOTAL_DRAWS - drawn - kans)
}

/** その局のツモの総回数。カンの回数だけ減る。 */
export function totalDraws(kans = 0): number {
  return TOTAL_DRAWS - kans
}

/** 卓上に残って見えている山の枚数（王牌14枚を含む）。 */
export function wallTilesLeft(drawn: number, kans = 0): number {
  return drawsLeft(drawn, kans) + DEAD_WALL_TILES
}
