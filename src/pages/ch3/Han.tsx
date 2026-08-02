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
  Table,
  TileRow,
  numCell,
} from '../../components/ui'
import { isMenzen } from '../../core/hand'
import type { CalledMeld, Decomposition, Group, WinContext } from '../../core/hand'
import { evaluateHand } from '../../core/score'
import type { HandResult } from '../../core/score'
import { nextTile, parseTiles } from '../../core/tile'
import type { Tile as TileType } from '../../core/tile'
import styles from './Han.module.css'

/**
 * 3.1 飜数計算
 *
 * 符と違って飜は「見落とし」と「思い込み」で外す。
 * なので出題では、その手に無い役も選択肢に混ぜて、両方を練習させる。
 * 正解データは `result.yaku`、ドラは役に入らないので `result.dora` から別に足す。
 */

const WIND_NAMES = ['', '東', '南', '西', '北']

/** 役が一つもないときの答え。選択肢にも常に出す */
const NO_YAKU = '役なし（和了れない）'

// ---------------------------------------------------------------- 出題データ

function chi(notation: string): CalledMeld {
  return { kind: 'shuntsu', tiles: parseTiles(notation), open: true }
}
function pon(tile: TileType): CalledMeld {
  return { kind: 'koutsu', tiles: [tile, tile, tile], open: true }
}

interface ScenarioInput {
  concealed: string
  called?: CalledMeld[]
  winningTile: TileType
  tsumo?: boolean
  seatWind?: number
  roundWind?: number
  riichi?: boolean
  ippatsu?: boolean
  doraIndicators?: TileType[]
  uraIndicators?: TileType[]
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
    ippatsu: input.ippatsu,
    doraIndicators: input.doraIndicators,
    uraIndicators: input.uraIndicators,
  }
}

interface Scenario {
  ctx: WinContext
  /** 選択肢に混ぜる「成立していない役」。迷いやすいものを選ぶ */
  lures: string[]
  /** 迷い役を選んだときに出す、成立しない理由 */
  why: Record<string, string>
  /** この形の要点 */
  point: ReactNode
}

const DORA_IS_NOT_YAKU =
  'ドラは役ではない。役が別に1つ以上あって初めて飜として数えられる。'

const HAN_SCENARIOS: Scenario[] = [
  {
    // 門前の基本形。門前でしか付かない役が3つ同時に乗る
    ctx: ctxOf({
      concealed: '223344m567p55s78s',
      winningTile: '6s',
      tsumo: true,
      riichi: true,
      doraIndicators: ['1m'],
    }),
    lures: ['三色同順', '二盃口', '一気通貫', '混全帯幺九'],
    why: {
      三色同順: '萬子の234はあるが、筒子と索子に234が揃っていない。3色そろって初めて成立する。',
      二盃口: '同じ並びの順子2組が「2セット」必要。ここは234mの1セットだけなので一盃口どまり。',
      一気通貫: '同じ色で123・456・789の3つが要る。',
      混全帯幺九: 'すべての面子と雀頭に么九牌が要る。この手は2〜8だけでできている。',
    },
    point: (
      <>
        <b>立直・門前清自摸和・平和・一盃口はすべて門前限定</b>。
        1回でも鳴くとこの4つが同時に消えるので、鳴くかどうかは飜数への影響で判断する。
      </>
    ),
  },
  {
    // 鳴いて食い下がった三色。門前限定役が消えていることに気づけるか
    ctx: ctxOf({
      concealed: '23488m23467s',
      called: [chi('234p')],
      winningTile: '8s',
      tsumo: true,
      doraIndicators: ['1s'],
    }),
    lures: ['門前清自摸和', '平和', '一盃口', '対々和'],
    why: {
      門前清自摸和: 'チーしているので門前ではない。ツモっても付かない。',
      平和: '門前限定の役。鳴いた時点で形がどれだけ綺麗でも成立しない。',
      一盃口: '門前限定で、さらに同じ並びの順子2組が必要。',
      対々和: '刻子4つの手。この手は順子ばかりで刻子が1つもない。',
    },
    point: (
      <>
        三色同順は<b>鳴くと2飜から1飜に下がる（食い下がり）</b>。消えるわけではないので数え忘れに注意。
        一方で門前清自摸和・平和は鳴いた時点で消える。
      </>
    ),
  },
  {
    // 鳴いた混一色。一気通貫が同居していて見落としやすい
    ctx: ctxOf({
      concealed: '12345678s55z',
      called: [pon('7z')],
      winningTile: '9s',
      doraIndicators: ['4s'],
    }),
    lures: ['清一色', '混老頭', '混全帯幺九', '対々和'],
    why: {
      清一色: '中を鳴いている＝字牌が入っているので、清一色ではなく混一色まで。',
      混老頭: '么九牌だけで作る役。456sのような順子があると成立しない。',
      混全帯幺九: '456sに么九牌が入っていないので、全部の面子という条件を満たさない。',
      対々和: '順子が3つある。刻子は中の1つだけ。',
    },
    point: (
      <>
        混一色は鳴くと3飜から2飜へ。ここでは<b>123s・456s・789sで一気通貫も同時に成立</b>している。
        染め手は面子の並びが目に入りにくく、一通や三色の見落としが起きやすい。
      </>
    ),
  },
  {
    // 役なし。ドラだけでは和了れないことを体で覚える
    ctx: ctxOf({
      concealed: '23467m567s99s',
      called: [chi('406p')],
      winningTile: '8m',
      doraIndicators: ['8s'],
    }),
    lures: ['ドラ', '断幺九', '平和', '三色同順'],
    why: {
      ドラ: DORA_IS_NOT_YAKU,
      断幺九: '9索が入っているので成立しない。么九牌が1枚でもあれば消える。',
      平和: '門前限定。チーしている時点で付かない。',
      三色同順: '3色に同じ並びの順子が必要。',
    },
    point: (
      <>
        赤5筒とドラ2枚で3飜あるように見えますが、<b>役が0なので和了れません</b>。
        手積みでは誰も止めてくれないので、倒してからチョンボになります。
        鳴くときは「この手は最終的に何の役で和了るのか」を先に決めておくこと。
      </>
    ),
  },
  {
    // 七対子。複合しない役を覚える題材
    ctx: ctxOf({
      concealed: '1199m1199p1199s1z',
      winningTile: '1z',
      riichi: true,
      doraIndicators: ['9m'],
    }),
    lures: ['対々和', '清老頭', '混全帯幺九', '三暗刻'],
    why: {
      対々和: '4面子1雀頭で刻子4つの役。七対子は面子の形になっていないので複合しない。',
      清老頭: '1と9だけで作る役満。東（字牌）が入っているのでこちらは混老頭。',
      混全帯幺九: 'このサイトの流儀では混老頭とは複合させない（混老頭が上位）。',
      三暗刻: '暗刻が3つ必要。対子しかない。',
    },
    point: (
      <>
        七対子は<b>対々和・三暗刻とは複合しません</b>（面子の形になっていないため）。
        一方で混老頭・混一色・字一色とは複合します。この手は役だけで立直・七対子・混老頭の5飜。
      </>
    ),
  },
  {
    // 鳴いた対々和。三暗刻は「暗刻3つ」で明刻は数えない
    ctx: ctxOf({
      concealed: '111m555p99s22s',
      called: [pon('6z')],
      winningTile: '9s',
      tsumo: true,
      doraIndicators: ['1s'],
    }),
    lures: ['門前清自摸和', '四暗刻', '混老頭', '三色同刻'],
    why: {
      門前清自摸和: '發をポンしているので門前ではない。',
      四暗刻: '暗刻は111m・555p・999sの3つ。ポンした發は明刻なので数に入らない。',
      混老頭: '5筒と2索が么九牌ではない。',
      三色同刻: '3色で同じ数字の刻子が要る。',
    },
    point: (
      <>
        三暗刻の「暗刻」は<b>自分でそろえた刻子だけ</b>。ポンした刻子は入らないし、
        ロンで完成した刻子も明刻になるので入りません（ツモなら暗刻のまま）。
      </>
    ),
  },
  {
    // 純チャンとチャンタは複合しない
    ctx: ctxOf({
      concealed: '123789m123p12s99s',
      winningTile: '3s',
      doraIndicators: ['8p'],
    }),
    lures: ['混全帯幺九', '混老頭', '一気通貫', '一盃口'],
    why: {
      混全帯幺九: '字牌を含まない場合は上位の純全帯幺九になり、両方は数えない。',
      混老頭: '順子が入っているので成立しない（刻子と対子だけの役）。',
      一気通貫: '同じ色で123・456・789の3つが要る。萬子は123と789だけ。',
      一盃口: '門前ではあるが、同じ並びの順子が2組ない。',
    },
    point: (
      <>
        すべての面子と雀頭に1か9が入っていて字牌がない形が<b>純全帯幺九（門前3飜・鳴き2飜）</b>。
        字牌が混ざると混全帯幺九に落ちます。上位の役が立つときは下位を数えません。
      </>
    ),
  },
  {
    // ドラの数え方。表・赤・裏を分けて数える
    ctx: ctxOf({
      concealed: '23466m067p23s678s',
      winningTile: '4s',
      tsumo: true,
      riichi: true,
      ippatsu: true,
      doraIndicators: ['5m'],
      uraIndicators: ['1s'],
    }),
    lures: ['ドラ', '三色同順', '嶺上開花', '一盃口'],
    why: {
      ドラ: DORA_IS_NOT_YAKU,
      三色同順: '234は萬子と索子にあるが、筒子は567。',
      嶺上開花: 'カンした直後に引いた牌で和了ったときの役。カンしていない。',
      一盃口: '同じ並びの順子が2組必要。',
    },
    point: (
      <>
        ドラは<b>表・赤・裏を分けて数える</b>と間違えません。
        裏ドラは立直していたときだけ乗ります。ここまでで役5飜＋ドラ4飜の9飜、倍満です。
      </>
    ),
  },
]

// ---------------------------------------------------------------- 出題

let lastIndex = -1

function pickScenario(): Scenario {
  if (HAN_SCENARIOS.length < 2) return HAN_SCENARIOS[0]
  let i = lastIndex
  while (i === lastIndex) i = Math.floor(Math.random() * HAN_SCENARIOS.length)
  lastIndex = i
  return HAN_SCENARIOS[i]
}

function shuffle<T>(list: T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const DORA_OPTIONS = [0, 1, 2, 3, 4, 5]

interface Question {
  ctx: WinContext
  result: HandResult
  /** 選ばせる役名（正解＋迷い役＋役なし）をシャッフルしたもの */
  choices: string[]
  answers: string[]
  doraAnswer: number
  doraOptions: number[]
  why: Record<string, string>
  point: ReactNode
}

function makeQuestion(): Question {
  const scenario = pickScenario()
  const result = evaluateHand(scenario.ctx)
  const answers = result.noYaku ? [NO_YAKU] : result.yaku.map((y) => y.name)
  const lures = scenario.lures.filter((n) => !answers.includes(n))
  const doraAnswer = result.dora.total
  return {
    ctx: scenario.ctx,
    result,
    choices: shuffle([...answers.filter((n) => n !== NO_YAKU), ...lures, NO_YAKU]),
    answers,
    doraAnswer,
    doraOptions: DORA_OPTIONS.includes(doraAnswer)
      ? DORA_OPTIONS
      : [...DORA_OPTIONS, doraAnswer].sort((a, b) => a - b),
    why: scenario.why,
    point: scenario.point,
  }
}

// ---------------------------------------------------------------- 表示部品

function winningIndexOf(group: Group, ctx: WinContext): number | undefined {
  if (!group.hasWinningTile) return undefined
  const i = group.tiles.indexOf(ctx.winningTile)
  return i < 0 ? undefined : i
}

/** 牌の下に添える注記。和了牌と、鳴いてきた面子であることを示す */
function captionFor(group: Group, ctx: WinContext, index: number): string | undefined {
  if (winningIndexOf(group, ctx) === index) return '和了牌'
  if (index !== 0 || !group.called) return undefined
  return group.open ? '鳴き' : '暗槓'
}

function HandView({ ctx, decomp }: { ctx: WinContext; decomp: Decomposition }) {
  return (
    <TileRow>
      {decomp.groups.map((group, gi) => (
        <Fragment key={gi}>
          {gi > 0 && <Gap />}
          {group.tiles.map((tile, ti) => (
            <Tile key={ti} tile={tile} size={34} caption={captionFor(group, ctx, ti)} />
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
  if (ctx.ippatsu) chips.push('一発')

  return (
    <div className={styles.situation}>
      <div className={styles.chips}>
        {chips.map((c) => (
          <span key={c} className={styles.chip}>
            {c}
          </span>
        ))}
      </div>
      <div className={styles.indicators}>
        <div className={styles.indicator}>
          <span className={styles.indicatorLabel}>ドラ表示牌</span>
          <TileRow>
            {(ctx.doraIndicators ?? []).map((t, i) => (
              <Tile key={i} tile={t} size={28} />
            ))}
          </TileRow>
        </div>
        {ctx.uraIndicators && (
          <div className={styles.indicator}>
            <span className={styles.indicatorLabel}>裏ドラ表示牌</span>
            <TileRow>
              {ctx.uraIndicators.map((t, i) => (
                <Tile key={i} tile={t} size={28} />
              ))}
            </TileRow>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- ページ

export function Han() {
  const drill = useDrill(makeQuestion)
  const { question, result } = drill
  const judged = result !== null

  const [picked, setPicked] = useState<string[]>([])
  const [doraPick, setDoraPick] = useState<number | null>(null)
  const [totalInput, setTotalInput] = useState('')
  const [shown, setShown] = useState(question)
  if (shown !== question) {
    setShown(question)
    setPicked([])
    setDoraPick(null)
    setTotalInput('')
  }

  const { ctx, answers, doraAnswer, choices } = question
  const hand = question.result
  const decomp = hand.decomposition as Decomposition
  const dora = hand.dora
  // 役なしは和了れないので飜を合計する意味がなく、役満は飜数で数えない
  const asksTotal = !hand.noYaku && hand.yakumanMultiplier === 0
  const totalOk = !asksTotal || Number(totalInput) === hand.han

  const toggle = (name: string) => {
    if (judged) return
    setPicked((prev) => {
      if (prev.includes(name)) return prev.filter((n) => n !== name)
      // 「役なし」は他の役と両立しない
      if (name === NO_YAKU) return [NO_YAKU]
      return [...prev.filter((n) => n !== NO_YAKU), name]
    })
  }

  const check = () => {
    const missed = answers.filter((n) => !picked.includes(n))
    const wrong = picked.filter((n) => !answers.includes(n))
    const doraOk = doraPick === doraAnswer
    const doraLines: [string, number][] = [
      ['ドラ', dora.dora],
      ['赤ドラ', dora.red],
      ['裏ドラ', dora.ura],
    ]

    drill.judge(
      missed.length === 0 && wrong.length === 0 && doraOk && totalOk,
      <>
        {hand.noYaku ? (
          <p>
            <b>この手は役がありません。</b>ドラが何枚あっても和了れません。
          </p>
        ) : (
          <p>
            役 <b>{hand.yakuHan}飜</b> ＋ ドラ <b>{dora.total}飜</b> ＝ 合計{' '}
            <b className={styles.big}>{hand.han}飜</b>
            {hand.payment?.limitLabel ? `（${hand.payment.limitLabel}）` : ''}
          </p>
        )}

        {asksTotal && (
          <p className={totalOk ? styles.ok : styles.ng}>
            合計の回答：<b>{totalInput}飜</b>
            {totalOk ? ' — 正解' : ` — 正しくは ${hand.han}飜`}
          </p>
        )}

        <Table>
          <thead>
            <tr>
              <th>内訳</th>
              <th className={numCell}>飜</th>
              <th>あなたの回答</th>
            </tr>
          </thead>
          <tbody>
            {hand.yaku.map((y) => (
              <tr key={y.name}>
                <td>{y.name}</td>
                <td className={numCell}>{y.yakuman > 0 ? '役満' : y.han}</td>
                <td className={picked.includes(y.name) ? styles.ok : styles.ng}>
                  {picked.includes(y.name) ? '選べた' : '見落とし'}
                </td>
              </tr>
            ))}
            {hand.noYaku && (
              <tr>
                <td>{NO_YAKU}</td>
                <td className={numCell}>—</td>
                <td className={picked.includes(NO_YAKU) ? styles.ok : styles.ng}>
                  {picked.includes(NO_YAKU) ? '選べた' : '見落とし'}
                </td>
              </tr>
            )}
            {doraLines.map(([label, n]) => (
              <tr key={label}>
                <td className={styles.doraRow}>{label}</td>
                <td className={numCell}>{n}</td>
                <td>
                  {label === 'ドラ' && ctx.doraIndicators?.length ? (
                    <span className={styles.tinyTiles}>
                      表示牌 <Tile tile={ctx.doraIndicators[0]} size={18} /> の次 →{' '}
                      <Tile tile={nextTile(ctx.doraIndicators[0])} size={18} />
                    </span>
                  ) : label === '裏ドラ' && ctx.uraIndicators?.length ? (
                    <span className={styles.tinyTiles}>
                      表示牌 <Tile tile={ctx.uraIndicators[0]} size={18} /> の次 →{' '}
                      <Tile tile={nextTile(ctx.uraIndicators[0])} size={18} />
                    </span>
                  ) : (
                    ''
                  )}
                </td>
              </tr>
            ))}
            <tr>
              <th>ドラ合計</th>
              <th className={numCell}>{dora.total}</th>
              <th className={doraOk ? styles.ok : styles.ng}>
                {doraOk ? '正解' : `あなたは${doraPick}飜`}
              </th>
            </tr>
          </tbody>
        </Table>

        {missed.length > 0 && (
          <p className={styles.missBox}>
            <b>選び忘れ</b>：{missed.join('、')}
          </p>
        )}
        {wrong.length > 0 && (
          <div className={styles.missBox}>
            <b>成立していないのに選んだ役</b>
            <ul>
              {wrong.map((n) => (
                <li key={n}>
                  {n}：{question.why[n] ?? 'この手では条件を満たしていない。'}
                </li>
              ))}
            </ul>
          </div>
        )}

        <p>{question.point}</p>
      </>,
    )
  }

  return (
    <>
      <Card>
        <Heading no="3.1">飜数計算</Heading>
        <Lead>飜は符と違って足し忘れが直接失点になります。まず「役が要る」ところから。</Lead>

        <h3 className={styles.h3}>役が1つもなければ和了れない</h3>
        <p>
          ネット麻雀では和了れない手では和了ボタンが出ません。手積みでは誰も止めてくれないので、
          役のない手を倒すと<b>チョンボ</b>になります。特に鳴いた手は要注意で、
          「なんとなく鳴いて形は整ったが役がない」がいちばん多い事故です。
        </p>
        <Callout kind="warn">
          <p>
            <b>ドラは役ではありません。</b>ドラ3枚と赤1枚で4飜あっても、役が0なら和了れません。
            鳴く前に「最終的に何の役で和了るのか」を1つ決めてから声を出してください。
          </p>
        </Callout>

        <h3 className={styles.h3}>門前でしか付かない役</h3>
        <p>1回でも鳴くと、次の役はまとめて消えます。鳴きの判断はここを天秤にかけて決めます。</p>
        <Table>
          <thead>
            <tr>
              <th>役</th>
              <th className={numCell}>飜</th>
              <th>条件</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>立直</td>
              <td className={numCell}>1</td>
              <td>門前で聴牌して宣言する。裏ドラが乗るのもここだけ</td>
            </tr>
            <tr>
              <td>門前清自摸和（ツモ）</td>
              <td className={numCell}>1</td>
              <td>門前でツモ和了。鳴いているとツモっても付かない</td>
            </tr>
            <tr>
              <td>平和</td>
              <td className={numCell}>1</td>
              <td>4面子すべて順子・雀頭が役牌でない・両面待ち</td>
            </tr>
            <tr>
              <td>一盃口</td>
              <td className={numCell}>1</td>
              <td>同じ並びの順子が2組</td>
            </tr>
            <tr>
              <td>二盃口</td>
              <td className={numCell}>3</td>
              <td>一盃口が2セット。七対子とは複合しない</td>
            </tr>
            <tr>
              <td>七対子</td>
              <td className={numCell}>2</td>
              <td>対子7つ。同じ牌4枚を2組とは数えない</td>
            </tr>
          </tbody>
        </Table>

        <h3 className={styles.h3}>鳴くと1飜下がる役（食い下がり）</h3>
        <p>
          こちらは<b>消えるのではなく下がるだけ</b>です。鳴いても残るので数え忘れないでください。
        </p>
        <Table>
          <thead>
            <tr>
              <th>役</th>
              <th className={numCell}>門前</th>
              <th className={numCell}>鳴き</th>
              <th>条件</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>三色同順</td>
              <td className={numCell}>2</td>
              <td className={numCell}>1</td>
              <td>3色で同じ並びの順子</td>
            </tr>
            <tr>
              <td>一気通貫</td>
              <td className={numCell}>2</td>
              <td className={numCell}>1</td>
              <td>同じ色で123・456・789</td>
            </tr>
            <tr>
              <td>混全帯幺九（チャンタ）</td>
              <td className={numCell}>2</td>
              <td className={numCell}>1</td>
              <td>全部の面子と雀頭に么九牌が入る</td>
            </tr>
            <tr>
              <td>純全帯幺九（純チャン）</td>
              <td className={numCell}>3</td>
              <td className={numCell}>2</td>
              <td>チャンタのうち字牌を使わないもの</td>
            </tr>
            <tr>
              <td>混一色</td>
              <td className={numCell}>3</td>
              <td className={numCell}>2</td>
              <td>1色＋字牌だけ</td>
            </tr>
            <tr>
              <td>清一色</td>
              <td className={numCell}>6</td>
              <td className={numCell}>5</td>
              <td>1色だけ。字牌も使わない</td>
            </tr>
          </tbody>
        </Table>
        <p>
          逆に<b>鳴いても飜が変わらない役</b>もあります。断幺九・役牌・対々和・三暗刻・三色同刻・
          小三元・混老頭・三槓子。鳴いて狙うならこちら側です。
        </p>

        <h3 className={styles.h3}>複合するもの・しないもの</h3>
        <Table>
          <thead>
            <tr>
              <th>組み合わせ</th>
              <th>可否</th>
              <th>理由</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>立直＋一発＋ツモ＋平和＋断幺九</td>
              <td className={styles.ok}>複合する</td>
              <td>条件がぶつからないので全部足す</td>
            </tr>
            <tr>
              <td>七対子＋混老頭</td>
              <td className={styles.ok}>複合する</td>
              <td>対子7つが么九牌だけ、は両立する</td>
            </tr>
            <tr>
              <td>平和＋対々和</td>
              <td className={styles.ng}>しない</td>
              <td>順子だけの手と刻子だけの手は同時に成立しない</td>
            </tr>
            <tr>
              <td>七対子＋対々和・三暗刻</td>
              <td className={styles.ng}>しない</td>
              <td>七対子は4面子1雀頭の形になっていない</td>
            </tr>
            <tr>
              <td>七対子＋二盃口</td>
              <td className={styles.ng}>しない</td>
              <td>同じ牌姿でも、高くなるほう（二盃口）だけを採る</td>
            </tr>
            <tr>
              <td>純全帯幺九＋混全帯幺九</td>
              <td className={styles.ng}>しない</td>
              <td>上位の役だけを数える</td>
            </tr>
            <tr>
              <td>混老頭＋混全帯幺九</td>
              <td className={styles.ng}>しない</td>
              <td>么九牌だけの手は混老頭のほうで数える</td>
            </tr>
            <tr>
              <td>清一色＋混一色</td>
              <td className={styles.ng}>しない</td>
              <td>清一色は混一色の上位</td>
            </tr>
          </tbody>
        </Table>

        <h3 className={styles.h3}>ドラは最後に足す</h3>
        <p>
          役を数え終えてから、<b>表ドラ・赤ドラ・裏ドラ</b>を別々に数えて足します。
          ドラ表示牌の<b>次の牌</b>がドラで、9の次は1、北の次は東、中の次は白と一周します。
          裏ドラは立直していたときだけ、カンドラは全員に乗ります。
        </p>

        <Callout kind="local">
          <p>
            連風牌（東場の東家の <Tile tile="1z" size={22} /> の刻子など）を
            このサイトでは<b>場風1飜＋自風1飜の2飜</b>として数えます。1飜とする流儀もあります。
            また、13飜以上を数え役満とするかどうかも分かれますが、ここでは<b>数え役満あり</b>で統一します。
          </p>
        </Callout>
      </Card>

      <Card>
        <Drill
          title="成立している役をすべて選ぶ"
          instruction={
            <>
              下の手と状況で<strong>成立している役をすべて</strong>選び、
              <strong>ドラが何飜か</strong>と<strong>合計が何飜か</strong>まで答える。
              選択肢には成立していない役も混ざっている。
            </>
          }
          state={drill}
          onCheck={check}
          canCheck={
            picked.length > 0 && doraPick !== null && (!asksTotal || totalInput.trim() !== '')
          }
        >
          <Situation ctx={ctx} />
          <div className={styles.handWrap}>
            <HandView ctx={ctx} decomp={decomp} />
          </div>

          <div className={styles.question}>
            <span className={styles.questionLabel}>成立している役</span>
            <Choices>
              {choices.map((name) => (
                <Choice
                  key={name}
                  state={
                    judged
                      ? answers.includes(name)
                        ? 'correct'
                        : picked.includes(name)
                          ? 'wrong'
                          : 'idle'
                      : picked.includes(name)
                        ? 'picked'
                        : 'idle'
                  }
                  disabled={judged}
                  onClick={() => toggle(name)}
                >
                  {name}
                </Choice>
              ))}
            </Choices>
          </div>

          <div className={styles.question}>
            <span className={styles.questionLabel}>ドラは何飜（表・赤・裏の合計）</span>
            <Choices>
              {question.doraOptions.map((n) => (
                <Choice
                  key={n}
                  state={
                    judged
                      ? n === doraAnswer
                        ? 'correct'
                        : doraPick === n
                          ? 'wrong'
                          : 'idle'
                      : doraPick === n
                        ? 'picked'
                        : 'idle'
                  }
                  disabled={judged}
                  onClick={() => setDoraPick(n)}
                >
                  {n}飜
                </Choice>
              ))}
            </Choices>
          </div>

          {asksTotal && (
            <div className={styles.question}>
              <label className={styles.questionLabel} htmlFor="han-total">
                合計は何飜（役 ＋ ドラ）
              </label>
              <div className={styles.totalRow}>
                <input
                  id="han-total"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={26}
                  className={[
                    styles.totalInput,
                    judged ? (totalOk ? styles.inputOk : styles.inputNg) : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  value={totalInput}
                  onChange={(e) => setTotalInput(e.target.value)}
                  disabled={judged}
                />
                <span className={styles.totalUnit}>飜</span>
              </div>
            </div>
          )}
        </Drill>
      </Card>
    </>
  )
}
