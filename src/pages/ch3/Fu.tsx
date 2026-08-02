import { Fragment, useState, type ReactNode } from 'react'
import { Tile } from '../../components/Tile'
import { Drill, useDrill } from '../../components/Drill'
import {
  Callout,
  Card,
  Choice,
  Choices,
  Gap,
  Heading,
  Lead,
  Sunk,
  Table,
  TileRow,
  numCell,
} from '../../components/ui'
import { isMenzen } from '../../core/hand'
import type { CalledMeld, Decomposition, Group, WinContext } from '../../core/hand'
import { evaluateHand } from '../../core/score'
import type { HandResult } from '../../core/score'
import { parseTiles } from '../../core/tile'
import type { Tile as TileType } from '../../core/tile'
import styles from './Fu.module.css'

/**
 * 3.2 符計算
 *
 * 符は「20符から始めて足していく」だけの作業なので、
 * ドリルも和了形をひとつ出して、内訳を1項目ずつ積み上げさせる形にする。
 * 正解データは `evaluateHand()` の `result.fu.items` をそのまま使う。
 */

const WIND_NAMES = ['', '東', '南', '西', '北']

// ---------------------------------------------------------------- 出題データ

/** 副露を短く書くための小道具 */
function chi(notation: string): CalledMeld {
  return { kind: 'shuntsu', tiles: parseTiles(notation), open: true }
}
function pon(tile: TileType): CalledMeld {
  return { kind: 'koutsu', tiles: [tile, tile, tile], open: true }
}
function minkan(tile: TileType): CalledMeld {
  return { kind: 'kantsu', tiles: [tile, tile, tile, tile], open: true }
}
function ankan(tile: TileType): CalledMeld {
  return { kind: 'kantsu', tiles: [tile, tile, tile, tile], open: false }
}

interface ScenarioInput {
  concealed: string
  called?: CalledMeld[]
  winningTile: TileType
  tsumo?: boolean
  /** 省略時は南家（子）。1=東 2=南 3=西 4=北 */
  seatWind?: number
  /** 省略時は東場 */
  roundWind?: number
  riichi?: boolean
}

function ctxOf(input: ScenarioInput): WinContext {
  return {
    concealed: parseTiles(input.concealed),
    called: input.called ?? [],
    winningTile: input.winningTile,
    tsumo: input.tsumo ?? false,
    seatWind: input.seatWind ?? 2,
    roundWind: input.roundWind ?? 1,
    riichi: input.riichi,
  }
}

interface Scenario {
  ctx: WinContext
  /** この形で覚えてほしい一点。答え合わせの最後に出す */
  point: ReactNode
}

/**
 * 符の値が散らばるように形を用意しておく。
 * ランダムに手を作ると両面待ちの30符・40符ばかりになって練習にならない。
 */
const FU_SCENARIOS: Scenario[] = [
  {
    // 20符：平和ツモ
    ctx: ctxOf({ concealed: '23m55m456p678p234s', winningTile: '4m', tsumo: true }),
    point: (
      <>
        平和の形をツモで和了ると、本来つくはずのツモ2符を付けずに<b>20符固定</b>にする。
        22符を切り上げて30符…とやってしまうのが最頻出の間違い。20符になるのはこの形だけ。
      </>
    ),
  },
  {
    // 25符：七対子
    ctx: ctxOf({ concealed: '114477m225599s3z', winningTile: '3z', riichi: true }),
    point: (
      <>
        七対子は内訳を数えない。単騎待ちの2符も付けず<b>25符固定</b>。
        10符単位に切り上げないただ一つの符でもある。
      </>
    ),
  },
  {
    // 30符：鳴いた手で符が20符しか付かない＝喰い平和
    ctx: ctxOf({ concealed: '234m88m23s678s', called: [chi('456p')], winningTile: '4s' }),
    point: (
      <>
        鳴いた手で全部順子・雀頭が役牌でない・両面待ち、だと副底の20符しか付かない。
        これでは平和ツモと同じ20符になってしまうので、<b>30符として扱う</b>（喰い平和）。
      </>
    ),
  },
  {
    // 30符：明刻4符＋嵌張2符＝26符 → 切り上げ30符
    ctx: ctxOf({ concealed: '234m678p46s99s', called: [pon('5z')], winningTile: '5s' }),
    point: (
      <>
        ポンした白は<b>明刻の么九牌で4符</b>、<Tile tile="4s" size={20} />
        <Tile tile="6s" size={20} /> の間を埋める嵌張待ちが2符。
        合わせて26符だが、点数計算に使うのは切り上げた30符。
      </>
    ),
  },
  {
    // 30符：門前ツモ＋么九牌の暗刻。ちょうど30符
    ctx: ctxOf({ concealed: '999m234p678p45s33s', winningTile: '6s', tsumo: true }),
    point: (
      <>
        <b>么九牌の暗刻は8符</b>。中張牌の暗刻（4符）の倍だと覚える。
        ツモの2符と合わせてちょうど30符で、切り上げは起きない。
      </>
    ),
  },
  {
    // 40符：門前ロン10符＋中張牌の暗刻4符＝34符 → 切り上げ40符
    ctx: ctxOf({
      concealed: '333m345p45s678s22z',
      winningTile: '6s',
      seatWind: 3,
      riichi: true,
    }),
    point: (
      <>
        <b>門前でロンすると10符</b>。これが40符の手のほとんどの正体で、
        鳴いた手には付かない。南は西家から見て場風でも自風でもないので、雀頭は0符。
      </>
    ),
  },
  {
    // 40符：ロンで完成した刻子は明刻。双碰待ちは0符
    ctx: ctxOf({ concealed: '234m22m456p678p77s', winningTile: '7s', riichi: true }),
    point: (
      <>
        <b>ロンで完成した刻子は明刻として数える</b>。他人の牌をもらった以上、
        自分で3枚そろえたことにはならない。ここは4符ではなく2符。双碰待ちに2符は付かない。
      </>
    ),
  },
  {
    // 40符：明槓の么九牌16符＋辺張2符＝38符 → 切り上げ40符
    ctx: ctxOf({ concealed: '99m123p12s789s', called: [minkan('1m')], winningTile: '3s' }),
    point: (
      <>
        明刻の中張牌2符を、槓子で4倍して8符、么九牌でさらに2倍して
        <b>明槓の么九牌は16符</b>。鳴いた槓なので門前ロンの10符は付かない。
        <Tile tile="1s" size={20} />
        <Tile tile="2s" size={20} /> で3索を待つのは辺張なので2符。
      </>
    ),
  },
  {
    // 50符：么九牌の暗刻ふたつ＋門前ロン
    ctx: ctxOf({ concealed: '11122m23445p999s', winningTile: '6p', riichi: true }),
    point: (
      <>
        20 ＋ 門前ロン10 ＋ 8 ＋ 8 で46符。切り上げて50符。
        <b>么九牌の暗刻がふたつ乗ると一気に50符</b>まで届く。
      </>
    ),
  },
  {
    // 70符：字牌の暗槓は最大の32符
    ctx: ctxOf({ concealed: '234m567p23s99s', called: [ankan('5z')], winningTile: '4s' }),
    point: (
      <>
        <b>暗槓の么九牌が32符</b>で、面子ひとつの符としては最大。字牌は么九牌に入る。
        暗槓は鳴きではないので門前は崩れず、門前ロンの10符もそのまま付く。
      </>
    ),
  },
]

// ---------------------------------------------------------------- 内訳の行

/** `items` のうち面子1つ分を表す行の label */
const MELD_ITEM = /^(順子$|[明暗][刻槓]（)/

interface Row {
  key: string
  title: string
  /** その行が何を見ているかの補足。答えそのものは書かない */
  hint?: string
  tiles?: TileType[]
  /** tiles の中で和了牌がどれか */
  winningIndex?: number
  badge?: string
  options: number[]
  answer: number
}

const MELD_OPTIONS = [0, 2, 4, 8, 16, 32]
const FINAL_OPTIONS = [20, 25, 30, 40, 50, 60, 70]

function meldBadge(group: Group): string {
  if (!group.called) return '手の内'
  if (!group.open) return '暗槓'
  return group.kind === 'kantsu' ? '明槓' : '鳴いた面子'
}

function winningIndexOf(group: Group, ctx: WinContext): number | undefined {
  if (!group.hasWinningTile) return undefined
  const i = group.tiles.indexOf(ctx.winningTile)
  return i < 0 ? undefined : i
}

/**
 * 符の内訳を1行ずつの設問に変える。
 * 平和ツモのように `items` に面子が並ばない形でも、行は手の形から作って
 * 答えを0符にする（＝ツモの2符が消えていることを行の答えとして体験させる）。
 */
function buildRows(ctx: WinContext, result: HandResult): Row[] {
  const decomp = result.decomposition as Decomposition
  const items = result.fu?.items ?? []
  // 七対子は内訳を数えないので、最後の「何符か」だけを聞く
  if (decomp.form !== 'standard') return []

  const meldItems = items.filter((i) => MELD_ITEM.test(i.label))
  const pairItem = items.find((i) => i.label.startsWith('雀頭'))
  const waitItem = items.find((i) => i.label.endsWith('待ち'))
  const menzen = isMenzen(ctx)

  const rows: Row[] = [
    {
      key: 'win',
      title: 'ツモか、門前のロンか',
      hint: ctx.tsumo ? 'ツモ和了' : menzen ? '鳴いていない手でのロン' : '鳴いた手でのロン',
      options: [0, 2, 10],
      answer: items.find((i) => i.label === '門前ロン')?.fu ?? items.find((i) => i.label === 'ツモ')?.fu ?? 0,
    },
  ]

  decomp.melds.forEach((group, i) => {
    rows.push({
      key: `meld${i}`,
      title: `面子 ${i + 1}`,
      badge: meldBadge(group),
      tiles: group.tiles,
      winningIndex: winningIndexOf(group, ctx),
      options: MELD_OPTIONS,
      answer: meldItems[i]?.fu ?? 0,
    })
  })

  if (decomp.pair) {
    rows.push({
      key: 'pair',
      title: '雀頭',
      hint: `場風は${WIND_NAMES[ctx.roundWind]}、自風は${WIND_NAMES[ctx.seatWind]}`,
      tiles: decomp.pair.tiles,
      winningIndex: winningIndexOf(decomp.pair, ctx),
      // 連風牌を4符とする流儀もあるので、選択肢には4符も置いておく
      options: [0, 2, 4],
      answer: pairItem?.fu ?? 0,
    })
  }

  const winningGroup = decomp.groups[decomp.winningGroupIndex]
  rows.push({
    key: 'wait',
    title: '待ちの形',
    hint: '和了牌がこの面子のどこに入ったかで決まる',
    tiles: winningGroup?.tiles,
    winningIndex: winningGroup ? winningIndexOf(winningGroup, ctx) : undefined,
    options: [0, 2],
    answer: waitItem?.fu ?? 0,
  })

  return rows
}

// ---------------------------------------------------------------- 出題

let lastIndex = -1

function pickScenario(): Scenario {
  if (FU_SCENARIOS.length < 2) return FU_SCENARIOS[0]
  let i = lastIndex
  while (i === lastIndex) i = Math.floor(Math.random() * FU_SCENARIOS.length)
  lastIndex = i
  return FU_SCENARIOS[i]
}

interface Question {
  ctx: WinContext
  result: HandResult
  rows: Row[]
  finalAnswer: number
  finalOptions: number[]
  point: ReactNode
}

function makeQuestion(): Question {
  const scenario = pickScenario()
  const result = evaluateHand(scenario.ctx)
  const finalAnswer = result.fu?.fu ?? 0
  const finalOptions = FINAL_OPTIONS.includes(finalAnswer)
    ? FINAL_OPTIONS
    : [...FINAL_OPTIONS, finalAnswer].sort((a, b) => a - b)
  return {
    ctx: scenario.ctx,
    result,
    rows: buildRows(scenario.ctx, result),
    finalAnswer,
    finalOptions,
    point: scenario.point,
  }
}

// ---------------------------------------------------------------- 表示部品

function fuLabel(fu: number): string {
  return fu === 0 ? '0符' : `+${fu}符`
}

/** 牌の下に添える注記。符が変わるので、和了牌と鳴きの区別は必ず見せる */
function captionFor(group: Group, ctx: WinContext, index: number): string | undefined {
  if (winningIndexOf(group, ctx) === index) return '和了牌'
  if (index !== 0 || !group.called) return undefined
  return group.open ? '鳴き' : '暗槓'
}

/** 和了形を面子ごとに区切って並べる */
function HandView({ ctx, decomp, size = 34 }: { ctx: WinContext; decomp: Decomposition; size?: number }) {
  return (
    <TileRow>
      {decomp.groups.map((group, gi) => (
        <Fragment key={gi}>
          {gi > 0 && <Gap />}
          {group.tiles.map((tile, ti) => (
            <Tile key={ti} tile={tile} size={size} caption={captionFor(group, ctx, ti)} />
          ))}
        </Fragment>
      ))}
    </TileRow>
  )
}

function Situation({ ctx }: { ctx: WinContext }) {
  const chips = [
    `${WIND_NAMES[ctx.roundWind]}場`,
    `自風 ${WIND_NAMES[ctx.seatWind]}${ctx.seatWind === 1 ? '（親）' : '（子）'}`,
    ctx.tsumo ? 'ツモ' : 'ロン',
    isMenzen(ctx) ? '門前' : '鳴きあり',
  ]
  if (ctx.riichi) chips.push('立直')
  return (
    <div className={styles.chips}>
      {chips.map((c) => (
        <span key={c} className={styles.chip}>
          {c}
        </span>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- ページ

export function Fu() {
  const drill = useDrill(makeQuestion)
  const { question, result } = drill
  const judged = result !== null

  const [picks, setPicks] = useState<Record<string, number>>({})
  const [finalPick, setFinalPick] = useState<number | null>(null)
  const [shown, setShown] = useState(question)
  if (shown !== question) {
    setShown(question)
    setPicks({})
    setFinalPick(null)
  }

  const { rows, finalAnswer, finalOptions, ctx } = question
  const hand = question.result
  const decomp = hand.decomposition as Decomposition
  const items = hand.fu?.items ?? []

  const answered = rows.every((r) => picks[r.key] !== undefined)
  const running = 20 + rows.reduce((sum, r) => sum + (picks[r.key] ?? 0), 0)

  const check = () => {
    const rowMisses = rows.filter((r) => picks[r.key] !== r.answer)
    const finalOk = finalPick === finalAnswer
    drill.judge(
      rowMisses.length === 0 && finalOk,
      <>
        <p>
          正しい内訳は <b>{hand.fu?.raw}符</b>、切り上げて{' '}
          <b className={styles.big}>{finalAnswer}符</b>。
        </p>

        <Table>
          <thead>
            <tr>
              <th>内訳</th>
              <th>牌</th>
              <th className={numCell}>符</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={i}>
                <td>{item.label}</td>
                <td>
                  {item.tiles ? (
                    <span className={styles.tinyTiles}>
                      {item.tiles.map((t, ti) => (
                        <Tile key={ti} tile={t} size={18} />
                      ))}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className={numCell}>{item.fu}</td>
              </tr>
            ))}
            <tr>
              <th colSpan={2}>合計</th>
              <th className={numCell}>{hand.fu?.raw}</th>
            </tr>
            <tr>
              <th colSpan={2}>10符単位に切り上げ</th>
              <th className={numCell}>{finalAnswer}</th>
            </tr>
          </tbody>
        </Table>

        {rowMisses.length > 0 && (
          <div className={styles.misses}>
            <b>ずれていたところ</b>
            <ul>
              {rowMisses.map((r) => (
                <li key={r.key}>
                  {r.title}：あなたは{fuLabel(picks[r.key] ?? 0)}、正しくは{fuLabel(r.answer)}
                </li>
              ))}
            </ul>
          </div>
        )}
        {!finalOk && (
          <p className={styles.misses}>
            最後の符：あなたは{finalPick}符、正しくは{finalAnswer}符。
          </p>
        )}

        <p>{question.point}</p>
      </>,
    )
  }

  return (
    <>
      <Card>
        <Heading no="3.2">符計算</Heading>
        <Lead>20符から始めて、足せるものを足し、最後に10符単位へ切り上げる。それだけです。</Lead>

        <p>
          符は「この手がどれだけ作りにくい形だったか」への加点です。
          ネット麻雀では表示されるだけの数字ですが、手積みでは自分で足していきます。
          順番は決まっていて、<b>副底 → ツモ・門前ロン → 面子 → 雀頭 → 待ち → 切り上げ</b>。
          この順になぞれば数え落としが起きません。
        </p>

        <h3 className={styles.h3}>1. 副底（ふてい）の20符から始める</h3>
        <p>
          どんな和了でも必ず20符が付きます。ここが出発点です。
          そして<b>順子は何枚あっても0符</b>。符が動くのは刻子・槓子と、雀頭と、待ちの形だけです。
        </p>

        <h3 className={styles.h3}>2. 和了の仕方で足す</h3>
        <Table>
          <thead>
            <tr>
              <th>条件</th>
              <th className={numCell}>符</th>
              <th>補足</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>門前でロン</td>
              <td className={numCell}>+10</td>
              <td>鳴いた手には付かない。40符の手の正体はたいていこれ</td>
            </tr>
            <tr>
              <td>ツモ</td>
              <td className={numCell}>+2</td>
              <td>鳴いていても付く。ただし平和ツモだけは例外</td>
            </tr>
            <tr>
              <td>鳴いた手でロン</td>
              <td className={numCell}>+0</td>
              <td>何も足さない</td>
            </tr>
          </tbody>
        </Table>

        <h3 className={styles.h3}>3. 面子の符</h3>
        <p>
          明刻の中張牌2符を基準に、<b>暗（自分でそろえた）は明（鳴いた）の2倍</b>、
          <b>么九牌（1・9・字牌）は中張牌の2倍</b>、<b>槓子は刻子の4倍</b>。
          この掛け算だけで表が再現できるので、丸暗記しなくて済みます。
        </p>
        <Table>
          <thead>
            <tr>
              <th>面子</th>
              <th className={numCell}>中張牌（2〜8）</th>
              <th className={numCell}>么九牌（1・9・字牌）</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>順子</td>
              <td className={numCell}>0</td>
              <td className={numCell}>0</td>
            </tr>
            <tr>
              <td>明刻（ポン・ロンで完成した刻子）</td>
              <td className={numCell}>2</td>
              <td className={numCell}>4</td>
            </tr>
            <tr>
              <td>暗刻</td>
              <td className={numCell}>4</td>
              <td className={numCell}>8</td>
            </tr>
            <tr>
              <td>明槓</td>
              <td className={numCell}>8</td>
              <td className={numCell}>16</td>
            </tr>
            <tr>
              <td>暗槓</td>
              <td className={numCell}>16</td>
              <td className={numCell}>32</td>
            </tr>
          </tbody>
        </Table>

        <Callout kind="warn">
          <p>
            <b>ロンで完成した刻子は暗刻ではなく明刻</b>です。
            双碰待ちのロンで <Tile tile="7s" size={22} />
            <Tile tile="7s" size={22} />
            <Tile tile="7s" size={22} /> が出来ても4符ではなく2符。
            手の中に3枚そろっていたのは2枚までで、最後の1枚は他人からもらったからです。
            自分でツモった場合は暗刻のままなので、同じ形でも符が変わります。
          </p>
        </Callout>

        <h3 className={styles.h3}>4. 雀頭の符</h3>
        <p>
          <b>役牌の雀頭だけ2符</b>。三元牌（白發中）と、場風・自風の風牌がこれにあたります。
          場風でも自風でもない風牌（客風）は0符です。
        </p>

        <Callout kind="local">
          <p>
            場風かつ自風になっている風牌（東場の東家の <Tile tile="1z" size={22} /> など＝連風牌）の雀頭を
            4符とする流儀があります。このサイトでは<b>2符</b>で統一します。
          </p>
        </Callout>

        <h3 className={styles.h3}>5. 待ちの形の符</h3>
        <p>
          「その1枚しか受けられなかった待ち」に2符が付きます。逆に言えば、
          <b>受け入れが2種類ある両面と、2つの当たり牌がある双碰は0符</b>です。
        </p>
        <Table>
          <thead>
            <tr>
              <th>待ち</th>
              <th className={numCell}>符</th>
              <th>形</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>嵌張（かんちゃん）</td>
              <td className={numCell}>+2</td>
              <td>
                <span className={styles.tinyTiles}>
                  <Tile tile="4s" size={22} />
                  <Tile tile="6s" size={22} />
                </span>
                で <Tile tile="5s" size={22} /> 待ち
              </td>
            </tr>
            <tr>
              <td>辺張（ぺんちゃん）</td>
              <td className={numCell}>+2</td>
              <td>
                <span className={styles.tinyTiles}>
                  <Tile tile="1s" size={22} />
                  <Tile tile="2s" size={22} />
                </span>
                で <Tile tile="3s" size={22} /> 待ち
              </td>
            </tr>
            <tr>
              <td>単騎</td>
              <td className={numCell}>+2</td>
              <td>雀頭を1枚で待つ</td>
            </tr>
            <tr>
              <td>両面</td>
              <td className={numCell}>0</td>
              <td>
                <span className={styles.tinyTiles}>
                  <Tile tile="4s" size={22} />
                  <Tile tile="5s" size={22} />
                </span>
                で <Tile tile="3s" size={22} />
                <Tile tile="6s" size={22} /> 待ち
              </td>
            </tr>
            <tr>
              <td>双碰（しゃんぽん）</td>
              <td className={numCell}>0</td>
              <td>対子2つのどちらかで和了る</td>
            </tr>
          </tbody>
        </Table>
        <p>
          同じ牌姿でも待ちの読み方が2通りあることがあります。手の内が{' '}
          <span className={styles.tinyTiles}>
            <Tile tile="1s" size={22} />
            <Tile tile="2s" size={22} />
            <Tile tile="3s" size={22} />
            <Tile tile="4s" size={22} />
            <Tile tile="5s" size={22} />
          </span>{' '}
          で <Tile tile="3s" size={22} /> を和了ったとき、
          <span className={styles.tinyTiles}>
            <Tile tile="1s" size={22} />
            <Tile tile="2s" size={22} />
          </span>{' '}
          の辺張とも、
          <span className={styles.tinyTiles}>
            <Tile tile="4s" size={22} />
            <Tile tile="5s" size={22} />
          </span>{' '}
          の両面とも読めます。
        </p>
        <Callout>
          <p>
            こういうときに採るのは<b>符が高いほうではなく、点数が高いほうの読み方</b>です。
            上の例で辺張と読むと2符増えて40符になりますが、平和が消えて立直のみの1飜。
            両面と読めば30符でも立直・平和の2飜になり、こちらのほうが高くなります
            （立直のみ40符1飜＝1300点、立直平和30符2飜＝2000点）。
            <b>符を上げるより飜を上げるほうが効く</b>のは、点数が符×2の飜乗で伸びるからです。
          </p>
        </Callout>

        <h3 className={styles.h3}>6. 最後に10符単位へ切り上げる</h3>
        <p>
          足し終わったら10符単位に切り上げます。<b>22符は30符、26符も30符、34符は40符</b>。
          切り上げるのは全部足したあと1回だけで、途中では切り上げません。
        </p>

        <h3 className={styles.h3}>数えない形（特例）</h3>
        <Table>
          <thead>
            <tr>
              <th>形</th>
              <th className={numCell}>符</th>
              <th>理由</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>平和ツモ</td>
              <td className={numCell}>20</td>
              <td>ツモの2符を付けない。20符になるのはこの形だけ</td>
            </tr>
            <tr>
              <td>七対子</td>
              <td className={numCell}>25</td>
              <td>内訳を数えない。切り上げもしない唯一の符</td>
            </tr>
            <tr>
              <td>喰い平和</td>
              <td className={numCell}>30</td>
              <td>鳴いた手で20符しか付かないとき、20符では安すぎるので30符にする</td>
            </tr>
          </tbody>
        </Table>

        <h3 className={styles.h3}>実戦での落としどころ</h3>
        <p>
          こうして並べると多く見えますが、実際に卓上で出てくるのは<b>30符か40符</b>がほとんどです。
          「鳴いた手・平和のロン → 30符」「門前ロン → 40符」を基準に置いて、
          <b>么九牌の暗刻（8符）や槓子が入ったときだけ数え直す</b>のが速い進め方になります。
        </p>
        <Callout>
          <p>
            <b>4飜以上あるなら符を数えなくてよい</b>こともよくあります。
            5飜あれば満貫で符は無関係、4飜でも40符あれば満貫に届きます。
            先に飜を数えてから符に入ると、無駄な計算をせずに済みます。
          </p>
        </Callout>
      </Card>

      <Card>
        <Drill
          title="符を積み上げる"
          instruction={
            rows.length === 0 ? (
              <>この手の符は何符？　内訳を数えない特例がないか考える。</>
            ) : (
              <>
                副底の20符から始めて、<strong>各行に足す符を選ぶ</strong>。
                足すものがなければ0符。最後に切り上げた符まで答える。
              </>
            )
          }
          state={drill}
          onCheck={check}
          canCheck={answered && finalPick !== null}
        >
          <Situation ctx={ctx} />
          <div className={styles.handWrap}>
            <HandView ctx={ctx} decomp={decomp} />
          </div>

          {rows.length > 0 && (
            <>
              <div className={styles.rows}>
                <div className={[styles.row, styles.rowFixed].join(' ')}>
                  <div className={styles.rowHead}>
                    <span className={styles.rowTitle}>副底</span>
                    <span className={styles.rowHint}>どんな和了でも必ず付く</span>
                  </div>
                  <span className={styles.fixedValue}>20符</span>
                </div>

                {rows.map((row) => (
                  <div key={row.key} className={styles.row}>
                    <div className={styles.rowHead}>
                      <span className={styles.rowTitle}>
                        {row.title}
                        {row.badge && <span className={styles.badge}>{row.badge}</span>}
                      </span>
                      {row.hint && <span className={styles.rowHint}>{row.hint}</span>}
                      {row.tiles && (
                        <TileRow>
                          {row.tiles.map((t, ti) => (
                            <Tile
                              key={ti}
                              tile={t}
                              size={30}
                              caption={row.winningIndex === ti ? '和了牌' : undefined}
                            />
                          ))}
                        </TileRow>
                      )}
                    </div>
                    <Choices>
                      {row.options.map((fu) => (
                        <Choice
                          key={fu}
                          state={
                            judged
                              ? fu === row.answer
                                ? 'correct'
                                : picks[row.key] === fu
                                  ? 'wrong'
                                  : 'idle'
                              : picks[row.key] === fu
                                ? 'picked'
                                : 'idle'
                          }
                          disabled={judged}
                          onClick={() => setPicks((prev) => ({ ...prev, [row.key]: fu }))}
                        >
                          {fuLabel(fu)}
                        </Choice>
                      ))}
                    </Choices>
                  </div>
                ))}
              </div>

              <Sunk className={styles.total}>
                <span className={styles.totalLabel}>ここまでの合計</span>
                <span className={styles.totalValue}>
                  20
                  {rows.map((r) => (
                    <span key={r.key}>
                      {' + '}
                      {picks[r.key] === undefined ? '?' : picks[r.key]}
                    </span>
                  ))}
                  {answered ? ` = ${running}符` : ''}
                </span>
              </Sunk>
            </>
          )}

          <div className={styles.finalBlock}>
            <span className={styles.rowTitle}>
              {rows.length === 0 ? 'この手の符は？' : '10符単位に切り上げると？'}
            </span>
            <Choices>
              {finalOptions.map((fu) => (
                <Choice
                  key={fu}
                  state={
                    judged
                      ? fu === finalAnswer
                        ? 'correct'
                        : finalPick === fu
                          ? 'wrong'
                          : 'idle'
                      : finalPick === fu
                        ? 'picked'
                        : 'idle'
                  }
                  disabled={judged}
                  onClick={() => setFinalPick(fu)}
                >
                  {fu}符
                </Choice>
              ))}
            </Choices>
          </div>
        </Drill>
      </Card>
    </>
  )
}
